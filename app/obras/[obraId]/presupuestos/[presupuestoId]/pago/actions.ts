"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ACTUALIZACIONES, CUOTA_CADA, MODALIDADES } from "@/lib/forma-de-pago";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";

/**
 * La forma de pago de una cotización (ver `lib/forma-de-pago.ts`): la
 * modalidad, el CAC y los tramos de la cuota. Escribe el administrador; el
 * candado está en la base.
 */

const pagina = (slug: string, id: string) => `/obras/${slug}/presupuestos/${id}/pago`;

function volver(slug: string, id: string, error?: string): never {
  redirect(error ? `${pagina(slug, id)}?error=${encodeURIComponent(error)}` : pagina(slug, id));
}

const esMes = (m: string) => /^\d{4}-\d{2}$/.test(m);

/** Después de tocar la forma de pago cambian la ficha y los certificados. */
async function refrescar(slug: string, id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("presupuestos").select("proveedor_id").eq("id", id).maybeSingle();
  if (data?.proveedor_id) revalidatePath(`/obras/${slug}/proveedor/${data.proveedor_id}`);
  revalidatePath(pagina(slug, id));
}

export async function guardarFormaDePago(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("presupuesto_id") ?? "");
  const modalidad = String(formData.get("pago_modalidad") ?? "");
  const cada = String(formData.get("cuota_cada") ?? "Semanal");
  const ajusta = formData.get("cac_ajusta") === "on";
  const mesBase = String(formData.get("cac_mes_base") ?? "");
  const cadaMesesTexto = String(formData.get("cac_cada_meses") ?? "");
  const cadaMeses = cadaMesesTexto === "" ? null : Number(cadaMesesTexto);

  if (!MODALIDADES.includes(modalidad as never)) volver(slug, id, "Elegí la modalidad de pago.");
  if (!CUOTA_CADA.includes(cada as never)) volver(slug, id, "Elegí cada cuánto se paga la cuota.");
  if (ajusta && !esMes(mesBase)) volver(slug, id, "Elegí el mes base del CAC.");
  if (!ACTUALIZACIONES.some((a) => a.valor === cadaMeses)) volver(slug, id, "Elegí cada cuánto se actualiza el CAC.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("presupuestos")
    .update({
      pago_modalidad: modalidad,
      cuota_cada: cada,
      cac_ajusta: ajusta,
      // El mes base queda guardado aunque se apague el ajuste: prenderlo de
      // nuevo no obliga a volver a elegirlo.
      cac_mes_base: esMes(mesBase) ? `${mesBase}-01` : null,
      cac_cada_meses: cadaMeses,
    })
    .eq("id", id)
    .select("id");

  if (error) volver(slug, id, error.message);
  if (noTocoNada(data)) volver(slug, id, sinPermisoPara("cambiar la forma de pago"));

  await refrescar(slug, id);
  volver(slug, id);
}

export async function agregarTramo(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("presupuesto_id") ?? "");
  const desde = String(formData.get("desde") ?? "");
  const monto = Number(formData.get("monto") ?? 0);
  const mesBase = String(formData.get("cac_mes_base") ?? "");

  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) volver(slug, id, "Poné desde qué día rige la cuota.");
  if (!(monto > 0)) volver(slug, id, "Poné el monto de la cuota.");

  const supabase = await createClient();
  const { error } = await supabase.from("presupuesto_cuotas").insert({
    presupuesto_id: id,
    desde,
    monto,
    cac_mes_base: esMes(mesBase) ? `${mesBase}-01` : null,
  });

  if (error) {
    volver(
      slug,
      id,
      error.code === "23505"
        ? "Ya hay una cuota que arranca ese día."
        : error.code === "42501"
          ? sinPermisoPara("cambiar la forma de pago")
          : error.message
    );
  }

  await refrescar(slug, id);
  volver(slug, id);
}

export async function quitarTramo(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("presupuesto_id") ?? "");
  const desde = String(formData.get("desde") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("presupuesto_cuotas")
    .delete()
    .eq("presupuesto_id", id)
    .eq("desde", desde)
    .select("id");

  if (error) volver(slug, id, error.message);
  if (noTocoNada(data)) volver(slug, id, sinPermisoPara("cambiar la forma de pago"));

  await refrescar(slug, id);
  volver(slug, id);
}
