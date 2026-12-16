import { ajusteDe, avanceCargadoAl, TIPOS_QUE_SE_CERTIFICAN } from "@/lib/certificados";
import { getIndicesCac } from "@/lib/computo";
import {
  controlDeAvance,
  cuotaDelDia,
  type AjusteCac,
  type ControlDeAvance,
  type CuotaCada,
  type CuotaDelDia,
  type TramoDeCuota,
} from "@/lib/forma-de-pago";
import { createClient } from "@/lib/supabase/server";

/**
 * Lo que un contratista cobra por cuota, leído de la base (las cuentas están
 * en `lib/forma-de-pago.ts`).
 *
 * Un contrato por cuota es un rubro con su cotización aprobada "por cuota".
 * Lo pagado son los gastos de mano de obra de ese contratista en ese rubro,
 * sin mirar si se cargaron antes de elegir la modalidad: en 3 De Febrero las
 * semanas ya estaban cargadas. Si hubiera dos cotizaciones por cuota en el
 * mismo rubro se suman, y la cuota y el CAC salen de la más nueva.
 */

export type ContratoPorCuota = {
  presupuestoId: string;
  rubroId: string;
  rubro: string;
  tipo: string;
  cotizado: number;
  cada: CuotaCada;
  ajuste: AjusteCac;
  tramos: TramoDeCuota[];
  /** La cuota de hoy; null si todavía no se cargó ningún tramo. */
  cuotaHoy: CuotaDelDia | null;
  pagos: { fecha: string; monto: number }[];
  pagado: number;
  control: ControlDeAvance;
};

const hoyEnBuenosAires = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

export async function getContratosPorCuota(
  obraId: string,
  proveedorId: string
): Promise<ContratoPorCuota[]> {
  const supabase = await createClient();
  const { data: cotizaciones } = await supabase
    .from("presupuestos")
    .select("id, rubro_id, tipo, fecha, monto, cuota_cada, cac_ajusta, cac_mes_base, cac_cada_meses, rubros(nombre)")
    .eq("obra_id", obraId)
    .eq("proveedor_id", proveedorId)
    .eq("estado", "Aprobado")
    .eq("pago_modalidad", "Cuota")
    .in("tipo", TIPOS_QUE_SE_CERTIFICAN)
    .order("fecha");

  if (!cotizaciones || cotizaciones.length === 0) return [];

  const rubros = [...new Set(cotizaciones.map((c) => c.rubro_id))];
  const hoy = hoyEnBuenosAires();

  const [{ data: tramos }, { data: gastos }, indices, avance] = await Promise.all([
    supabase
      .from("presupuesto_cuotas")
      .select("presupuesto_id, desde, monto, cac_mes_base")
      .in(
        "presupuesto_id",
        cotizaciones.map((c) => c.id)
      )
      .order("desde"),
    supabase
      .from("gastos")
      .select("fecha, monto, rubro_id")
      .eq("obra_id", obraId)
      .eq("proveedor_id", proveedorId)
      .in("rubro_id", rubros)
      .neq("estado", "Anulado")
      .in("tipo_gasto", TIPOS_QUE_SE_CERTIFICAN)
      .order("fecha"),
    getIndicesCac(),
    avanceCargadoAl(supabase, obraId, rubros, hoy),
  ]);

  return rubros
    .map((rubroId) => {
      const delRubro = cotizaciones.filter((c) => c.rubro_id === rubroId);
      // La que manda es la más nueva (vienen por fecha).
      const ultima = delRubro[delRubro.length - 1];
      const ajuste = ajusteDe(ultima);
      const susTramos: TramoDeCuota[] = (tramos ?? [])
        .filter((t) => t.presupuesto_id === ultima.id)
        .map((t) => ({
          desde: t.desde,
          monto: Number(t.monto),
          mesBase: t.cac_mes_base ? t.cac_mes_base.slice(0, 7) : null,
        }));
      const pagos = (gastos ?? [])
        .filter((g) => g.rubro_id === rubroId)
        .map((g) => ({ fecha: g.fecha, monto: Number(g.monto) }));
      const cotizado = Math.round(delRubro.reduce((s, c) => s + Number(c.monto), 0) * 100) / 100;

      return {
        presupuestoId: ultima.id,
        rubroId,
        rubro: ultima.rubros?.nombre ?? "—",
        tipo: ultima.tipo,
        cotizado,
        cada: ultima.cuota_cada as CuotaCada,
        ajuste,
        tramos: susTramos,
        cuotaHoy: cuotaDelDia(ajuste, susTramos, indices, hoy),
        pagos,
        pagado: Math.round(pagos.reduce((s, p) => s + p.monto, 0) * 100) / 100,
        control: controlDeAvance({
          cotizado,
          ajuste,
          indices,
          pagos,
          avancePct: avance.get(rubroId) ?? null,
          hoy,
        }),
      };
    })
    .sort((a, b) => a.rubro.localeCompare(b.rubro));
}
