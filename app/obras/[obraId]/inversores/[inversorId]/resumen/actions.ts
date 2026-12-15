"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getObraPorSlug } from "@/lib/obras";
import { getResumenDeFicha } from "@/lib/resumen-de-ficha";
import { createClient } from "@/lib/supabase/server";

/**
 * Guarda el resumen en el registro de la ficha. Los datos se vuelven a armar
 * acá, en el servidor —no se confía en lo que manda la página—; de la página
 * sólo viene la imagen del 3D, que se dibuja en el navegador.
 */
export async function guardarResumen(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const inversorId = String(formData.get("inversor_id") ?? "");
  const imagen = String(formData.get("imagen") ?? "");
  const base = `/obras/${slug}/inversores/${inversorId}`;

  const obra = await getObraPorSlug(slug);
  if (!obra) redirect(`${base}/resumen?error=${encodeURIComponent("No se encontró la obra.")}`);
  const resumen = await getResumenDeFicha(obra!, inversorId);
  if (!resumen) redirect(`${base}/resumen?error=${encodeURIComponent("No se encontró la ficha.")}`);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resumenes_enviados")
    .insert({
      obra_id: obra!.id,
      inversor_id: inversorId,
      datos: resumen!.datos,
      // Sólo una imagen JPG de la página, y de un tamaño razonable.
      imagen: imagen.startsWith("data:image/jpeg;base64,") && imagen.length < 3_000_000 ? imagen : null,
    })
    .select("id");

  if (error || !data?.length) {
    const mensaje = error?.message.includes("resumenes_enviados")
      ? "Falta correr la migración del registro de resúmenes (npx supabase db push)."
      : (error?.message ?? "No tenés permiso para guardar resúmenes.");
    redirect(`${base}/resumen?error=${encodeURIComponent(mensaje)}`);
  }

  revalidatePath(base);
  redirect(`${base}/resumen?registro=${data![0].id}`);
}
