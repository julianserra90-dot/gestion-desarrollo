"use server";

import { revalidatePath } from "next/cache";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";
import { ESTADOS_DE_UNIDAD, TIPOS_DE_UNIDAD, type DatosDeUnidad } from "@/lib/unidades-funcionales";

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
  if (!(TIPOS_DE_UNIDAD as readonly string[]).includes(datos.tipo)) return { error: "Elegí qué es la unidad." };
  if (!(ESTADOS_DE_UNIDAD as readonly string[]).includes(datos.estado)) return { error: "Elegí el estado." };
  if (datos.precioUsd !== null && (!Number.isFinite(datos.precioUsd) || datos.precioUsd < 0)) {
    return { error: "El precio no puede ser negativo." };
  }

  const fila = {
    obra_id: obraId,
    piso: datos.piso,
    nombre,
    tipo: datos.tipo,
    estado: datos.estado,
    precio_usd: datos.precioUsd,
    comprador_id: datos.compradorId,
    observaciones: datos.observaciones.trim() || null,
  };

  const supabase = await createClient();
  const { data, error } = datos.id
    ? await supabase.from("unidades").update(fila).eq("id", datos.id).select("id")
    : await supabase.from("unidades").insert(fila).select("id");
  if (error?.message.includes("unidades_sin_repetir")) {
    return { error: "Esa unidad ya estaba cargada: recargá la página." };
  }
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("cargar unidades") };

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
