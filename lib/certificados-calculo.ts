/**
 * Las cuentas de un certificado de obra. Puro: no toca la base, así lo usan
 * igual la pantalla, las actions y el formulario de gastos, y se puede probar
 * suelto. Lo que va a la base está en `lib/certificados.ts`.
 *
 * Un certificado es de un contratista en una obra y de un período. Por cada
 * rubro que tiene cotizado se certifica un porcentaje; el monto del renglón es
 * lo cotizado por ese porcentaje, por el ajuste CAC si la cotización lo lleva
 * (`lib/forma-de-pago.ts`). Al total se le descuentan:
 *
 * - el **fondo de reparo**, un porcentaje que se retiene y se devuelve al
 *   terminar la obra;
 * - los **anticipos**, lo que se le había pagado sin certificado.
 *
 * Los dos descuentos se reparten entre los rubros en proporción a lo que cada
 * uno certifica: el pago se carga por rubro (un gasto lleva un rubro), y así
 * lo pagado de cada rubro cierra con lo certificado de cada rubro.
 */

export type RenglonCertificado = {
  rubroId: string;
  rubro: string;
  /** Lo cotizado del rubro al certificar. */
  cotizado: number;
  /** Lo certificado antes, en este rubro, en los certificados anteriores. */
  avanceAnterior: number;
  /** Lo que se certifica ahora. */
  avancePeriodo: number;
  /** El acumulado que dice Avances a la fecha de cierre. Null sin cargas. */
  avanceCargado: number | null;
  /** Por cuánto se multiplica lo cotizado por el CAC. 1 sin ajuste. */
  factorCac: number;
  /** El mes del índice que se usó. Null sin ajuste. */
  mesCac: string | null;
};

export type RenglonConMontos = RenglonCertificado & {
  /** Lo cotizado por el avance del período. */
  bruto: number;
  fondoReparo: number;
  anticipo: number;
  /** Lo que hay que pagarle por este rubro. */
  neto: number;
};

export type MontosDelCertificado = {
  renglones: RenglonConMontos[];
  bruto: number;
  fondoReparo: number;
  anticipo: number;
  neto: number;
};

const centavos = (n: number) => Math.round(n * 100) / 100;

export function montosDelCertificado(c: {
  renglones: RenglonCertificado[];
  fondoReparoPct: number;
  anticipoDescontado: number;
}): MontosDelCertificado {
  const conBruto = c.renglones.map((r) => ({
    ...r,
    bruto: centavos((r.cotizado * r.avancePeriodo * r.factorCac) / 100),
  }));
  const bruto = centavos(conBruto.reduce((s, r) => s + r.bruto, 0));
  const fondoReparo = centavos((bruto * c.fondoReparoPct) / 100);
  // El anticipo nunca deja el certificado en negativo.
  const anticipo = centavos(Math.min(c.anticipoDescontado, bruto - fondoReparo));

  // Se reparte por proporción y el último renglón con monto se lleva lo que
  // sobra del redondeo, para que la suma de los renglones dé el total exacto.
  const ultimo = conBruto.map((r) => r.bruto > 0).lastIndexOf(true);
  let fondoRepartido = 0;
  let anticipoRepartido = 0;
  const renglones = conBruto.map((r, i) => {
    let fondo = 0;
    let ant = 0;
    if (r.bruto > 0) {
      if (i === ultimo) {
        fondo = centavos(fondoReparo - fondoRepartido);
        ant = centavos(anticipo - anticipoRepartido);
      } else {
        fondo = centavos((fondoReparo * r.bruto) / bruto);
        ant = centavos((anticipo * r.bruto) / bruto);
        fondoRepartido += fondo;
        anticipoRepartido += ant;
      }
    }
    return { ...r, fondoReparo: fondo, anticipo: ant, neto: centavos(r.bruto - fondo - ant) };
  });

  return {
    renglones,
    bruto,
    fondoReparo,
    anticipo,
    neto: centavos(bruto - fondoReparo - anticipo),
  };
}

/**
 * Lo que se propone certificar en un rubro: lo que Avances dice que está hecho
 * y todavía no se certificó. Nunca negativo (si se certificó de más antes, el
 * período va en cero) y nunca más allá del 100 %.
 */
export function avancePropuesto(avanceCargado: number | null, avanceAnterior: number): number {
  if (avanceCargado === null) return 0;
  const falta = Math.min(100, avanceCargado) - avanceAnterior;
  return Math.max(0, Math.min(100 - avanceAnterior, centavos(falta)));
}

/**
 * En qué quedó el certificado según lo que se le pagó. "Pagado" no se guarda:
 * sale de los gastos que apuntan a él, como todo total de la app.
 */
export function estadoDePago(neto: number, pagado: number): "Sin pagar" | "Pagado en parte" | "Pagado" {
  if (neto <= 0.01 || pagado >= neto - 0.01) return "Pagado";
  if (pagado > 0.01) return "Pagado en parte";
  return "Sin pagar";
}
