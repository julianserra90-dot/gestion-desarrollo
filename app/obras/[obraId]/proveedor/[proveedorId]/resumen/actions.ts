"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getFichaDeProveedor } from "@/lib/ficha-de-proveedor";
import { getObraPorSlug } from "@/lib/obras";
import { createClient } from "@/lib/supabase/server";

/**
 * Guarda el resumen de un contratista o proveedor en su registro. Los datos se
 * vuelven a armar acá, en el servidor: no se confía en lo que manda la página.
 */
export async function guardarResumenDeProveedor(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const proveedorId = String(formData.get("proveedor_id") ?? "");
  const base = `/obras/${slug}/proveedor/${proveedorId}`;
  const conError = (m: string) => redirect(`${base}/resumen?error=${encodeURIComponent(m)}`);

  const obra = await getObraPorSlug(slug);
  if (!obra) return conError("No se encontró la obra.");
  const ficha = await getFichaDeProveedor(obra, proveedorId);
  if (!ficha) return conError("No se encontró el proveedor.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resumenes_enviados")
    .insert({ obra_id: obra.id, proveedor_id: proveedorId, datos: ficha })
    .select("id");

  if (error || !data?.length) {
    return conError(
      error?.message.includes("resumenes_enviados") || error?.message.includes("proveedor_id")
        ? "Falta correr la migración del registro de resúmenes (npx supabase db push)."
        : (error?.message ?? "No tenés permiso para guardar resúmenes.")
    );
  }

  revalidatePath(base);
  redirect(`${base}/resumen?registro=${data[0].id}`);
}
