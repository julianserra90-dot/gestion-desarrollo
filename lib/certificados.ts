import {
  avancePropuesto,
  estadoDePago,
  montosDelCertificado,
  type MontosDelCertificado,
  type RenglonCertificado,
} from "@/lib/certificados-calculo";
import { getIndicesCac } from "@/lib/computo";
import { factorDeRenglon, type AjusteCac } from "@/lib/forma-de-pago";
import { createClient } from "@/lib/supabase/server";

/**
 * Los certificados de obra, leídos de la base. Las cuentas están en
 * `lib/certificados-calculo.ts`; acá sólo se junta lo que necesitan.
 *
 * Todo en pesos, como lo cotizado en Presupuestos y los gastos.
 */

/** Los tipos de cotización y de gasto que son trabajo de un contratista. */
export const TIPOS_QUE_SE_CERTIFICAN = ["Mano de obra", "Mano de obra y materiales"];

export type PagoDeCertificado = {
  id: string;
  fecha: string;
  monto: number;
  rubroId: string | null;
  concepto: string | null;
};

export type Certificado = {
  id: string;
  obraId: string;
  proveedorId: string;
  proveedor: string;
  numero: number;
  desde: string;
  hasta: string;
  estado: "Borrador" | "Aprobado";
  fondoReparoPct: number;
  anticipoDescontado: number;
  observaciones: string | null;
  montos: MontosDelCertificado;
  pagos: PagoDeCertificado[];
  pagado: number;
  /** Lo pagado de cada rubro con este certificado. */
  pagadoPorRubro: Record<string, number>;
  saldo: number;
  estadoPago: ReturnType<typeof estadoDePago>;
};

export type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Todos los certificados de un contratista en una obra, del último al primero. */
export async function getCertificadosDeProveedor(
  obraId: string,
  proveedorId: string
): Promise<Certificado[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("certificados")
    .select("id")
    .eq("obra_id", obraId)
    .eq("proveedor_id", proveedorId)
    .order("numero", { ascending: false });

  const certificados = await Promise.all(
    (data ?? []).map((c) => leerCertificado(supabase, c.id))
  );
  return certificados.filter((c): c is Certificado => c !== null);
}

export async function getCertificado(certificadoId: string): Promise<Certificado | null> {
  const supabase = await createClient();
  return leerCertificado(supabase, certificadoId);
}

async function leerCertificado(supabase: Supabase, id: string): Promise<Certificado | null> {
  const [{ data: c }, { data: renglones }, { data: pagos }] = await Promise.all([
    supabase
      .from("certificados")
      .select(
        "id, obra_id, proveedor_id, numero, desde, hasta, estado, fondo_reparo_pct, anticipo_descontado, observaciones, proveedores(nombre)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("certificado_rubros")
      .select("rubro_id, cotizado, avance_anterior, avance_periodo, avance_cargado, cac_factor, cac_mes, rubros(nombre)")
      .eq("certificado_id", id),
    supabase
      .from("gastos")
      .select("id, fecha, monto, rubro_id, concepto")
      .eq("certificado_id", id)
      .neq("estado", "Anulado")
      .order("fecha"),
  ]);

  if (!c) return null;

  const montos = montosDelCertificado({
    renglones: (renglones ?? [])
      .map(
        (r): RenglonCertificado => ({
          rubroId: r.rubro_id,
          rubro: r.rubros?.nombre ?? "—",
          cotizado: Number(r.cotizado),
          avanceAnterior: Number(r.avance_anterior),
          avancePeriodo: Number(r.avance_periodo),
          avanceCargado: r.avance_cargado === null ? null : Number(r.avance_cargado),
          factorCac: Number(r.cac_factor),
          mesCac: r.cac_mes ? r.cac_mes.slice(0, 7) : null,
        })
      )
      .sort((a, b) => a.rubro.localeCompare(b.rubro)),
    fondoReparoPct: Number(c.fondo_reparo_pct),
    anticipoDescontado: Number(c.anticipo_descontado),
  });

  const lista = (pagos ?? []).map((p) => ({
    id: p.id,
    fecha: p.fecha,
    monto: Number(p.monto),
    rubroId: p.rubro_id,
    concepto: p.concepto,
  }));
  const pagado = Math.round(lista.reduce((s, p) => s + p.monto, 0) * 100) / 100;
  const pagadoPorRubro: Record<string, number> = {};
  for (const p of lista) {
    if (p.rubroId) pagadoPorRubro[p.rubroId] = (pagadoPorRubro[p.rubroId] ?? 0) + p.monto;
  }

  return {
    id: c.id,
    obraId: c.obra_id,
    proveedorId: c.proveedor_id,
    proveedor: c.proveedores?.nombre ?? "—",
    numero: c.numero,
    desde: c.desde,
    hasta: c.hasta,
    estado: c.estado === "Aprobado" ? "Aprobado" : "Borrador",
    fondoReparoPct: Number(c.fondo_reparo_pct),
    anticipoDescontado: Number(c.anticipo_descontado),
    observaciones: c.observaciones,
    montos,
    pagos: lista,
    pagado,
    pagadoPorRubro,
    saldo: Math.max(0, Math.round((montos.neto - pagado) * 100) / 100),
    estadoPago: estadoDePago(montos.neto, pagado),
  };
}

/**
 * Los renglones de un certificado nuevo (o de uno en borrador al cambiarle la
 * fecha de cierre): un rubro por cada uno que el contratista tiene cotizado,
 * con lo certificado antes, lo que dice Avances a la fecha `hasta` y lo que se
 * propone certificar ahora, que es la diferencia.
 *
 * `excluir` es el certificado que se está armando, para no contarse a sí mismo
 * entre los anteriores.
 */
export async function renglonesPropuestos(
  obraId: string,
  proveedorId: string,
  hasta: string,
  excluir?: string
): Promise<RenglonCertificado[]> {
  const supabase = await createClient();

  // Sólo lo que se paga por avance: lo que va por cuota no se certifica.
  const [{ data: cotizaciones }, { data: anteriores }, indices] = await Promise.all([
    supabase
      .from("presupuestos")
      .select("rubro_id, monto, cac_ajusta, cac_mes_base, cac_cada_meses, rubros(nombre)")
      .eq("obra_id", obraId)
      .eq("proveedor_id", proveedorId)
      .eq("estado", "Aprobado")
      .eq("pago_modalidad", "Avance")
      .in("tipo", TIPOS_QUE_SE_CERTIFICAN),
    supabase
      .from("certificado_rubros")
      .select("rubro_id, avance_periodo, certificados!inner(obra_id, proveedor_id, id)")
      .eq("certificados.obra_id", obraId)
      .eq("certificados.proveedor_id", proveedorId),
    getIndicesCac(),
  ]);

  const porRubro = new Map<
    string,
    { rubro: string; cotizado: number; cotizaciones: { monto: number; ajuste: AjusteCac }[] }
  >();
  for (const c of cotizaciones ?? []) {
    const r = porRubro.get(c.rubro_id) ?? { rubro: c.rubros?.nombre ?? "—", cotizado: 0, cotizaciones: [] };
    r.cotizado += Number(c.monto);
    r.cotizaciones.push({ monto: Number(c.monto), ajuste: ajusteDe(c) });
    porRubro.set(c.rubro_id, r);
  }
  if (porRubro.size === 0) return [];

  const certificadoAntes = new Map<string, number>();
  for (const a of anteriores ?? []) {
    if (a.certificados?.id === excluir) continue;
    certificadoAntes.set(a.rubro_id, (certificadoAntes.get(a.rubro_id) ?? 0) + Number(a.avance_periodo));
  }

  const cargado = await avanceCargadoAl(supabase, obraId, [...porRubro.keys()], hasta);

  return [...porRubro.entries()]
    .map(([rubroId, r]) => {
      const avanceAnterior = Math.min(100, certificadoAntes.get(rubroId) ?? 0);
      const avanceCargado = cargado.get(rubroId) ?? null;
      const cac = factorDeRenglon(r.cotizaciones, indices, hasta);
      return {
        rubroId,
        rubro: r.rubro,
        cotizado: Math.round(r.cotizado * 100) / 100,
        avanceAnterior,
        avanceCargado,
        avancePeriodo: avancePropuesto(avanceCargado, avanceAnterior),
        factorCac: cac.factor,
        mesCac: cac.mes,
      };
    })
    .sort((a, b) => a.rubro.localeCompare(b.rubro));
}

/**
 * El acumulado de Avances de cada rubro a una fecha: la suma de las cargas
 * que cierran hasta ese día. Un rubro sin cargas no aparece (no es lo mismo
 * que 0 %: nadie dijo nada todavía).
 */
export async function avanceCargadoAl(
  supabase: Supabase,
  obraId: string,
  rubros: string[],
  hasta: string
): Promise<Map<string, number>> {
  const { data } = await supabase
    .from("avances")
    .select("rubro_id, porcentaje")
    .eq("obra_id", obraId)
    .in("rubro_id", rubros)
    .lte("fecha_hasta", hasta);

  const acumulado = new Map<string, number>();
  for (const a of data ?? []) {
    acumulado.set(a.rubro_id, (acumulado.get(a.rubro_id) ?? 0) + Number(a.porcentaje));
  }
  for (const [k, v] of acumulado) acumulado.set(k, Math.min(100, Math.round(v * 100) / 100));
  return acumulado;
}

/**
 * Lo que se le pagó al contratista sin certificado —un anticipo— y todavía no
 * se descontó en ningún certificado. `excluir` es el que se está armando.
 */
export async function anticipoDisponible(
  obraId: string,
  proveedorId: string,
  excluir?: string
): Promise<number> {
  const supabase = await createClient();
  const [{ data: sueltos }, { data: descontados }, porCuota] = await Promise.all([
    supabase
      .from("gastos")
      .select("monto, rubro_id")
      .eq("obra_id", obraId)
      .eq("proveedor_id", proveedorId)
      .is("certificado_id", null)
      .neq("estado", "Anulado")
      .in("tipo_gasto", TIPOS_QUE_SE_CERTIFICAN),
    supabase
      .from("certificados")
      .select("id, anticipo_descontado")
      .eq("obra_id", obraId)
      .eq("proveedor_id", proveedorId),
    rubrosPorCuota(supabase, obraId, proveedorId),
  ]);

  // Lo que se le paga por cuota no es un anticipo: es la cuota.
  const pagado = (sueltos ?? [])
    .filter((g) => !g.rubro_id || !porCuota.has(g.rubro_id))
    .reduce((s, g) => s + Number(g.monto), 0);
  const yaDescontado = (descontados ?? [])
    .filter((c) => c.id !== excluir)
    .reduce((s, c) => s + Number(c.anticipo_descontado), 0);
  return Math.max(0, Math.round((pagado - yaDescontado) * 100) / 100);
}

/** Los rubros en que el contratista tiene aprobada una cotización por cuota. */
export async function rubrosPorCuota(
  supabase: Supabase,
  obraId: string,
  proveedorId: string
): Promise<Set<string>> {
  const { data } = await supabase
    .from("presupuestos")
    .select("rubro_id")
    .eq("obra_id", obraId)
    .eq("proveedor_id", proveedorId)
    .eq("estado", "Aprobado")
    .eq("pago_modalidad", "Cuota")
    .in("tipo", TIPOS_QUE_SE_CERTIFICAN);
  return new Set((data ?? []).map((p) => p.rubro_id));
}

/** El ajuste CAC de una cotización, como lo guarda la base. */
export function ajusteDe(p: {
  cac_ajusta: boolean;
  cac_mes_base: string | null;
  cac_cada_meses: number | null;
}): AjusteCac {
  return {
    ajusta: p.cac_ajusta,
    mesBase: p.cac_mes_base ? p.cac_mes_base.slice(0, 7) : null,
    cadaMeses: p.cac_cada_meses,
  };
}

/** El fondo de reparo retenido en los certificados aprobados. */
export function fondoRetenido(certificados: Certificado[]): number {
  return certificados
    .filter((c) => c.estado === "Aprobado")
    .reduce((s, c) => s + c.montos.fondoReparo, 0);
}
