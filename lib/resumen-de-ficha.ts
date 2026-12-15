// SÓLO SERVIDOR.
import { getIndicesCac } from "@/lib/computo";
import { getInversor, getPlanDePago } from "@/lib/inversores";
import type { getObraPorSlug } from "@/lib/obras";
import { cuentaCorriente, type CuentaCorriente } from "@/lib/plan-de-pago";
import { createClient } from "@/lib/supabase/server";
import { getEdificioDeVenta, getUnidadesDeLaObra, type EdificioDeVenta } from "@/lib/unidades-de-la-obra";
import { pisoCorto, precioCalculado } from "@/lib/unidades-funcionales";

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
  unidades: { rotulo: string; tipo: string; venta: number | null; precio: number | null }[];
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

/** Lo que hace falta para dibujar el 3D con sus unidades resaltadas. No se guarda: se guarda la imagen. */
export type Escena3D = {
  edificio: EdificioDeVenta;
  unidades: { clave: string; piso: number | null; plantaId: string; superficies: string[]; tipo: string; suya: boolean }[];
};

export async function getResumenDeFicha(obra: Obra, inversorId: string) {
  const inversor = await getInversor(obra.id, inversorId);
  if (!inversor) return null;

  const supabase = await createClient();
  const [plan, indices, unidades, { data: aportes }] = await Promise.all([
    getPlanDePago(inversor.id),
    getIndicesCac(),
    getUnidadesDeLaObra(obra),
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
      precio: f.datos.precioUsd ?? precioCalculado(f.delPlano?.medida ?? null, valorM2),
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

  // El 3D sólo si alguna de sus unidades está dibujada en el plano.
  let escena: Escena3D | null = null;
  if (suyas.some((f) => f.delPlano && f.delPlano.piso !== null)) {
    const edificio = await getEdificioDeVenta(obra, unidades.plantas, unidades.pisos);
    escena = {
      // Los muros no se dibujan en el 3D de ventas: no viajan.
      edificio: { ...edificio, muros: {} },
      unidades: unidades.enElPlano.flatMap((f) =>
        f.delPlano
          ? [
              {
                clave: f.clave,
                piso: f.delPlano.piso,
                plantaId: f.delPlano.plantaId,
                superficies: f.delPlano.superficies,
                tipo: f.datos.tipo,
                suya: f.datos.compradorId === inversorId,
              },
            ]
          : []
      ),
    };
  }

  return { inversor, datos, escena };
}

/** El día de un momento guardado (UTC), en Buenos Aires: "2026-12-15". */
export function diaEnBuenosAires(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}
