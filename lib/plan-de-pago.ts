/**
 * El plan de pago de una ficha de inversor o comprador (pedido del usuario,
 * 14/12/2026): tramos de cuotas iguales, en pesos o dólares, los de pesos con
 * o sin ajuste CAC. Sin nada de base de datos: lo usan el formulario y la
 * ficha.
 *
 * Los meses viajan como "2026-07", igual que en Flujo y en el CAC.
 */
import { indiceDelMes, type IndiceCac } from "@/lib/cac";

export type Moneda = "ARS" | "USD";
export type Ajuste = "ninguno" | "CAC";

export type Tramo = {
  concepto: string;
  moneda: Moneda;
  /** Lo de una cuota, a valores de la firma. */
  monto: number;
  cuotas: number;
  /** El mes de la primera. */
  desde: string;
  cadaMeses: number;
  ajuste: Ajuste;
  /** El mes del índice al que está el monto. Sólo con CAC. */
  mesBase: string | null;
};

export const CADENCIAS = [
  { valor: 1, nombre: "Mensual" },
  { valor: 2, nombre: "Bimestral" },
  { valor: 3, nombre: "Trimestral" },
  { valor: 6, nombre: "Semestral" },
  { valor: 12, nombre: "Anual" },
];

/** El mes de hoy, "2026-12". */
export function mesActual(hoy = new Date()) {
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
}

/** "2026-11" + 3 → "2027-02". */
export function sumarMeses(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** "2027-02" → "feb. 2027". */
export function nombreDelMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString("es-AR", { month: "short", year: "numeric" });
}

export function tramoNuevo(): Tramo {
  return {
    concepto: "",
    moneda: "USD",
    monto: 0,
    cuotas: 1,
    desde: mesActual(),
    cadaMeses: 1,
    ajuste: "ninguno",
    mesBase: null,
  };
}

/** Devuelve qué le falta al tramo, o null si está bien. */
export function errorDelTramo(t: Tramo): string | null {
  if (!(t.monto > 0)) return "Poné el monto de la cuota.";
  if (!Number.isInteger(t.cuotas) || t.cuotas < 1 || t.cuotas > 600) return "Las cuotas van de 1 a 600.";
  if (!/^\d{4}-\d{2}$/.test(t.desde)) return "Elegí el mes de la primera cuota.";
  if (!CADENCIAS.some((c) => c.valor === t.cadaMeses)) return "Elegí cada cuánto se paga.";
  if (t.ajuste === "CAC") {
    if (t.moneda !== "ARS") return "El ajuste CAC es para pagos en pesos.";
    if (!t.mesBase || !/^\d{4}-\d{2}$/.test(t.mesBase)) return "Elegí el mes base del CAC.";
  }
  return null;
}

export type Cuota = {
  /** De qué tramo es, por su lugar en la lista. */
  tramo: number;
  concepto: string;
  numero: number;
  de: number;
  mes: string;
  moneda: Moneda;
  /** A valores de la firma. */
  monto: number;
  ajuste: Ajuste;
  mesBase: string | null;
};

/** Todas las cuotas del plan, por mes. */
export function cronograma(tramos: Tramo[]): Cuota[] {
  return tramos
    .flatMap((t, i) =>
      Array.from({ length: t.cuotas }, (_, n) => ({
        tramo: i,
        concepto: t.concepto,
        numero: n + 1,
        de: t.cuotas,
        mes: sumarMeses(t.desde, n * t.cadaMeses),
        moneda: t.moneda,
        monto: t.monto,
        ajuste: t.ajuste,
        mesBase: t.mesBase,
      }))
    )
    .sort((a, b) => a.mes.localeCompare(b.mes) || a.tramo - b.tramo);
}

/** Lo pactado en cada moneda, a valores de la firma. */
export function totalesDelPlan(tramos: Tramo[]) {
  const total = (moneda: Moneda) =>
    Math.round(tramos.filter((t) => t.moneda === moneda).reduce((s, t) => s + t.monto * t.cuotas, 0) * 100) / 100;
  return { ars: total("ARS"), usd: total("USD") };
}

/**
 * Lo que vale una cuota con su ajuste: el monto por el CAC de su mes (o el
 * último que salió, si todavía no se publicó) sobre el del mes base. Sin
 * índice para alguno de los dos, queda a valores de la firma y `ajustada`
 * dice que no se pudo.
 */
export function cuotaAjustada(c: Cuota, indices: IndiceCac[]) {
  if (c.ajuste !== "CAC" || !c.mesBase) return { monto: c.monto, factor: null as number | null, ajustada: true };
  const base = indiceDelMes(indices, c.mesBase);
  const actual = indiceDelMes(indices, c.mes);
  if (!base || !actual) return { monto: c.monto, factor: null, ajustada: false };
  const factor = actual / base;
  return { monto: Math.round(c.monto * factor * 100) / 100, factor, ajustada: true };
}

export type EstadoDeCuota = "Pagada" | "Parcial" | "Vencida" | "A vencer";

export type CuotaDeLaCuenta = Cuota & {
  /** A valores de la firma. */
  firma: number;
  /** Con su ajuste, si lo tiene (si no, igual a la firma). */
  monto: number;
  ajustada: boolean;
  pagado: number;
  pendiente: number;
  estado: EstadoDeCuota;
};

export type CuentaPorMoneda = {
  moneda: Moneda;
  /** Todo el plan, con el CAC donde va. */
  total: number;
  /** Lo que venció hasta este mes, inclusive. */
  vencido: number;
  /** Lo que puso en esta moneda. */
  cobrado: number;
  /** Lo vencido que no cubre lo que puso: el atraso. */
  saldoVencido: number;
  /** Lo que falta del plan entero. */
  saldo: number;
  ajustable: boolean;
};

export type CuentaCorriente = {
  cuotas: CuotaDeLaCuenta[];
  porMoneda: CuentaPorMoneda[];
  pagadas: number;
  /** La primera que falta pagar y todavía no venció. */
  proxima: CuotaDeLaCuenta | null;
  estado: "Al día" | "Atrasado" | "Saldado";
};

/**
 * La cuenta corriente de una ficha (pedido del usuario, 15/12/2026): cada
 * cuota con lo que se le pagó. Lo puesto en cada moneda se imputa a sus
 * cuotas **en orden, la más vieja primero**, sin anotar a mano qué pago fue
 * de qué cuota: así se sabe cuáles están pagas, cuál quedó a medias y cuánto
 * está atrasado. Pesos y dólares no se mezclan: lo puesto en pesos sólo paga
 * cuotas en pesos.
 */
export function cuentaCorriente(
  tramos: Tramo[],
  indices: IndiceCac[],
  aportado: { ars: number; usd: number },
  hoy = mesActual()
): CuentaCorriente {
  const queda = { ARS: aportado.ars, USD: aportado.usd };
  const cuotas: CuotaDeLaCuenta[] = cronograma(tramos).map((c) => {
    const ajuste = cuotaAjustada(c, indices);
    const pagado = Math.min(Math.max(queda[c.moneda], 0), ajuste.monto);
    queda[c.moneda] -= pagado;
    const pendiente = Math.round((ajuste.monto - pagado) * 100) / 100;
    const estado: EstadoDeCuota =
      pendiente <= 0.005 ? "Pagada" : pagado > 0 ? "Parcial" : c.mes <= hoy ? "Vencida" : "A vencer";
    return { ...c, firma: c.monto, monto: ajuste.monto, ajustada: ajuste.ajustada, pagado, pendiente, estado };
  });

  const porMoneda = (["USD", "ARS"] as const).flatMap((moneda) => {
    const deEsta = cuotas.filter((c) => c.moneda === moneda);
    if (deEsta.length === 0) return [];
    const suma = (l: CuotaDeLaCuenta[], f: (c: CuotaDeLaCuenta) => number) => l.reduce((t, c) => t + f(c), 0);
    const vencidas = deEsta.filter((c) => c.mes <= hoy);
    return [
      {
        moneda,
        total: suma(deEsta, (c) => c.monto),
        vencido: suma(vencidas, (c) => c.monto),
        cobrado: moneda === "USD" ? aportado.usd : aportado.ars,
        saldoVencido: suma(vencidas, (c) => c.pendiente),
        saldo: suma(deEsta, (c) => c.pendiente),
        ajustable: deEsta.some((c) => c.ajuste === "CAC"),
      },
    ];
  });

  const pagadas = cuotas.filter((c) => c.estado === "Pagada").length;
  return {
    cuotas,
    porMoneda,
    pagadas,
    proxima: cuotas.find((c) => c.pendiente > 0.005 && c.mes > hoy) ?? null,
    estado:
      cuotas.length > 0 && pagadas === cuotas.length
        ? "Saldado"
        : porMoneda.some((m) => m.saldoVencido > 0.005)
          ? "Atrasado"
          : "Al día",
  };
}
