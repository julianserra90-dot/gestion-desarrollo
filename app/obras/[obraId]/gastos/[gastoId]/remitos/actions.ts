"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { carpetaDrive } from "@/lib/carpetas-drive";
import { eliminarArchivo, subirArchivo, type ArchivoSubido } from "@/lib/drive";
import { leerLugar, lugarDeEntrega } from "@/lib/depositos";
import { leerItems } from "@/lib/items-material";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";

/**
 * Los remitos de una compra de materiales: qué llegó, cuándo y adónde.
 *
 * Viven en `acopio_retiros` (de cuando sólo los acopios los tenían). Los items
 * viajan con los mismos nombres que en el gasto, leídos por `leerItems`; en
 * una compra común el precio llega vacío. Un remito que la app creó sola al
 * cargar el gasto ("Entró todo") deja de ser automático cuando se lo edita: a
 * partir de ahí lo que dice es lo que se cargó a mano.
 */

type Supabase = Awaited<ReturnType<typeof createClient>>;

function volverA(slug: string, gastoId: string, remitoId: string | null, mensaje: string): never {
  const ruta = remitoId
    ? `/obras/${slug}/gastos/${gastoId}/remitos/${remitoId}/editar`
    : `/obras/${slug}/gastos/${gastoId}/remitos/nuevo`;
  redirect(`${ruta}?error=${encodeURIComponent(mensaje)}`);
}

/** El gasto tiene que existir y ser una compra de materiales. */
async function esCompra(supabase: Supabase, gastoId: string) {
  const { data } = await supabase
    .from("gastos")
    .select("id, tipo_gasto")
    .eq("id", gastoId)
    .maybeSingle();
  return data?.tipo_gasto === "Materiales";
}

function leerCabecera(formData: FormData) {
  const texto = (campo: string) => {
    const v = String(formData.get(campo) ?? "").trim();
    return v === "" ? null : v;
  };
  const archivo = formData.get("archivo");
  return {
    slug: String(formData.get("slug") ?? ""),
    gastoId: String(formData.get("gasto_id") ?? ""),
    remitoId: texto("remito_id"),
    fecha: texto("fecha"),
    numero: texto("numero"),
    lugar: leerLugar(formData, "deposito_id"),
    observaciones: texto("observaciones"),
    archivo: archivo instanceof File && archivo.size > 0 ? archivo : null,
    quitarArchivo: formData.get("quitar_archivo") === "on",
    items: leerItems(formData),
  };
}

async function subir(slug: string, fecha: string, archivo: File): Promise<ArchivoSubido | string> {
  try {
    return await subirArchivo({
      archivo,
      nombre: archivo.name,
      obraSlug: slug,
      carpeta: carpetaDrive.remito(fecha),
    });
  } catch (e) {
    return `No se pudo subir el remito: ${e instanceof Error ? e.message : "error"}`;
  }
}

function columnasDeArchivo(a: ArchivoSubido | null) {
  return {
    archivo_drive_id: a?.id ?? null,
    archivo_nombre: a?.nombre ?? null,
    archivo_mime: a?.mimeType ?? null,
    archivo_tamano: a?.tamano ?? null,
  };
}

export async function crearRemito(formData: FormData) {
  const c = leerCabecera(formData);
  if (!c.fecha) volverA(c.slug, c.gastoId, null, "Poné la fecha del remito.");
  if (c.items.length === 0) volverA(c.slug, c.gastoId, null, "Cargá qué materiales llegaron.");

  const supabase = await createClient();
  if (!(await esCompra(supabase, c.gastoId))) {
    volverA(c.slug, c.gastoId, null, "Este gasto no es una compra de materiales.");
  }
  const lugar = await lugarDeEntrega(supabase, c.lugar);
  if ("error" in lugar) volverA(c.slug, c.gastoId, null, lugar.error);

  let archivo: ArchivoSubido | null = null;
  if (c.archivo) {
    const subido = await subir(c.slug, c.fecha, c.archivo);
    if (typeof subido === "string") volverA(c.slug, c.gastoId, null, subido);
    archivo = subido;
  }

  const { data: remito, error } = await supabase
    .from("acopio_retiros")
    .insert({
      gasto_id: c.gastoId,
      fecha: c.fecha,
      numero: c.numero,
      deposito_id: lugar.id,
      observaciones: c.observaciones,
      ...columnasDeArchivo(archivo),
    })
    .select("id")
    .single();

  if (error || !remito) {
    if (archivo) await eliminarArchivo(archivo.id).catch(() => {});
    volverA(c.slug, c.gastoId, null, error?.message ?? "No se pudo guardar.");
  }

  const { error: errorItems } = await supabase
    .from("acopio_retiro_items")
    .insert(c.items.map((i) => ({ ...i, retiro_id: remito.id })));

  if (errorItems) {
    // Sin items el remito no dice nada: se borra y se avisa.
    await supabase.from("acopio_retiros").delete().eq("id", remito.id);
    if (archivo) await eliminarArchivo(archivo.id).catch(() => {});
    volverA(c.slug, c.gastoId, null, errorItems.message);
  }

  revalidatePath("/", "layout");
  redirect(`/obras/${c.slug}/gastos/${c.gastoId}`);
}

export async function actualizarRemito(formData: FormData) {
  const c = leerCabecera(formData);
  const remitoId = c.remitoId ?? "";
  if (!c.fecha) volverA(c.slug, c.gastoId, remitoId, "Poné la fecha del remito.");
  if (c.items.length === 0) volverA(c.slug, c.gastoId, remitoId, "Cargá qué materiales llegaron.");

  const supabase = await createClient();

  const { data: previo } = await supabase
    .from("acopio_retiros")
    .select("archivo_drive_id, archivo_nombre, archivo_mime, archivo_tamano")
    .eq("id", remitoId)
    .eq("gasto_id", c.gastoId)
    .maybeSingle();
  if (!previo) volverA(c.slug, c.gastoId, remitoId, "No se encontró el remito.");
  const lugar = await lugarDeEntrega(supabase, c.lugar);
  if ("error" in lugar) volverA(c.slug, c.gastoId, remitoId, lugar.error);

  // El archivo: el nuevo reemplaza al anterior; "Quitar" lo saca; si no, queda.
  let archivo: ArchivoSubido | null = previo.archivo_drive_id
    ? {
        id: previo.archivo_drive_id,
        nombre: previo.archivo_nombre ?? "",
        mimeType: previo.archivo_mime ?? "",
        tamano: Number(previo.archivo_tamano ?? 0),
      }
    : null;
  let aBorrar: string | null = null;
  if (c.archivo) {
    const subido = await subir(c.slug, c.fecha, c.archivo);
    if (typeof subido === "string") volverA(c.slug, c.gastoId, remitoId, subido);
    aBorrar = archivo?.id ?? null;
    archivo = subido;
  } else if (c.quitarArchivo && archivo) {
    aBorrar = archivo.id;
    archivo = null;
  }

  const { data, error } = await supabase
    .from("acopio_retiros")
    .update({
      fecha: c.fecha,
      numero: c.numero,
      deposito_id: lugar.id,
      observaciones: c.observaciones,
      automatico: false,
      ...columnasDeArchivo(archivo),
    })
    .eq("id", remitoId)
    .eq("gasto_id", c.gastoId)
    .select("id");

  if (error) volverA(c.slug, c.gastoId, remitoId, error.message);
  // Antes de reemplazar los items: si la cabecera no se guardó, borrarlos
  // dejaría el remito vacío.
  if (noTocoNada(data)) {
    volverA(c.slug, c.gastoId, remitoId, sinPermisoPara("modificar este remito"));
  }

  // Los items se reemplazan enteros, como el detalle de un gasto.
  const { error: errorBorrado } = await supabase
    .from("acopio_retiro_items")
    .delete()
    .eq("retiro_id", remitoId);
  if (errorBorrado) volverA(c.slug, c.gastoId, remitoId, errorBorrado.message);

  const { error: errorItems } = await supabase
    .from("acopio_retiro_items")
    .insert(c.items.map((i) => ({ ...i, retiro_id: remitoId })));
  if (errorItems) volverA(c.slug, c.gastoId, remitoId, errorItems.message);

  if (aBorrar) await eliminarArchivo(aBorrar).catch(() => {});

  revalidatePath("/", "layout");
  redirect(`/obras/${c.slug}/gastos/${c.gastoId}`);
}

export async function eliminarRemito(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const gastoId = String(formData.get("gasto_id") ?? "");
  const remitoId = String(formData.get("remito_id") ?? "");

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("acopio_retiros")
    .delete()
    .eq("id", remitoId)
    .eq("gasto_id", gastoId)
    .select("id, archivo_drive_id");

  if (error) volverA(slug, gastoId, remitoId, error.message);
  if (noTocoNada(data)) {
    volverA(slug, gastoId, remitoId, sinPermisoPara("borrar este remito"));
  }
  const archivo = data?.[0]?.archivo_drive_id;
  if (archivo) await eliminarArchivo(archivo).catch(() => {});

  revalidatePath("/", "layout");
  redirect(`/obras/${slug}/gastos/${gastoId}`);
}
