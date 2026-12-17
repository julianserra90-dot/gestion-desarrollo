// SÓLO SERVIDOR.
import { getAvancePorRubro } from "@/lib/avances";
import { createClient } from "@/lib/supabase/server";

/**
 * La ficha de un contratista o proveedor en una obra (pedido del usuario,
 * 15/12/2026: "lo mismo para los contratistas de las obras o proveedores, que
 * todo se vaya vinculando"). Junta lo que ya estaba suelto: lo que cotizó
 * (cotizaciones aprobadas), lo que se le pagó (gastos), y el avance de los
 * rubros que tiene a cargo, que dice cuánto le corresponde cobrar hasta hoy.
 *
 * Todo en pesos, como los gastos y lo cotizado en Presupuestos. Todo
 * serializable: es también lo que se guarda en el registro de resúmenes.
 */
export type RubroDelProveedor = {
  rubroId: string | null;
  nombre: string;
  /** Mano de obra, Materiales…: lo que cotizó o, si no cotizó, lo que se le pagó. */
  tipos: string[];
  cotizado: number;
  /** El acumulado del rubro (0 a 100). Null si el rubro no carga avance. */
  avance: number | null;
  /** Lo cotizado por el avance: lo que le corresponde cobrar hasta hoy. */
  segunAvance: number;
  pagado: number;
};

export type CotizacionDelProveedor = {
  id: string;
  numero: string | null;
  fecha: string;
  rubro: string;
  tipo: string;
  estado: string;
  moneda: string;
  monto: number;
  /** Cómo se le paga: por avance (certificados) o por cuota fija. */
  modalidad: "Avance" | "Cuota";
};

export type PagoAlProveedor = {
  id: string;
  fecha: string;
  rubro: string;
  tipo: string;
  detalle: string | null;
  tipoFactura: string | null;
  comprobanteDriveId: string | null;
  pago: string;
  monto: number;
};

export type FichaDeProveedor = {
  fecha: string;
  obra: string;
  proveedor: { id: string; nombre: string; tipo: string; telefono: string | null; rubro: string | null };
  rubros: RubroDelProveedor[];
  cotizaciones: CotizacionDelProveedor[];
  pagos: PagoAlProveedor[];
  totales: {
    cotizado: number;
    pagado: number;
    /** Lo cotizado que todavía no se le pagó. */
    falta: number;
    /** El avance de sus rubros, pesado por lo que cotizó en cada uno. Null sin cotización. */
    avance: number | null;
    segunAvance: number;
    /** Lo pagado en sus rubros cotizados por encima de lo que le corresponde según el avance. */
    adelantado: number;
  };
};

export async function getFichaDeProveedor(
  obra: { id: string; nombre: string },
  proveedorId: string
): Promise<FichaDeProveedor | null> {
  const supabase = await createClient();

  const [{ data: proveedor }, { data: gastos }, { data: cotizado }, { data: presupuestos }, avances] =
    await Promise.all([
      supabase.from("proveedores").select("id, nombre, tipo, telefono, rubros(nombre)").eq("id", proveedorId).maybeSingle(),
      supabase
        .from("gastos")
        .select(
          "id, fecha, concepto, monto, monto_caja, tipo_gasto, tipo_factura, estado, compartido, comprobante_drive_id, rubro_id, rubros(nombre), pagadora:empresas!gastos_empresa_pagadora_id_fkey(nombre)"
        )
        .eq("obra_id", obra.id)
        .eq("proveedor_id", proveedorId)
        .order("fecha", { ascending: false }),
      supabase
        .from("obra_presupuesto")
        .select("rubro_id, rubro, tipo, cotizado")
        .eq("obra_id", obra.id)
        .eq("proveedor_id", proveedorId)
        .gt("cotizado", 0),
      supabase
        .from("presupuestos")
        .select("id, numero, fecha, tipo, estado, moneda, monto, monto_usd, pago_modalidad, rubros(nombre)")
        .eq("obra_id", obra.id)
        .eq("proveedor_id", proveedorId)
        .order("fecha", { ascending: false }),
      getAvancePorRubro(obra.id),
    ]);

  if (!proveedor) return null;

  // Los anulados no se le pagaron, como en todos los totales de la app.
  const vigentes = (gastos ?? []).filter((g) => g.estado !== "Anulado");
  const avanceDe = new Map(avances.map((a) => [a.rubroId, a]));

  // Un renglón por rubro: los que cotizó y los que se le pagaron sin cotizar.
  const porRubro = new Map<string, RubroDelProveedor>();
  const renglon = (rubroId: string | null, nombre: string) => {
    const clave = rubroId ?? "";
    let r = porRubro.get(clave);
    if (!r) {
      const av = rubroId ? avanceDe.get(rubroId) : undefined;
      r = {
        rubroId,
        nombre,
        tipos: [],
        cotizado: 0,
        avance: av && av.cantCargas > 0 ? Math.min(100, av.acumulado) : av ? 0 : null,
        segunAvance: 0,
        pagado: 0,
      };
      porRubro.set(clave, r);
    }
    return r;
  };
  for (const c of cotizado ?? []) {
    const r = renglon(c.rubro_id, c.rubro ?? "Sin rubro");
    r.cotizado += Number(c.cotizado ?? 0);
    if (c.tipo && !r.tipos.includes(c.tipo)) r.tipos.push(c.tipo);
  }
  for (const g of vigentes) {
    const r = renglon(g.rubro_id, g.rubros?.nombre ?? "Sin rubro");
    r.pagado += Number(g.monto);
    if (r.cotizado === 0 && !r.tipos.includes(g.tipo_gasto)) r.tipos.push(g.tipo_gasto);
  }
  const rubros = [...porRubro.values()].sort((a, b) => b.cotizado - a.cotizado || b.pagado - a.pagado);
  for (const r of rubros) r.segunAvance = r.avance === null ? 0 : (r.cotizado * r.avance) / 100;

  const totalCotizado = rubros.reduce((s, r) => s + r.cotizado, 0);
  const totalPagado = rubros.reduce((s, r) => s + r.pagado, 0);
  // Lo que le corresponde cobrar se mide sólo en los rubros que llevan
  // avance. Un honorario o un trámite (Asesor Estructural) no avanza: si
  // entrara, todo lo que se le pagó saldría como adelantado.
  const cotizados = rubros.filter((r) => r.cotizado > 0 && r.avance !== null);
  const cotizadoConAvance = cotizados.reduce((s, r) => s + r.cotizado, 0);
  const segunAvance = cotizados.reduce((s, r) => s + r.segunAvance, 0);
  const pagadoEnCotizados = cotizados.reduce((s, r) => s + r.pagado, 0);

  const quienPago = (g: (typeof vigentes)[number]) =>
    g.compartido ? "Entre las socias" : g.pagadora?.nombre ? g.pagadora.nombre : Number(g.monto_caja) > 0 ? "Dinero en cuenta" : "—";

  return {
    fecha: new Date().toISOString(),
    obra: obra.nombre,
    proveedor: {
      id: proveedor.id,
      nombre: proveedor.nombre,
      tipo: proveedor.tipo,
      telefono: proveedor.telefono,
      rubro: proveedor.rubros?.nombre ?? null,
    },
    rubros,
    cotizaciones: (presupuestos ?? []).map((p) => ({
      id: p.id,
      numero: p.numero,
      fecha: p.fecha,
      rubro: p.rubros?.nombre ?? "—",
      tipo: p.tipo,
      estado: p.estado,
      moneda: p.moneda === "USD" ? "USD" : "ARS",
      monto: p.moneda === "USD" ? Number(p.monto_usd ?? 0) : Number(p.monto),
      modalidad: p.pago_modalidad === "Cuota" ? "Cuota" : "Avance",
    })),
    pagos: vigentes.map((g) => ({
      id: g.id,
      fecha: g.fecha,
      rubro: g.rubros?.nombre ?? "—",
      tipo: g.tipo_gasto,
      detalle: g.concepto,
      tipoFactura: g.tipo_factura,
      comprobanteDriveId: g.comprobante_drive_id,
      pago: quienPago(g),
      monto: Number(g.monto),
    })),
    totales: {
      cotizado: totalCotizado,
      pagado: totalPagado,
      falta: totalCotizado - totalPagado,
      avance: cotizadoConAvance > 0 ? (segunAvance / cotizadoConAvance) * 100 : null,
      segunAvance,
      adelantado: Math.max(0, pagadoEnCotizados - segunAvance),
    },
  };
}
