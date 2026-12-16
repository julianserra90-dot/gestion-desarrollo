"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { montosDelCertificado } from "@/lib/certificados-calculo";
import { anticipoDisponible, getCertificado, renglonesPropuestos } from "@/lib/certificados";
import { getObraPorSlug } from "@/lib/obras";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";

/**
 * Certificados de obra: se arman desde la ficha del contratista y se pagan con
 * gastos (ver `lib/certificados.ts`). Escribirlos es del administrador; el
 * candado está en la base (RLS y triggers), y acá se traduce lo que la base
 * rechaza a algo que se pueda leer.
 */

const hoy = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

function diaSiguiente(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Arma un certificado nuevo en borrador, con todo precargado: el período
 * arranca al día siguiente del anterior y cierra hoy; cada rubro propone lo
 * que Avances dice hecho y todavía no se certificó; el fondo de reparo es el
 * del certificado anterior, y se descuenta todo el anticipo que se pueda.
 *
 * Si ya hay uno en borrador lleva a ése: dos borradores a la vez se pisarían
 * lo "certificado antes".
 */
export async function crearCertificado(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const proveedorId = String(formData.get("proveedor_id") ?? "");
  const ficha = `/obras/${slug}/proveedor/${proveedorId}`;
  const conError = (m: string): never => redirect(`${ficha}?error=${encodeURIComponent(m)}`);

  const obra = await getObraPorSlug(slug);
  if (!obra) return conError("No se encontró la obra.");

  const supabase = await createClient();
  const { data: previos } = await supabase
    .from("certificados")
    .select("id, numero, hasta, estado, fondo_reparo_pct")
    .eq("obra_id", obra.id)
    .eq("proveedor_id", proveedorId)
    .order("numero", { ascending: false });

  const enBorrador = (previos ?? []).find((c) => c.estado === "Borrador");
  if (enBorrador) redirect(`/obras/${slug}/certificados/${enBorrador.id}`);

  const ultimo = previos?.[0];
  const hasta = hoy();
  let desde = ultimo ? diaSiguiente(ultimo.hasta) : (obra.fecha_inicio ?? hasta);
  if (desde > hasta) desde = hasta;

  const renglones = await renglonesPropuestos(obra.id, proveedorId, hasta);
  if (renglones.length === 0) {
    conError(
      "No tiene cotizaciones de mano de obra aprobadas en esta obra: el certificado sale de lo cotizado."
    );
  }

  const fondoReparoPct = Number(ultimo?.fondo_reparo_pct ?? 0);
  const sinAnticipo = montosDelCertificado({ renglones, fondoReparoPct, anticipoDescontado: 0 });
  const anticipo = Math.min(
    await anticipoDisponible(obra.id, proveedorId),
    sinAnticipo.neto
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: creado, error } = await supabase
    .from("certificados")
    .insert({
      obra_id: obra.id,
      proveedor_id: proveedorId,
      numero: (ultimo?.numero ?? 0) + 1,
      desde,
      hasta,
      fondo_reparo_pct: fondoReparoPct,
      anticipo_descontado: Math.max(0, anticipo),
      creado_por: user?.id ?? null,
    })
    .select("id")
    .maybeSingle();

  if (error || !creado) {
    return conError(error?.message ?? sinPermisoPara("armar certificados"));
  }

  const { error: errorRenglones } = await supabase.from("certificado_rubros").insert(
    renglones.map((r) => ({
      certificado_id: creado.id,
      rubro_id: r.rubroId,
      cotizado: r.cotizado,
      avance_anterior: r.avanceAnterior,
      avance_periodo: r.avancePeriodo,
      avance_cargado: r.avanceCargado,
      cac_factor: r.factorCac,
      cac_mes: r.mesCac ? `${r.mesCac}-01` : null,
    }))
  );

  if (errorRenglones) {
    // Sin renglones el certificado no dice nada: se borra y se avisa.
    await supabase.from("certificados").delete().eq("id", creado.id);
    return conError(errorRenglones.message);
  }

  revalidatePath(ficha);
  redirect(`/obras/${slug}/certificados/${creado.id}`);
}

/**
 * Guarda un borrador. `aprobarCertificado` lo guarda y además lo aprueba:
 * desde ahí queda fijo y se puede pagar.
 *
 * Si cambió la fecha de cierre se vuelve a leer lo que dice Avances a esa
 * fecha (la columna de referencia), pero lo que se certifica en cada rubro es
 * lo que quedó escrito: no se pisa una corrección a mano.
 */
export async function aprobarCertificado(formData: FormData) {
  return guardarCertificado(formData, true);
}

export async function guardarCertificado(formData: FormData, aprobar = false) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("certificado_id") ?? "");
  const pagina = `/obras/${slug}/certificados/${id}`;
  const conError = (m: string): never => redirect(`${pagina}?error=${encodeURIComponent(m)}`);

  const desde = String(formData.get("desde") ?? "");
  const hasta = String(formData.get("hasta") ?? "");
  const fondoReparoPct = Number(formData.get("fondo_reparo_pct") ?? 0);
  const anticipo = Number(formData.get("anticipo_descontado") ?? 0);
  const observaciones = String(formData.get("observaciones") ?? "").trim() || null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) {
    conError("Poné las dos fechas del período.");
  }
  if (hasta < desde) conError("El período termina antes de empezar.");
  if (!(fondoReparoPct >= 0 && fondoReparoPct <= 100)) conError("El fondo de reparo va de 0 a 100 %.");
  if (!(anticipo >= 0)) conError("El anticipo a descontar no puede ser negativo.");

  const actual = await getCertificado(id);
  if (!actual) return conError("No se encontró el certificado.");
  if (actual.estado !== "Borrador") conError("Un certificado aprobado no se modifica.");

  // Lo de Avances a la nueva fecha, y lo certificado antes (por si en el
  // medio se aprobó o borró otro).
  const propuestos = await renglonesPropuestos(actual.obraId, actual.proveedorId, hasta, id);
  const referencia = new Map(propuestos.map((r) => [r.rubroId, r]));

  const renglones = actual.montos.renglones.map((r) => {
    const ref = referencia.get(r.rubroId);
    const anterior = ref?.avanceAnterior ?? r.avanceAnterior;
    const escrito = Number(String(formData.get(`avance_${r.rubroId}`) ?? "").replace(",", "."));
    if (!Number.isFinite(escrito) || escrito < 0) conError(`Revisá el avance de ${r.rubro}.`);
    if (anterior + escrito > 100.001) {
      conError(`${r.rubro}: ya tiene ${anterior} % certificado; en este período va como mucho ${Math.round((100 - anterior) * 100) / 100} %.`);
    }
    return {
      ...r,
      avanceAnterior: anterior,
      avancePeriodo: Math.round(escrito * 100) / 100,
      avanceCargado: ref ? ref.avanceCargado : r.avanceCargado,
      // El CAC es el de la fecha de cierre: si cambió, cambia con ella.
      factorCac: ref ? ref.factorCac : r.factorCac,
      mesCac: ref ? ref.mesCac : r.mesCac,
    };
  });

  const disponible = await anticipoDisponible(actual.obraId, actual.proveedorId, id);
  if (anticipo > disponible + 0.01) {
    conError(`Hay ${disponible.toLocaleString("es-AR")} pesos de anticipo sin descontar; no se puede descontar más.`);
  }
  // El anticipo se guarda recortado a lo que el período alcanza a cubrir, que
  // es lo que ya mostraba la vista previa: bajar un porcentaje con el anticipo
  // descontado al tope no tiene que obligar a corregir el anticipo a mano.
  const montos = montosDelCertificado({ renglones, fondoReparoPct, anticipoDescontado: anticipo });
  const anticipoGuardado = montos.anticipo;
  if (aprobar && montos.bruto <= 0) conError("No hay nada certificado en este período.");

  const supabase = await createClient();

  for (const r of renglones) {
    const { data, error } = await supabase
      .from("certificado_rubros")
      .update({
        avance_anterior: r.avanceAnterior,
        avance_periodo: r.avancePeriodo,
        avance_cargado: r.avanceCargado,
        cac_factor: r.factorCac,
        cac_mes: r.mesCac ? `${r.mesCac}-01` : null,
      })
      .eq("certificado_id", id)
      .eq("rubro_id", r.rubroId)
      .select("id");
    if (error) conError(error.message);
    if (noTocoNada(data)) conError(sinPermisoPara("modificar certificados"));
  }

  const { data, error } = await supabase
    .from("certificados")
    .update({
      desde,
      hasta,
      fondo_reparo_pct: fondoReparoPct,
      anticipo_descontado: anticipoGuardado,
      observaciones,
      ...(aprobar ? { estado: "Aprobado", aprobado_en: new Date().toISOString() } : {}),
    })
    .eq("id", id)
    .select("id");

  if (error) conError(error.message);
  if (noTocoNada(data)) conError(sinPermisoPara("modificar certificados"));

  revalidatePath(`/obras/${slug}/proveedor/${actual.proveedorId}`);
  revalidatePath(pagina);
  redirect(`${pagina}?ok=${aprobar ? "aprobado" : "guardado"}`);
}

/** Vuelve un aprobado a borrador. La base lo rechaza si ya tiene pagos. */
export async function volverABorrador(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("certificado_id") ?? "");
  const pagina = `/obras/${slug}/certificados/${id}`;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("certificados")
    .update({ estado: "Borrador", aprobado_en: null })
    .eq("id", id)
    .select("proveedor_id");

  if (error) redirect(`${pagina}?error=${encodeURIComponent(error.message)}`);
  if (noTocoNada(data)) {
    redirect(`${pagina}?error=${encodeURIComponent(sinPermisoPara("modificar certificados"))}`);
  }

  revalidatePath(`/obras/${slug}/proveedor/${data![0].proveedor_id}`);
  revalidatePath(pagina);
  redirect(pagina);
}

/** Borra un borrador. Uno aprobado no se borra (lo frena la base). */
export async function eliminarCertificado(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("certificado_id") ?? "");
  const pagina = `/obras/${slug}/certificados/${id}`;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("certificados")
    .delete()
    .eq("id", id)
    .select("proveedor_id");

  if (error) redirect(`${pagina}?error=${encodeURIComponent(error.message)}`);
  if (noTocoNada(data)) {
    redirect(`${pagina}?error=${encodeURIComponent(sinPermisoPara("borrar certificados"))}`);
  }

  const ficha = `/obras/${slug}/proveedor/${data![0].proveedor_id}`;
  revalidatePath(ficha);
  redirect(ficha);
}
