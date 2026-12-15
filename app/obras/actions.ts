"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizar } from "@/lib/ambitos";
import { carpetaDrive } from "@/lib/carpetas-drive";
import { eliminarArchivo, subirArchivo } from "@/lib/drive";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { PORCENTAJES_INICIALES, TIPOS_DE_SUPERFICIE } from "@/lib/planta-superficies";
import { recalcularSuperficiesDeLasPlantas } from "@/lib/superficies-de-plantas";
import { createClient } from "@/lib/supabase/server";

type Socio = { empresa_id: string; porcentaje: number };

/**
 * Los porcentajes se comparan contra 100 con tolerancia, porque repartir entre
 * 3 empresas da 33,33 + 33,33 + 33,34 y sumas así no dan exactamente 100 en
 * punto flotante.
 */
const TOLERANCIA = 0.05;

export async function crearObra(formData: FormData) {
  const datos = leerDatosObra(formData);
  const socios = leerSocios(formData);

  const errorValidacion = validar(datos.nombre, socios);
  if (errorValidacion) {
    volverCon("/obras/nueva", errorValidacion);
  }

  const supabase = await createClient();
  const slug = await generarSlug(datos.nombre);

  const { data: obra, error } = await supabase
    .from("obras")
    .insert({ ...datos, slug })
    .select("id, slug")
    .single();

  if (error || !obra) {
    volverCon("/obras/nueva", error?.message ?? "No se pudo crear la obra.");
    return;
  }

  const { error: errorSocios } = await supabase.rpc("set_obra_socios", {
    p_obra: obra.id,
    p_socios: socios,
  });

  if (errorSocios) {
    // La obra quedó creada pero sin socias: se avisa y se manda a editarla,
    // en vez de dejar el error mudo.
    volverCon(
      `/obras/${obra.slug}/editar`,
      `La obra se creó pero no se pudieron guardar las socias: ${errorSocios.message}`
    );
  }

  revalidatePath("/", "layout");
  // Derecho a Rubros: la obra nace con el catálogo cargado pero sin nada
  // marcado, y sin rubros no se puede clasificar ni un gasto.
  redirect(`/obras/${obra.slug}/rubros?nueva=1`);
}

export async function actualizarObra(formData: FormData) {
  const obraId = String(formData.get("obra_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const datos = leerDatosObra(formData);
  const socios = leerSocios(formData);

  const errorValidacion = validar(datos.nombre, socios);
  if (errorValidacion) {
    volverCon(`/obras/${slug}/editar`, errorValidacion);
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("obras")
    .update(datos)
    .eq("id", obraId)
    .select("id");

  if (error) {
    volverCon(`/obras/${slug}/editar`, error.message);
  }

  // Sin esto el reparto se reescribiría igual: los datos de la obra no se
  // habrían guardado y las socias sí, que es peor que no guardar nada.
  if (noTocoNada(data)) {
    volverCon(`/obras/${slug}/editar`, sinPermisoPara("modificar esta obra"));
  }

  const { error: errorSocios } = await supabase.rpc("set_obra_socios", {
    p_obra: obraId,
    p_socios: socios,
  });

  if (errorSocios) {
    volverCon(`/obras/${slug}/editar`, errorSocios.message);
  }

  // Los porcentajes de venta pudieron cambiar: los m² de venta que salen de
  // las plantas se rehacen con los nuevos.
  const recalculo = await recalcularSuperficiesDeLasPlantas(obraId);
  if (recalculo.error) {
    volverCon(
      `/obras/${slug}/editar`,
      `La obra se guardó, pero no se pudieron rehacer los m² de las plantas: ${recalculo.error}`
    );
  }

  revalidatePath("/", "layout");
  redirect(`/obras/${slug}`);
}

/**
 * Guarda la imagen de portada. Llega ya recortada, cuadrada, desde el navegador
 * —el recorte lo elige el usuario ahí, con el mouse—, así que acá no hay
 * coordenadas que calcular: es un archivo más para subir a Drive.
 *
 * Se llama directo como función desde el cliente (no por un `<form action>`),
 * pero sigue siendo una server action normal: mismo patrón de subir primero y
 * recién después escribir la fila, para no perder el archivo si algo falla.
 */
export async function subirImagenObra(formData: FormData) {
  const obraId = String(formData.get("obra_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const imagen = formData.get("imagen");

  const volver = (mensaje: string): never =>
    volverCon(`/obras/${slug}/editar`, mensaje);

  if (!(imagen instanceof File) || imagen.size === 0) {
    volver("No se recibió la imagen.");
  }

  const supabase = await createClient();

  const { data: actual } = await supabase
    .from("obras")
    .select("imagen_drive_id")
    .eq("id", obraId)
    .maybeSingle();

  const subida = await subirArchivo({
    archivo: imagen as File,
    nombre: (imagen as File).name || "portada.jpg",
    obraSlug: slug,
    carpeta: carpetaDrive.portada(),
  }).catch((e) => {
    volver(`No se pudo subir la imagen: ${e instanceof Error ? e.message : "error"}`);
  });

  if (!subida) return;

  const { data, error } = await supabase
    .from("obras")
    .update({
      imagen_drive_id: subida.id,
      imagen_nombre: subida.nombre,
      imagen_mime: subida.mimeType,
      imagen_tamano: subida.tamano,
    })
    .eq("id", obraId)
    .select("id");

  if (error) {
    await eliminarArchivo(subida.id).catch(() => {});
    volver(error.message);
  }

  // Si el RLS no dejó guardar, la imagen recién subida no la referencia nadie.
  if (noTocoNada(data)) {
    await eliminarArchivo(subida.id).catch(() => {});
    volver(sinPermisoPara("cambiar la portada de esta obra"));
  }

  // Recién ahora se borra la anterior: si el guardado hubiera fallado, la
  // portada vieja sigue siendo la que se ve.
  if (actual?.imagen_drive_id) {
    await eliminarArchivo(actual.imagen_drive_id).catch(() => {});
  }

  revalidatePath("/", "layout");
  redirect(`/obras/${slug}/editar`);
}

export async function eliminarImagenObra(formData: FormData) {
  const obraId = String(formData.get("obra_id") ?? "");
  const slug = String(formData.get("slug") ?? "");

  const supabase = await createClient();

  const { data: actual } = await supabase
    .from("obras")
    .select("imagen_drive_id")
    .eq("id", obraId)
    .maybeSingle();

  const { data, error } = await supabase
    .from("obras")
    .update({
      imagen_drive_id: null,
      imagen_nombre: null,
      imagen_mime: null,
      imagen_tamano: null,
    })
    .eq("id", obraId)
    .select("id");

  if (error) {
    volverCon(`/obras/${slug}/editar`, error.message);
  }

  // Primero el candado, después Drive: borrar el archivo de una portada que
  // sigue puesta la dejaría rota en la pantalla.
  if (noTocoNada(data)) {
    volverCon(`/obras/${slug}/editar`, sinPermisoPara("quitar la portada de esta obra"));
  }

  if (actual?.imagen_drive_id) {
    await eliminarArchivo(actual.imagen_drive_id).catch(() => {});
  }

  revalidatePath("/", "layout");
  redirect(`/obras/${slug}/editar`);
}

export async function archivarObra(formData: FormData) {
  const obraId = String(formData.get("obra_id") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("obras")
    .update({ archivada_en: new Date().toISOString() })
    .eq("id", obraId)
    .select("id");

  if (error) {
    volverCon(`/obras/${formData.get("slug")}/editar`, error.message);
  }

  if (noTocoNada(data)) {
    volverCon(
      `/obras/${formData.get("slug")}/editar`,
      sinPermisoPara("archivar esta obra")
    );
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function desarchivarObra(formData: FormData) {
  const obraId = String(formData.get("obra_id") ?? "");
  const slug = String(formData.get("slug") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("obras")
    .update({ archivada_en: null })
    .eq("id", obraId)
    .select("id");

  if (error) {
    volverCon(`/obras/${slug}/editar`, error.message);
  }

  if (noTocoNada(data)) {
    volverCon(`/obras/${slug}/editar`, sinPermisoPara("desarchivar esta obra"));
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function eliminarObra(formData: FormData) {
  const obraId = String(formData.get("obra_id") ?? "");
  const slug = String(formData.get("slug") ?? "");

  const supabase = await createClient();

  // Los socios se van por cascada, en el mismo delete. Antes se los borraba a
  // mano primero, y cuando el trigger frenaba el borrado —entró un gasto entre
  // que se abrió la pantalla y se apretó el botón— la obra quedaba sin socias
  // ni porcentajes: el dato del que depende todo el reparto, perdido, y el
  // mensaje hablando de otra cosa.
  const { data, error } = await supabase
    .from("obras")
    .delete()
    .eq("id", obraId)
    .select("id");

  if (error) {
    volverCon(`/obras/${slug}/editar`, error.message);
  }

  // Sin error y sin filas es el RLS, que no avisa (`lib/permisos.ts`): decir
  // "listo" acá manda a buscar al listado una obra que sigue estando.
  if (noTocoNada(data)) {
    volverCon(`/obras/${slug}/editar`, sinPermisoPara("borrar esta obra"));
  }

  revalidatePath("/", "layout");
  redirect("/");
}

/**
 * Borra una obra archivada con todo lo que cuelga de ella: gastos, ingresos,
 * cotizaciones, el cómputo, los pagos del lote, avances, fotos, documentos y
 * los archivos en Drive.
 *
 * Dos candados a propósito, porque esto no se deshace:
 *
 *   1. Sólo obras archivadas. Archivar es la decisión reversible; obligar a
 *      pasar por ahí primero evita que un clic se lleve una obra viva.
 *   2. Hay que escribir el nombre de la obra. Un botón rojo se aprieta sin
 *      leer; el nombre no se tipea por accidente.
 *
 * Recién con la obra vacía se libera lo que quedaba enganchado a ella: las
 * empresas que sólo participaban acá pasan a poder borrarse.
 */
export async function eliminarObraConTodo(formData: FormData) {
  const obraId = String(formData.get("obra_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const confirmacion = String(formData.get("confirmacion") ?? "").trim();

  const volverAEditar = (mensaje: string): never =>
    volverCon(`/obras/${slug}/editar`, mensaje);

  const supabase = await createClient();

  const { data: obra } = await supabase
    .from("obras")
    .select("nombre, archivada_en, imagen_drive_id")
    .eq("id", obraId)
    .maybeSingle();

  if (!obra) {
    volverCon("/", "La obra no existe o no tenés permiso para verla.");
    return;
  }

  if (!obra.archivada_en) {
    volverAEditar(
      "Archivá la obra antes de borrarla definitivamente. Es la única forma de que un borrado así sea deliberado."
    );
    return;
  }

  if (normalizar(confirmacion) !== normalizar(obra.nombre)) {
    volverAEditar(
      `Para borrarla hay que escribir el nombre exacto de la obra: ${obra.nombre}`
    );
    return;
  }

  // ---- Los archivos de Drive, antes de perder las filas que los referencian --

  // Los gastos van en esta primera vuelta porque de su id cuelgan las facturas
  // del gasto facturado en varias, que tienen su propio archivo cada una.
  const [{ data: registros }, { data: documentos }, { data: gastos }] =
    await Promise.all([
      supabase.from("foto_registros").select("id").eq("obra_id", obraId),
      supabase.from("documentos").select("id").eq("obra_id", obraId),
      supabase
        .from("gastos")
        .select("id, comprobante_drive_id")
        .eq("obra_id", obraId),
    ]);

  const registroIds = (registros ?? []).map((r) => r.id);
  const documentoIds = (documentos ?? []).map((d) => d.id);
  const gastoIds = (gastos ?? []).map((g) => g.id);

  const [
    { data: fotos },
    { data: adjuntos },
    { data: facturas },
    { data: ingresos },
    { data: presupuestos },
    { data: borradores },
    { data: pagosLote },
  ] = await Promise.all([
    registroIds.length > 0
      ? supabase.from("fotos").select("drive_file_id").in("registro_id", registroIds)
      : Promise.resolve({ data: [] }),
    documentoIds.length > 0
      ? supabase
          .from("documento_archivos")
          .select("drive_file_id")
          .in("documento_id", documentoIds)
      : Promise.resolve({ data: [] }),
    // Un gasto facturado en varias no lleva comprobante propio: el archivo de
    // cada factura vive en su fila, y la cascada se lleva las filas sin tocar
    // Drive.
    gastoIds.length > 0
      ? supabase
          .from("gasto_facturas")
          .select("comprobante_drive_id")
          .in("gasto_id", gastoIds)
      : Promise.resolve({ data: [] }),
    supabase.from("ingresos").select("comprobante_drive_id").eq("obra_id", obraId),
    supabase
      .from("presupuestos")
      .select("comprobante_drive_id")
      .eq("obra_id", obraId),
    // Los borradores se van solos con la obra (cascada), pero su comprobante
    // queda en Drive si no se lo borra acá.
    supabase
      .from("gastos_borradores")
      .select("comprobante_drive_id")
      .eq("obra_id", obraId),
    // Los pagos del lote también llevan comprobante, y también cascadean.
    supabase
      .from("lote_pagos")
      .select("comprobante_drive_id")
      .eq("obra_id", obraId),
  ]);

  const enDrive = [
    obra.imagen_drive_id,
    ...(fotos ?? []).map((f) => f.drive_file_id),
    ...(adjuntos ?? []).map((a) => a.drive_file_id),
    ...(gastos ?? []).map((g) => g.comprobante_drive_id),
    ...(facturas ?? []).map((f) => f.comprobante_drive_id),
    ...(ingresos ?? []).map((i) => i.comprobante_drive_id),
    ...(presupuestos ?? []).map((p) => p.comprobante_drive_id),
    ...(borradores ?? []).map((b) => b.comprobante_drive_id),
    ...(pagosLote ?? []).map((p) => p.comprobante_drive_id),
  ].filter((id): id is string => Boolean(id));

  // ---- Las filas ------------------------------------------------------------
  //
  // El orden importa: gastos, presupuestos, avances, documentos y las tareas
  // del cómputo apuntan a rubros con `on delete restrict`, así que tienen que
  // irse antes de que el borrado de la obra se lleve los rubros por cascada.
  //
  // `lote_pagos` y `computo_items` cascadean igual, pero el trigger de la base
  // los cuenta para decidir si la obra se puede borrar: si quedan filas, el
  // delete de `obras` se frena y no se llega a la cascada.

  const enOrden = [
    "gastos",
    "presupuestos",
    "avances",
    "documentos",
    "foto_registros",
    "ingresos",
    "computo_items",
    "lote_pagos",
    "obra_socios",
  ] as const;

  for (const tabla of enOrden) {
    const { error } = await supabase.from(tabla).delete().eq("obra_id", obraId);

    if (error) {
      volverAEditar(`No se pudo borrar ${tabla}: ${error.message}`);
      return;
    }
  }

  const { data, error } = await supabase
    .from("obras")
    .delete()
    .eq("id", obraId)
    .select("id");

  if (error) {
    volverAEditar(error.message);
    return;
  }

  // Sin error y sin filas es el RLS, que no avisa (`lib/permisos.ts`). Hay que
  // frenar antes de Drive: los deletes de arriba tampoco pasaron, así que
  // seguir sería borrar todos los comprobantes de una obra que sigue entera.
  if (noTocoNada(data)) {
    volverAEditar(sinPermisoPara("borrar esta obra"));
    return;
  }

  // Recién ahora Drive: si algo de arriba falla, los archivos siguen ahí y la
  // obra se puede volver a intentar. Al revés quedarían huérfanos.
  await Promise.all(enDrive.map((id) => eliminarArchivo(id).catch(() => {})));

  revalidatePath("/", "layout");
  redirect("/");
}

// ============================== helpers =====================================

function leerDatosObra(formData: FormData) {
  const texto = (campo: string) => {
    const valor = String(formData.get(campo) ?? "").trim();
    return valor === "" ? null : valor;
  };

  const presupuesto = String(formData.get("presupuesto") ?? "").trim();
  const valorM2 = String(formData.get("valor_m2_usd") ?? "").trim();
  const valorVenta = String(formData.get("valor_venta_m2_usd") ?? "").trim();
  const unidades = String(formData.get("unidades_funcionales") ?? "").trim();
  const pisos = String(formData.get("pisos") ?? "").trim();

  // Un campo de superficie: número o null si viene vacío.
  const superficie = (campo: string) => {
    const valor = String(formData.get(campo) ?? "").trim();
    return valor === "" ? null : Number(valor);
  };

  // A cuánto se vende cada tipo de superficie marcada en las plantas. Vacío
  // o fuera de 0 a 100, el habitual.
  const porcentajes = Object.fromEntries(
    TIPOS_DE_SUPERFICIE.map(({ valor }) => {
      const crudo = String(formData.get(`venta_pct_${valor}`) ?? "").trim();
      const n = Number(crudo);
      return [
        `venta_pct_${valor}`,
        crudo !== "" && Number.isFinite(n) && n >= 0 && n <= 100 ? n : PORCENTAJES_INICIALES[valor],
      ];
    })
  ) as { venta_pct_cubierta: number; venta_pct_semicubierta: number; venta_pct_descubierta: number };

  return {
    ...porcentajes,
    nombre: String(formData.get("nombre") ?? "").trim(),
    ubicacion: texto("ubicacion"),
    estado: String(formData.get("estado") ?? "Proyecto"),
    fecha_inicio: texto("fecha_inicio"),
    fecha_fin_estimada: texto("fecha_fin_estimada"),
    presupuesto: presupuesto === "" ? null : Number(presupuesto),
    valor_m2_usd: valorM2 === "" ? null : Number(valorM2),
    valor_venta_m2_usd: valorVenta === "" ? null : Number(valorVenta),
    domicilio: texto("domicilio"),
    unidades_funcionales: unidades === "" ? null : Number(unidades),
    pisos: pisos === "" ? null : Number(pisos),
    sup_construccion_m2: superficie("sup_construccion_m2"),
    sup_venta_m2: superficie("sup_venta_m2"),
  };
}

function leerSocios(formData: FormData): Socio[] {
  const empresas = formData.getAll("socio_empresa_id").map(String);
  const porcentajes = formData.getAll("socio_porcentaje").map(String);

  return empresas
    .map((empresa_id, i) => ({
      empresa_id,
      porcentaje: Number(porcentajes[i] ?? 0),
    }))
    .filter((socio) => socio.empresa_id !== "");
}

function validar(nombre: string, socios: Socio[]) {
  if (!nombre) {
    return "La obra necesita un nombre.";
  }

  if (socios.length === 0) {
    return "La obra necesita al menos una empresa socia.";
  }

  const ids = new Set(socios.map((s) => s.empresa_id));
  if (ids.size !== socios.length) {
    return "Hay una empresa repetida en la lista de socias.";
  }

  if (socios.some((s) => !Number.isFinite(s.porcentaje) || s.porcentaje <= 0)) {
    return "Todos los porcentajes tienen que ser mayores a cero.";
  }

  const suma = socios.reduce((acc, s) => acc + s.porcentaje, 0);
  if (Math.abs(suma - 100) > TOLERANCIA) {
    return `Los porcentajes suman ${suma.toFixed(2)}%. Tienen que sumar 100%.`;
  }

  return null;
}

async function generarSlug(nombre: string) {
  const base =
    nombre
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "obra";

  const supabase = await createClient();
  const { data } = await supabase
    .from("obras")
    .select("slug")
    .like("slug", `${base}%`);

  const usados = new Set((data ?? []).map((o) => o.slug));

  if (!usados.has(base)) return base;

  let n = 2;
  while (usados.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

function volverCon(ruta: string, mensaje: string): never {
  redirect(`${ruta}?error=${encodeURIComponent(mensaje)}`);
}
