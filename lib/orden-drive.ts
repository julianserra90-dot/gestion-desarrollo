/**
 * Dónde debería estar en Drive cada archivo ya subido de una obra, y llevarlo.
 *
 * Al subir, cada server action ya elige la carpeta (`carpetaDrive`). Esto es
 * para lo que cambia después: un gasto al que se le corrige la fecha cambia de
 * mes, un documento que pasa a otro rubro cambia de carpeta, el comprobante de
 * un borrador pasa al mes del gasto al terminarlo. Y para ordenar de una vez lo
 * que se subió antes de que hubiera carpetas por rubro y por mes
 * (`/obras/<obra>/drive/ordenar`).
 *
 * Cada `de…` lee de la base, con el cliente del usuario —el RLS decide qué ve—,
 * y devuelve el archivo con su camino. Con un id, sólo ese registro.
 *
 * SÓLO SERVIDOR.
 */

import { esAmbito } from "@/lib/ambitos";
import { carpetaDrive, type Camino } from "@/lib/carpetas-drive";
import { moverArchivo } from "@/lib/drive";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type Ubicacion = {
  /** El id de Drive. */
  id: string;
  /** Qué es, para el informe del reordenamiento: "Gasto 2026-11-03". */
  que: string;
  camino: Camino;
};

/** El nombre del rubro, que es el de su carpeta. */
export async function nombreDeRubro(supabase: Supabase, rubroId: string | null) {
  if (!rubroId) return null;
  const { data } = await supabase.from("rubros").select("nombre").eq("id", rubroId).maybeSingle();
  return data?.nombre ?? null;
}

export async function deDocumentos(supabase: Supabase, obraId: string, documentoId?: string) {
  let q = supabase
    .from("documentos")
    .select("id, nombre, ambito, titulo, rubros ( nombre ), documento_archivos ( drive_file_id )")
    .eq("obra_id", obraId);
  if (documentoId) q = q.eq("id", documentoId);
  const { data } = await q;

  return (data ?? []).flatMap((d) => {
    const ambito = esAmbito(d.ambito) ? d.ambito : "Administrativa";
    const camino = carpetaDrive.documento(ambito, d.rubros?.nombre ?? null, d.titulo);
    return (d.documento_archivos ?? []).map((a) => ({
      id: a.drive_file_id,
      que: `Documento "${d.nombre}"`,
      camino,
    }));
  });
}

export async function deGastos(supabase: Supabase, obraId: string, gastoId?: string) {
  let q = supabase
    .from("gastos")
    .select("id, fecha, comprobante_drive_id, gasto_facturas ( comprobante_drive_id )")
    .eq("obra_id", obraId);
  if (gastoId) q = q.eq("id", gastoId);
  const { data } = await q;

  return (data ?? []).flatMap((g) => {
    const camino = carpetaDrive.factura(g.fecha);
    const ids = [g.comprobante_drive_id, ...(g.gasto_facturas ?? []).map((f) => f.comprobante_drive_id)];
    return ids.filter((id): id is string => !!id).map((id) => ({ id, que: `Gasto ${g.fecha}`, camino }));
  });
}

export async function deBorradores(supabase: Supabase, obraId: string) {
  const { data } = await supabase
    .from("gastos_borradores")
    .select("comprobante_drive_id, creado_en")
    .eq("obra_id", obraId)
    .not("comprobante_drive_id", "is", null);

  return (data ?? []).map((b) => ({
    id: b.comprobante_drive_id as string,
    que: "Borrador de gasto",
    camino: carpetaDrive.factura(b.creado_en.slice(0, 10)),
  }));
}

export async function deIngresos(supabase: Supabase, obraId: string, ingresoId?: string) {
  let q = supabase
    .from("ingresos")
    .select("fecha, comprobante_drive_id")
    .eq("obra_id", obraId)
    .not("comprobante_drive_id", "is", null);
  if (ingresoId) q = q.eq("id", ingresoId);
  const { data } = await q;

  return (data ?? []).map((i) => ({
    id: i.comprobante_drive_id as string,
    que: `Ingreso ${i.fecha}`,
    camino: carpetaDrive.cobro(i.fecha),
  }));
}

export async function dePresupuestos(supabase: Supabase, obraId: string, presupuestoId?: string) {
  let q = supabase
    .from("presupuestos")
    .select("fecha, comprobante_drive_id, rubros ( nombre )")
    .eq("obra_id", obraId)
    .not("comprobante_drive_id", "is", null);
  if (presupuestoId) q = q.eq("id", presupuestoId);
  const { data } = await q;

  return (data ?? []).map((p) => ({
    id: p.comprobante_drive_id as string,
    que: `Cotización ${p.fecha}`,
    camino: carpetaDrive.cotizacion(p.rubros?.nombre ?? null),
  }));
}

async function dePagosDelLote(supabase: Supabase, obraId: string) {
  const { data } = await supabase
    .from("lote_pagos")
    .select("fecha, comprobante_drive_id")
    .eq("obra_id", obraId)
    .not("comprobante_drive_id", "is", null);

  return (data ?? []).map((p) => ({
    id: p.comprobante_drive_id as string,
    que: `Pago del lote ${p.fecha}`,
    camino: carpetaDrive.pagoDelLote(),
  }));
}

async function deFotos(supabase: Supabase, obraId: string) {
  const { data } = await supabase
    .from("foto_registros")
    .select("fecha, fotos ( drive_file_id )")
    .eq("obra_id", obraId);

  return (data ?? []).flatMap((r) =>
    (r.fotos ?? [])
      .filter((f): f is { drive_file_id: string } => !!f.drive_file_id)
      .map((f) => ({ id: f.drive_file_id, que: `Foto ${r.fecha}`, camino: carpetaDrive.foto(r.fecha) }))
  );
}

async function dePlantas(supabase: Supabase, obraId: string) {
  const { data } = await supabase.from("plantas").select("nombre, imagen_drive_id").eq("obra_id", obraId);

  return (data ?? [])
    .filter((p) => !!p.imagen_drive_id)
    .map((p) => ({ id: p.imagen_drive_id, que: `Plano "${p.nombre}"`, camino: carpetaDrive.plano() }));
}

async function dePortada(supabase: Supabase, obraId: string) {
  const { data } = await supabase.from("obras").select("imagen_drive_id").eq("id", obraId).maybeSingle();

  return data?.imagen_drive_id
    ? [{ id: data.imagen_drive_id, que: "Portada", camino: carpetaDrive.portada() }]
    : [];
}

async function deUnidades(supabase: Supabase, obraId: string) {
  const { data } = await supabase
    .from("unidades")
    .select("nombre, imagen_drive_id")
    .eq("obra_id", obraId)
    .not("imagen_drive_id", "is", null);

  return (data ?? []).map((u) => ({
    id: u.imagen_drive_id as string,
    que: `Unidad "${u.nombre}"`,
    camino: carpetaDrive.unidad(),
  }));
}

/** El boleto, la factura o la escritura de cada inversor o comprador, en la carpeta de su nombre. */
async function deInversores(supabase: Supabase, obraId: string) {
  const { data } = await supabase
    .from("inversor_documentos")
    .select("tipo, drive_file_id, inversores(nombre, apellido)")
    .eq("obra_id", obraId);

  return (data ?? []).map((d) => {
    const ficha = d.inversores as unknown as { nombre: string; apellido: string | null } | null;
    const nombre = [ficha?.nombre, ficha?.apellido].filter(Boolean).join(" ");
    return { id: d.drive_file_id, que: `${d.tipo} de "${nombre}"`, camino: carpetaDrive.inversor(nombre) };
  });
}

/** Todo lo que la obra tiene en Drive, cada archivo con la carpeta que le toca. */
export async function ubicacionesDeObra(supabase: Supabase, obraId: string): Promise<Ubicacion[]> {
  const partes = await Promise.all([
    deDocumentos(supabase, obraId),
    dePlantas(supabase, obraId),
    deFotos(supabase, obraId),
    deGastos(supabase, obraId),
    deBorradores(supabase, obraId),
    deIngresos(supabase, obraId),
    dePresupuestos(supabase, obraId),
    dePagosDelLote(supabase, obraId),
    dePortada(supabase, obraId),
    deUnidades(supabase, obraId),
    deInversores(supabase, obraId),
  ]);
  return partes.flat();
}

/**
 * Lleva cada archivo a su carpeta. Para después de guardar un cambio: si Drive
 * falla, lo guardado ya quedó y el archivo se sigue abriendo igual —sólo queda
 * en la carpeta de antes, y el próximo reordenamiento lo acomoda—, así que el
 * error se anota y no se le muestra a nadie.
 */
export async function acomodarEnDrive(obraSlug: string, ubicaciones: Ubicacion[]) {
  for (const u of ubicaciones) {
    try {
      await moverArchivo(u.id, obraSlug, u.camino);
    } catch (e) {
      console.error(`No se pudo mover ${u.que} (${u.id}) en Drive:`, e);
    }
  }
}
