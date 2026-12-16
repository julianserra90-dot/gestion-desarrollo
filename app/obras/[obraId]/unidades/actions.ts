"use server";

import { revalidatePath } from "next/cache";
import { carpetaDrive } from "@/lib/carpetas-drive";
import { eliminarArchivo, subirArchivo } from "@/lib/drive";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";
import { ESTADOS_DE_UNIDAD, limpiarTipo, type DatosDeUnidad } from "@/lib/unidades-funcionales";

type Resultado = { error?: string };

/**
 * Guarda lo cargado de una unidad: su tipo, estado, precio, comprador y
 * observaciones. La primera vez que se toca una unidad del plano se crea su
 * fila; después se la encuentra por su piso y su nombre.
 */
export async function guardarUnidad(
  obraId: string,
  datos: Omit<DatosDeUnidad, "id"> & { id: string | null }
): Promise<Resultado & { id?: string }> {
  const nombre = datos.nombre.trim();
  if (!nombre) return { error: "La unidad no tiene nombre." };
  const tipo = limpiarTipo(datos.tipo ?? "");
  if (!tipo) return { error: "Elegí qué es la unidad." };
  if (tipo.length > 60) return { error: "El nombre de la tipología es muy largo." };
  if (!(ESTADOS_DE_UNIDAD as readonly string[]).includes(datos.estado)) return { error: "Elegí el estado." };
  if (datos.precioUsd !== null && (!Number.isFinite(datos.precioUsd) || datos.precioUsd < 0)) {
    return { error: "El precio no puede ser negativo." };
  }

  const fila = {
    obra_id: obraId,
    piso: datos.piso,
    nombre,
    tipo,
    estado: datos.estado,
    // Al costo, el precio no se guarda: sale de la obra.
    precio_usd: datos.alCosto ? null : datos.precioUsd,
    al_costo: datos.alCosto ?? false,
    comprador_id: datos.compradorId,
    observaciones: datos.observaciones.trim() || null,
  };

  const supabase = await createClient();
  const escribir = (valores: Partial<typeof fila>) =>
    datos.id
      ? supabase.from("unidades").update(valores).eq("id", datos.id).select("id")
      : supabase.from("unidades").insert(valores as typeof fila).select("id");
  let { data, error } = await escribir(fila);
  // Sin la migración de las unidades al costo: si no es una, se guarda igual.
  if (error?.message.includes("al_costo")) {
    if (datos.alCosto) return { error: "Falta correr la migración de las unidades al costo (npx supabase db push)." };
    const { al_costo: _sinUsar, ...sinAlCosto } = fila;
    void _sinUsar;
    ({ data, error } = await escribir(sinAlCosto));
  }
  if (error?.message.includes("unidades_sin_repetir")) {
    return { error: "Esa unidad ya estaba cargada: recargá la página." };
  }
  if (error) return { error: error.message };
  if (!data || noTocoNada(data)) return { error: sinPermisoPara("cargar unidades") };

  revalidatePath("/obras", "layout");
  return { id: data[0].id };
}

/** Borra lo cargado de una unidad que ya no está en el plano. */
export async function borrarUnidad(id: string): Promise<Resultado> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("unidades").delete().eq("id", id).select("id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("borrar unidades") };
  revalidatePath("/obras", "layout");
  return {};
}

/**
 * La imagen de una unidad, para el resumen que se le manda al comprador
 * (pedido del usuario, 15/12/2026: "para cada unidad que se vincula con un
 * cliente subamos una imagen de la unidad en JPG"). Va a Drive, como la
 * portada de la obra. Si la unidad todavía no tenía fila, se crea con lo que
 * muestra la tabla. La imagen anterior no se borra de Drive: un resumen ya
 * enviado puede estar mostrándola.
 */
export async function subirImagenDeUnidad(formData: FormData): Promise<Resultado & { id?: string; imagenDriveId?: string }> {
  const obraId = String(formData.get("obra_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const imagen = formData.get("imagen");
  let datos: Omit<DatosDeUnidad, "id"> & { id: string | null };
  try {
    datos = JSON.parse(String(formData.get("datos") ?? ""));
  } catch {
    return { error: "No se recibió la unidad." };
  }
  if (!(imagen instanceof File) || imagen.size === 0) return { error: "No se recibió la imagen." };
  if (!/^image\/(jpeg|png|webp)$/.test(imagen.type)) return { error: "La imagen tiene que ser JPG, PNG o WebP." };
  if (imagen.size > 15 * 1024 * 1024) return { error: "La imagen pesa más de 15 MB." };

  let id = datos.id;
  if (!id) {
    const creada = await guardarUnidad(obraId, datos);
    if (creada.error || !creada.id) return { error: creada.error ?? "No se pudo crear la unidad." };
    id = creada.id;
  }

  let subida;
  try {
    subida = await subirArchivo({
      archivo: imagen,
      nombre: imagen.name || `${datos.nombre}.jpg`,
      obraSlug: slug,
      carpeta: carpetaDrive.unidad(),
    });
  } catch (e) {
    return { error: `No se pudo subir la imagen: ${e instanceof Error ? e.message : "error"}` };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("unidades")
    .update({ imagen_drive_id: subida.id, imagen_nombre: subida.nombre, imagen_mime: subida.mimeType })
    .eq("id", id)
    .select("id");
  // Si no quedó anotada, que no quede suelta en Drive.
  if (error || noTocoNada(data)) await eliminarArchivo(subida.id).catch(() => {});
  if (error?.message.includes("imagen_drive_id")) {
    return { error: "Falta correr la migración de la imagen de la unidad (npx supabase db push)." };
  }
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("cargar unidades") };

  revalidatePath("/obras", "layout");
  return { id, imagenDriveId: subida.id };
}
