/**
 * El lugar de entrega que eligió un formulario (`LugarDeEntrega`), como id de
 * depósito: null es la obra. Si se eligió uno nuevo, se crea; si ya había uno
 * con ese nombre, se usa ése.
 *
 * SÓLO SERVIDOR.
 */

import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type LugarElegido = { id: string | null; nuevo: { nombre: string; direccion: string | null } | null };

export function leerLugar(formData: FormData, name: string): LugarElegido {
  const valor = String(formData.get(name) ?? "").trim();
  if (valor !== "nuevo") return { id: valor === "" ? null : valor, nuevo: null };
  const direccion = String(formData.get(`${name}_direccion`) ?? "").trim();
  return {
    id: null,
    nuevo: {
      nombre: String(formData.get(`${name}_nombre`) ?? "").trim(),
      direccion: direccion === "" ? null : direccion,
    },
  };
}

/** El id del depósito, o el problema. */
export async function lugarDeEntrega(
  supabase: Supabase,
  lugar: LugarElegido
): Promise<{ id: string | null } | { error: string }> {
  if (!lugar.nuevo) return { id: lugar.id };
  if (!lugar.nuevo.nombre) return { error: "Poné el nombre del lugar de entrega." };

  const { data, error } = await supabase
    .from("depositos")
    .insert({ nombre: lugar.nuevo.nombre, direccion: lugar.nuevo.direccion })
    .select("id")
    .single();
  if (data) return { id: data.id };

  if (error?.code === "23505") {
    const { data: existente } = await supabase
      .from("depositos")
      .select("id")
      .eq("nombre", lugar.nuevo.nombre)
      .maybeSingle();
    if (existente) return { id: existente.id };
  }
  return { error: error?.message ?? "No se pudo agregar el lugar de entrega." };
}
