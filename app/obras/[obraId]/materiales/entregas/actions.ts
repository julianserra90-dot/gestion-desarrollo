"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { carpetaDrive } from "@/lib/carpetas-drive";
import { eliminarArchivo, subirArchivo, type ArchivoSubido } from "@/lib/drive";
import { getEntregasDeCompra, getEntregasDeObra, guardadoEn } from "@/lib/entregas";
import { leerCantidad } from "@/lib/entregas-calculo";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";

/**
 * Depósitos (uno para todas las obras) y traslados de un depósito a la obra.
 * Escribir es del administrador (políticas `depositos_admin`,
 * `traslados_admin`); con RLS un cambio sin permiso no falla, no toca nada,
 * y por eso se mira lo que volvió.
 */

function volverA(ruta: string, mensaje: string): never {
  redirect(`${ruta}?error=${encodeURIComponent(mensaje)}`);
}

const entregas = (slug: string) => `/obras/${slug}/materiales/entregas`;

/**
 * Lo que se tildó como llegado en una compra (`LlegadaDeCompra`): un remito
 * en la obra, con la fecha elegida y lo tildado; lo demás sigue pendiente.
 * En un acopio el remito va sin precio y toma el del acopio.
 */
export async function recibirMarcado(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const gastoId = String(formData.get("gasto_id") ?? "");
  const fecha = String(formData.get("fecha") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) volverA(entregas(slug), "Poné la fecha en que llegó.");

  const supabase = await createClient();
  const { data: gasto } = await supabase.from("gastos").select("obra_id").eq("id", gastoId).maybeSingle();
  if (!gasto) volverA(entregas(slug), "No se encontró la compra.");

  const { compra } = await getEntregasDeCompra(gasto.obra_id, gastoId);
  const items: { material_id: string; cantidad: number; orden: number }[] = [];
  for (const m of compra?.materiales ?? []) {
    if (formData.get(`llego_${m.materialId}`) === null) continue;
    const cantidad = leerCantidad(String(formData.get(`cantidad_${m.materialId}`) ?? ""));
    if (!(cantidad > 0)) volverA(entregas(slug), `Poné cuánto llegó de ${m.material}.`);
    if (cantidad > m.pendiente + 0.0005) {
      volverA(entregas(slug), `De ${m.material} faltaban ${m.pendiente}: no puede llegar más.`);
    }
    items.push({ material_id: m.materialId, cantidad, orden: items.length });
  }
  if (items.length === 0) volverA(entregas(slug), "Tildá lo que llegó.");

  const { data: remito, error } = await supabase
    .from("acopio_retiros")
    .insert({ gasto_id: gastoId, fecha, deposito_id: null })
    .select("id")
    .maybeSingle();
  if (error) volverA(entregas(slug), error.message);
  if (!remito) volverA(entregas(slug), sinPermisoPara("cargar remitos"));

  const { error: errorItems } = await supabase
    .from("acopio_retiro_items")
    .insert(items.map((i) => ({ ...i, retiro_id: remito.id })));
  if (errorItems) {
    await supabase.from("acopio_retiros").delete().eq("id", remito.id);
    volverA(entregas(slug), errorItems.message);
  }

  revalidatePath("/", "layout");
  redirect(entregas(slug));
}

export async function crearDeposito(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const nombre = String(formData.get("nombre") ?? "").trim();
  const direccion = String(formData.get("direccion") ?? "").trim();
  if (!nombre) volverA(entregas(slug), "Poné el nombre del depósito.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("depositos")
    .insert({ nombre, direccion: direccion === "" ? null : direccion })
    .select("id");
  if (error) {
    volverA(
      entregas(slug),
      error.code === "23505" ? "Ya hay un depósito con ese nombre." : error.message
    );
  }
  if (noTocoNada(data)) volverA(entregas(slug), sinPermisoPara("agregar depósitos"));

  revalidatePath("/", "layout");
  redirect(entregas(slug));
}

export async function eliminarDeposito(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("deposito_id") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase.from("depositos").delete().eq("id", id).select("id");
  if (error) {
    volverA(
      entregas(slug),
      error.code === "23503" ? "Ese depósito tiene entregas cargadas: no se puede borrar." : error.message
    );
  }
  if (noTocoNada(data)) volverA(entregas(slug), sinPermisoPara("borrar depósitos"));

  revalidatePath("/", "layout");
  redirect(entregas(slug));
}

/**
 * Un traslado: lo que se lleva de un depósito a la obra. El formulario manda
 * una cantidad por cada cosa guardada (`llevar_<gastoId>_<materialId>`); las
 * vacías no van. No se puede llevar más de lo que hay.
 */
export async function crearTraslado(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const obraId = String(formData.get("obra_id") ?? "");
  const depositoId = String(formData.get("deposito_id") ?? "");
  const fecha = String(formData.get("fecha") ?? "").trim();
  const numero = String(formData.get("numero") ?? "").trim();
  const observaciones = String(formData.get("observaciones") ?? "").trim();
  const archivo = formData.get("archivo");
  const formulario = `/obras/${slug}/materiales/entregas/traslado`;
  const volver: (mensaje: string) => never = (mensaje) =>
    redirect(`${formulario}?deposito=${depositoId}&error=${encodeURIComponent(mensaje)}`);

  if (!fecha) volver("Poné la fecha del traslado.");

  const hay = guardadoEn(await getEntregasDeObra(obraId), depositoId);
  const items: { gasto_id: string; material_id: string; cantidad: number; orden: number }[] = [];
  for (const g of hay) {
    const escrito = String(formData.get(`llevar_${g.gastoId}_${g.materialId}`) ?? "").trim();
    if (escrito === "") continue;
    const cantidad = leerCantidad(escrito);
    if (!Number.isFinite(cantidad) || cantidad < 0) volver(`Revisá la cantidad de ${g.material}.`);
    if (cantidad === 0) continue;
    if (cantidad > g.cantidad + 0.0005) {
      volver(`De ${g.material} hay ${g.cantidad} en el depósito: no se puede llevar más.`);
    }
    items.push({ gasto_id: g.gastoId, material_id: g.materialId, cantidad, orden: items.length });
  }
  if (items.length === 0) volver("Poné cuánto se lleva de algo.");

  let subido: ArchivoSubido | null = null;
  if (archivo instanceof File && archivo.size > 0) {
    subido = await subirArchivo({
      archivo,
      nombre: archivo.name,
      obraSlug: slug,
      carpeta: carpetaDrive.remito(fecha),
    }).catch((e) => volver(`No se pudo subir el remito: ${e instanceof Error ? e.message : "error"}`));
  }

  const supabase = await createClient();
  const { data: traslado, error } = await supabase
    .from("traslados")
    .insert({
      obra_id: obraId,
      deposito_id: depositoId,
      fecha,
      numero: numero === "" ? null : numero,
      observaciones: observaciones === "" ? null : observaciones,
      archivo_drive_id: subido?.id ?? null,
      archivo_nombre: subido?.nombre ?? null,
      archivo_mime: subido?.mimeType ?? null,
      archivo_tamano: subido?.tamano ?? null,
    })
    .select("id")
    .single();
  if (error || !traslado) {
    if (subido) await eliminarArchivo(subido.id).catch(() => {});
    volver(error?.message ?? "No se pudo guardar.");
  }

  const { error: errorItems } = await supabase
    .from("traslado_items")
    .insert(items.map((i) => ({ ...i, traslado_id: traslado.id })));
  if (errorItems) {
    await supabase.from("traslados").delete().eq("id", traslado.id);
    if (subido) await eliminarArchivo(subido.id).catch(() => {});
    volver(errorItems.message);
  }

  revalidatePath("/", "layout");
  redirect(entregas(slug));
}

export async function eliminarTraslado(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("traslado_id") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("traslados")
    .delete()
    .eq("id", id)
    .select("id, archivo_drive_id");
  if (error) volverA(entregas(slug), error.message);
  if (noTocoNada(data)) volverA(entregas(slug), sinPermisoPara("borrar este traslado"));
  const archivo = data?.[0]?.archivo_drive_id;
  if (archivo) await eliminarArchivo(archivo).catch(() => {});

  revalidatePath("/", "layout");
  redirect(entregas(slug));
}
