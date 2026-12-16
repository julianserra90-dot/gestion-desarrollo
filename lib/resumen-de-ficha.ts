// SÓLO SERVIDOR.
import { getCostoDelM2DeVenta } from "@/lib/beneficio-de-la-obra";
import { getIndicesCac } from "@/lib/computo";
import { getInversor, getPlanDePago } from "@/lib/inversores";
import type { getObraPorSlug } from "@/lib/obras";
import { cuentaCorriente, type CuentaCorriente } from "@/lib/plan-de-pago";
import { createClient } from "@/lib/supabase/server";
import { getUnidadesDeLaObra } from "@/lib/unidades-de-la-obra";
import { pisoCorto, precioDeUnidad } from "@/lib/unidades-funcionales";

type Obra = NonNullable<Awaited<ReturnType<typeof getObraPorSlug>>>;

/**
 * El resumen de cuenta de un inversor o comprador, para mandarle (pedido del
 * usuario, 15/12/2026). Es lo que se guarda en el registro tal cual: todo
 * serializable, sin nada que haya que volver a calcular al reabrirlo.
 */
export type DatosDelResumen = {
  fecha: string;
  obra: string;
  persona: { nombre: string; tipo: string; observaciones: string | null };
  /** Con la imagen que se subió de cada una, en Drive (pedido del usuario, 15/12/2026: "que se identifique con esa imagen y no con el 3D"). */
  unidades: { rotulo: string; tipo: string; venta: number | null; precio: number | null; imagenDriveId?: string | null }[];
  /** Con plan de pago, la cuenta corriente cuota por cuota. */
  cuenta: CuentaCorriente | null;
  /** Sin plan: lo firmado contra lo puesto. */
  totales: {
    comprometidoArs: number;
    comprometidoUsd: number;
    cobradoArs: number;
    cobradoUsd: number;
    restaArs: number;
    restaUsd: number;
  };
  cobros: { fecha: string; detalle: string; moneda: string; monto: number }[];
};

export async function getResumenDeFicha(obra: Obra, inversorId: string) {
  const inversor = await getInversor(obra.id, inversorId);
  if (!inversor) return null;

  const supabase = await createClient();
  const [plan, indices, unidades, costoM2Venta, { data: aportes }] = await Promise.all([
    getPlanDePago(inversor.id),
    getIndicesCac(),
    getUnidadesDeLaObra(obra),
    getCostoDelM2DeVenta(obra),
    supabase
      .from("ingresos")
      .select("fecha, concepto, moneda, monto, monto_usd")
      .eq("obra_id", obra.id)
      .eq("inversor_id", inversorId)
      .order("fecha", { ascending: true }),
  ]);

  const valorM2 = obra.valor_venta_m2_usd === null ? null : Number(obra.valor_venta_m2_usd);
  const suyas = [...unidades.enElPlano, ...unidades.fueraDelPlano].filter((f) => f.datos.compradorId === inversorId);

  const datos: DatosDelResumen = {
    fecha: new Date().toISOString(),
    obra: obra.nombre,
    persona: { nombre: inversor.nombreCompleto, tipo: inversor.tipo, observaciones: inversor.observaciones },
    unidades: suyas.map((f) => ({
      rotulo:
        f.delPlano?.rotulo ??
        [pisoCorto(unidades.pisos.find((p) => p.numero === f.datos.piso) ?? null), f.datos.nombre].filter(Boolean).join(" "),
      tipo: f.datos.tipo,
      venta: f.delPlano?.medida.venta ?? null,
      precio: precioDeUnidad(f.datos, f.delPlano?.medida ?? null, valorM2, costoM2Venta),
      imagenDriveId: f.datos.imagenDriveId ?? null,
    })),
    cuenta: plan.tramos.length
      ? cuentaCorriente(plan.tramos, indices, { ars: inversor.aportadoArs, usd: inversor.aportadoUsd })
      : null,
    totales: {
      comprometidoArs: inversor.comprometidoArs,
      comprometidoUsd: inversor.comprometidoUsd,
      cobradoArs: inversor.aportadoArs,
      cobradoUsd: inversor.aportadoUsd,
      restaArs: inversor.restaArs,
      restaUsd: inversor.restaUsd,
    },
    cobros: (aportes ?? []).map((a) => ({
      fecha: a.fecha,
      detalle: a.concepto,
      moneda: a.moneda === "USD" ? "USD" : "ARS",
      monto: a.moneda === "USD" ? Number(a.monto_usd ?? 0) : Number(a.monto),
    })),
  };

  return { inversor, datos };
}

/** El día de un momento guardado (UTC), en Buenos Aires: "2026-12-15". */
export function diaEnBuenosAires(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}
