/**
 * El balance entre las socias: lo que puso cada una, en la moneda en que lo
 * puso y sin valuar —los pesos son pesos y los dólares son dólares, como en
 * toda la app—, y cuánto se aparta de lo que le toca por su porcentaje.
 *
 * Lo usan el Balance y el resumen en PDF: es la misma cuenta, y tenerla en un
 * solo lugar evita que las dos pantallas digan números distintos.
 *
 * Cuenta lo que pagó de su bolsillo (el gasto menos lo que salió de la
 * cuenta), su parte de los gastos compartidos, lo que metió en la cuenta y los
 * ajustes con la otra socia. Lo pagado con la cuenta no es de nadie: esa plata
 * ya contó como aporte el día que entró. La diferencia es contra lo que le
 * toca por su porcentaje del total que pusieron las socias, moneda por moneda,
 * y suma cero entre todas.
 */

export type FichaSocia = {
  empresaId: string;
  empresa: string;
  porcentaje: number;
};

export type GastoParaBalance = {
  monto: number | string;
  moneda: string | null;
  monto_usd: number | string | null;
  monto_caja: number | string | null;
  empresa_pagadora_id: string | null;
  empresa_receptora_id: string | null;
  compartido: boolean | null;
  estado: string | null;
  tipo_gasto: string | null;
};

export type AporteSocia = {
  empresa_id: string | null;
  moneda: string | null;
  monto: number | string;
  monto_usd: number | string | null;
};

export type SociaConBalance = FichaSocia & {
  ars: number;
  usd: number;
  diferenciaArs: number;
  diferenciaUsd: number;
};

export function calcularBalanceSocias(
  fichas: FichaSocia[],
  gastos: GastoParaBalance[],
  aportes: AporteSocia[]
) {
  const puesto = new Map<string, { ars: number; usd: number }>();
  const sumarPuesto = (id: string | null, ars: number, usd: number) => {
    if (!id) return;
    const actual = puesto.get(id) ?? { ars: 0, usd: 0 };
    puesto.set(id, { ars: actual.ars + ars, usd: actual.usd + usd });
  };

  // Un gasto compartido se divide en partes iguales, como en la vista de la
  // base. Nunca da cero: hay al menos una socia si hay filas.
  const cantidadSocias = fichas.length || 1;

  for (const g of gastos) {
    if (g.estado === "Anulado") continue;

    // Cargado en dólares y pagado sin la cuenta, salió en dólares. Con parte
    // de la cuenta, la diferencia la puso la socia en pesos.
    const enUsd = g.moneda === "USD" && Number(g.monto_caja ?? 0) === 0;
    const bolsilloArs = enUsd ? 0 : Number(g.monto) - Number(g.monto_caja ?? 0);
    const bolsilloUsd = enUsd ? Number(g.monto_usd ?? 0) : 0;

    if (g.tipo_gasto === "Ajuste de saldo") {
      // Va de una socia a otra: suma a la que transfirió, resta a la que recibió.
      sumarPuesto(g.empresa_pagadora_id, bolsilloArs, bolsilloUsd);
      sumarPuesto(g.empresa_receptora_id, -bolsilloArs, -bolsilloUsd);
    } else if (g.compartido) {
      for (const f of fichas) {
        sumarPuesto(f.empresaId, bolsilloArs / cantidadSocias, bolsilloUsd / cantidadSocias);
      }
    } else {
      sumarPuesto(g.empresa_pagadora_id, bolsilloArs, bolsilloUsd);
    }
  }

  for (const i of aportes) {
    const esUsd = i.moneda === "USD";
    sumarPuesto(i.empresa_id, esUsd ? 0 : Number(i.monto), esUsd ? Number(i.monto_usd ?? 0) : 0);
  }

  const totalArs = fichas.reduce((acc, f) => acc + (puesto.get(f.empresaId)?.ars ?? 0), 0);
  const totalUsd = fichas.reduce((acc, f) => acc + (puesto.get(f.empresaId)?.usd ?? 0), 0);

  const socias: SociaConBalance[] = fichas.map((f) => {
    const suyo = puesto.get(f.empresaId) ?? { ars: 0, usd: 0 };
    return {
      ...f,
      ars: suyo.ars,
      usd: suyo.usd,
      diferenciaArs: suyo.ars - (totalArs * f.porcentaje) / 100,
      diferenciaUsd: suyo.usd - (totalUsd * f.porcentaje) / 100,
    };
  });

  return {
    socias,
    totalArs,
    totalUsd,
    /** Si alguna puso dólares: si no, la columna de dólares sobra. */
    hayDolares: Math.abs(totalUsd) >= 0.005,
  };
}

/** Las fichas de `obra_balance`, ordenadas por nombre y sin filas huérfanas. */
export function fichasDeBalance(
  filas: { empresa_id: string | null; empresa: string | null; porcentaje: number | string | null }[]
): FichaSocia[] {
  return filas
    .filter((b): b is typeof b & { empresa_id: string } => Boolean(b.empresa_id))
    .sort((a, b) => (a.empresa ?? "").localeCompare(b.empresa ?? ""))
    .map((b) => ({
      empresaId: b.empresa_id,
      empresa: b.empresa ?? "—",
      porcentaje: Number(b.porcentaje ?? 0),
    }));
}
