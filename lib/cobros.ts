// SÓLO SERVIDOR.
import { getIndicesCac } from "@/lib/computo";
import { getInversores, getPlanesDeLaObra } from "@/lib/inversores";
import { cuentaCorriente, mesActual, type CuotaDeLaCuenta } from "@/lib/plan-de-pago";

/**
 * Ingresos y la cuenta corriente de los compradores e inversores, unidos
 * (pedido del usuario, 15/12/2026: "¿los ingresos no se deberían vincular
 * con los de los inversores y compradores?"). Un cobro es un ingreso con su
 * ficha: suma en su cuenta corriente y paga sus cuotas en orden. Acá, lo que
 * falta cobrar de cada plan y la cuota con que se precarga el cobro.
 */

export type CuotaACobrar = {
  inversorId: string;
  nombre: string;
  tipo: string;
  cuota: CuotaDeLaCuenta;
};

/** El detalle con que entra el cobro de una cuota: "Anticipo · 3 de 36". */
export function detalleDeLaCuota(c: CuotaDeLaCuenta) {
  return `${c.concepto || "Cuota"}${c.de > 1 ? ` · ${c.numero} de ${c.de}` : ""}`;
}

/**
 * De cada ficha con plan: las cuotas vencidas que no se pagaron enteras y la
 * próxima por vencer. Las atrasadas primero, de la más vieja.
 */
export async function getCuotasACobrar(obraId: string): Promise<CuotaACobrar[]> {
  const [inversores, planes, indices] = await Promise.all([
    getInversores(obraId),
    getPlanesDeLaObra(obraId),
    getIndicesCac(),
  ]);
  const hoy = mesActual();
  return inversores
    .flatMap((inv) => {
      const tramos = planes.get(inv.id);
      if (!tramos?.length) return [];
      const cuenta = cuentaCorriente(tramos, indices, { ars: inv.aportadoArs, usd: inv.aportadoUsd }, hoy);
      const cuotas = [
        ...cuenta.cuotas.filter((c) => c.pendiente > 0.005 && c.mes <= hoy),
        ...(cuenta.proxima ? [cuenta.proxima] : []),
      ];
      return cuotas.map((cuota) => ({ inversorId: inv.id, nombre: inv.nombreCompleto, tipo: inv.tipo, cuota }));
    })
    .sort((a, b) => a.cuota.mes.localeCompare(b.cuota.mes) || a.nombre.localeCompare(b.nombre));
}

/** Con qué se precarga el cobro de una ficha: la cuota más vieja que falta pagar. */
export async function getCobroDe(obraId: string, inversorId: string) {
  const [inversores, planes, indices] = await Promise.all([
    getInversores(obraId),
    getPlanesDeLaObra(obraId),
    getIndicesCac(),
  ]);
  const inv = inversores.find((i) => i.id === inversorId);
  if (!inv) return null;
  const tramos = planes.get(inv.id) ?? [];
  const cuota = tramos.length
    ? cuentaCorriente(tramos, indices, { ars: inv.aportadoArs, usd: inv.aportadoUsd }).cuotas.find(
        (c) => c.pendiente > 0.005
      )
    : undefined;
  return {
    inversorId: inv.id,
    origen: inv.tipo,
    moneda: cuota?.moneda ?? null,
    monto: cuota ? cuota.pendiente : null,
    detalle: cuota ? detalleDeLaCuota(cuota) : null,
  };
}
