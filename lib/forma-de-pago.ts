/**
 * La forma de pago de una cotización de mano de obra (pedido del usuario,
 * 16/12/2026), sin nada de base de datos: lo usan la ficha del contratista,
 * el certificado y el alta de gasto.
 *
 * Dos modalidades:
 *
 * - **Avance**: se certifica el avance físico y se paga lo certificado
 *   (`lib/certificados-calculo.ts`).
 * - **Cuota**: un monto fijo cada semana, quincena o mes, sin certificado. La
 *   cuota va en tramos (se renegocia "desde tal día"). El avance queda como
 *   control: cuánto del contrato se pagó contra cuánto está hecho.
 *
 * Las dos se ajustan por CAC si la cotización lo dice, **siempre contra el mes
 * base**: factor = índice del mes que toca / índice del mes base. El mes que
 * toca es el del pago (o del certificado) o, si el factor se actualiza cada N
 * meses, el último "aniversario" del mes base antes de esa fecha. Si ese
 * índice todavía no salió, el último publicado (`indiceDelMes`).
 *
 * Los meses viajan como "2026-07"; las fechas, como "2026-07-15".
 */
import { indiceDelMes, type IndiceCac } from "@/lib/cac";
import { nombreDelMes, sumarMeses } from "@/lib/plan-de-pago";

export type Modalidad = "Avance" | "Cuota";
export type CuotaCada = "Semanal" | "Quincenal" | "Mensual";

export const MODALIDADES: Modalidad[] = ["Avance", "Cuota"];
export const CUOTA_CADA: CuotaCada[] = ["Semanal", "Quincenal", "Mensual"];

/** Cada cuántos meses se actualiza el factor; null = en cada pago. */
export const ACTUALIZACIONES: { valor: number | null; nombre: string }[] = [
  { valor: null, nombre: "En cada pago" },
  { valor: 1, nombre: "Mensual" },
  { valor: 2, nombre: "Bimestral" },
  { valor: 3, nombre: "Trimestral" },
  { valor: 6, nombre: "Semestral" },
];

export type AjusteCac = {
  ajusta: boolean;
  /** "2026-07". Obligatorio si ajusta. */
  mesBase: string | null;
  cadaMeses: number | null;
};

export type TramoDeCuota = {
  /** Desde qué día rige, "2026-07-15". */
  desde: string;
  /** A valores de su mes base. */
  monto: number;
  /** El mes al que está el monto; null = el de la cotización. */
  mesBase: string | null;
};

export type Factor = {
  factor: number;
  /** El mes del índice que se usó; null sin ajuste. */
  mes: string | null;
  /** False si ajusta pero falta algún índice: queda en 1 y hay que avisar. */
  ajustado: boolean;
};

const SIN_AJUSTE: Factor = { factor: 1, mes: null, ajustado: true };

const centavos = (n: number) => Math.round(n * 100) / 100;

/** Meses de "2026-03" a "2026-07": 4. */
function mesesEntre(desde: string, hasta: string) {
  const [a1, m1] = desde.split("-").map(Number);
  const [a2, m2] = hasta.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}

/**
 * El mes cuyo índice rige en `mes`: el mismo, o —si se actualiza cada N
 * meses— el último que cae a un múltiplo de N desde el mes base. Antes del
 * mes base, el mes base (factor 1).
 */
export function mesDelAjuste(mesBase: string, mes: string, cadaMeses: number | null): string {
  if (mes <= mesBase) return mesBase;
  if (!cadaMeses) return mes;
  const pasos = Math.floor(mesesEntre(mesBase, mes) / cadaMeses);
  return sumarMeses(mesBase, pasos * cadaMeses);
}

/** El factor CAC de una fecha, contra `mesBase` (el de la cotización si no se da otro). */
export function factorCacAl(
  ajuste: AjusteCac,
  indices: IndiceCac[],
  fecha: string,
  mesBase: string | null = ajuste.mesBase
): Factor {
  if (!ajuste.ajusta || !mesBase) return SIN_AJUSTE;
  const mes = mesDelAjuste(mesBase, fecha.slice(0, 7), ajuste.cadaMeses);
  const base = indiceDelMes(indices, mesBase);
  const actual = indiceDelMes(indices, mes);
  if (!base || !actual) return { factor: 1, mes: null, ajustado: false };
  // El índice que se usó de verdad: si el del mes no salió, el último anterior.
  const usado = [...indices].reverse().find((i) => i.mes <= mes)?.mes ?? mes;
  return { factor: actual / base, mes: usado, ajustado: true };
}

/** El tramo que rige un día: el último que arrancó. Antes del primero, el primero. */
export function tramoVigente(tramos: TramoDeCuota[], fecha: string): TramoDeCuota | null {
  const orden = [...tramos].sort((a, b) => a.desde.localeCompare(b.desde));
  return orden.filter((t) => t.desde <= fecha).at(-1) ?? orden[0] ?? null;
}

export type CuotaDelDia = {
  tramo: TramoDeCuota;
  /** A valores del mes base del tramo. */
  base: number;
  /** Con el CAC, si lleva. */
  monto: number;
  factor: Factor;
};

/** Lo que vale la cuota un día dado. Null si la cotización no tiene tramos. */
export function cuotaDelDia(
  ajuste: AjusteCac,
  tramos: TramoDeCuota[],
  indices: IndiceCac[],
  fecha: string
): CuotaDelDia | null {
  const tramo = tramoVigente(tramos, fecha);
  if (!tramo) return null;
  const factor = factorCacAl(ajuste, indices, fecha, tramo.mesBase ?? ajuste.mesBase);
  return { tramo, base: tramo.monto, monto: centavos(tramo.monto * factor.factor), factor };
}

export type ControlDeAvance = {
  /** Lo cotizado, a valores del mes base. */
  cotizado: number;
  /** Lo pagado llevado al mes base (cada pago dividido por su factor). */
  pagadoEnBase: number;
  /** Qué parte del contrato se pagó, en %. */
  pagadoPct: number;
  /** Lo que dice Avances, en %. Null sin cargas. */
  avancePct: number | null;
  /**
   * Pagado − hecho, en pesos de hoy (con el factor de hoy). Positivo: se le
   * pagó por delante de lo hecho; negativo: va atrasado en los pagos.
   */
  diferencia: number | null;
  /** Lo que queda del contrato, en pesos de hoy. */
  queda: number;
  /** Faltó algún índice para llevar un pago al mes base. */
  sinAjustar: boolean;
};

/**
 * El control de una cotización por cuota: lo pagado contra lo hecho, las dos
 * cosas como parte del contrato. Con CAC, cada pago se lleva al mes base con
 * el factor de su fecha —un peso de enero no vale lo que uno de junio— y la
 * diferencia se muestra en pesos de hoy.
 */
export function controlDeAvance(c: {
  cotizado: number;
  ajuste: AjusteCac;
  indices: IndiceCac[];
  pagos: { fecha: string; monto: number }[];
  avancePct: number | null;
  hoy: string;
}): ControlDeAvance {
  let sinAjustar = false;
  const pagadoEnBase = c.pagos.reduce((s, p) => {
    const f = factorCacAl(c.ajuste, c.indices, p.fecha);
    if (!f.ajustado) sinAjustar = true;
    return s + p.monto / f.factor;
  }, 0);
  const hoy = factorCacAl(c.ajuste, c.indices, c.hoy);
  if (!hoy.ajustado) sinAjustar = true;

  const pagadoPct = c.cotizado > 0 ? (pagadoEnBase / c.cotizado) * 100 : 0;
  const diferencia =
    c.avancePct === null ? null : centavos((pagadoEnBase - (c.cotizado * c.avancePct) / 100) * hoy.factor);

  return {
    cotizado: c.cotizado,
    pagadoEnBase: centavos(pagadoEnBase),
    pagadoPct: Math.round(pagadoPct * 10) / 10,
    avancePct: c.avancePct,
    diferencia,
    queda: centavos(Math.max(0, c.cotizado - pagadoEnBase) * hoy.factor),
    sinAjustar,
  };
}

/** "Semana 5", "Quincena 2", "Cuota 3": el concepto del pago que sigue. */
export function conceptoDeCuota(cada: CuotaCada, numero: number) {
  const nombre = cada === "Semanal" ? "Semana" : cada === "Quincenal" ? "Quincena" : "Cuota";
  return `${nombre} ${numero}`;
}

/**
 * El factor de un renglón de certificado: el rubro puede sumar más de una
 * cotización aprobada, cada una con su ajuste. Se pondera por lo cotizado,
 * así el bruto (cotizado × % × factor) da lo mismo que ajustar cada una.
 */
export function factorDeRenglon(
  cotizaciones: { monto: number; ajuste: AjusteCac }[],
  indices: IndiceCac[],
  fecha: string
): Factor {
  const total = cotizaciones.reduce((s, c) => s + c.monto, 0);
  if (total <= 0) return SIN_AJUSTE;
  let ajustado = true;
  let mes: string | null = null;
  const ponderado = cotizaciones.reduce((s, c) => {
    const f = factorCacAl(c.ajuste, indices, fecha);
    if (!f.ajustado) ajustado = false;
    if (f.mes && (!mes || f.mes > mes)) mes = f.mes;
    return s + c.monto * f.factor;
  }, 0);
  return { factor: Math.round((ponderado / total) * 1e6) / 1e6, mes, ajustado };
}

/** "× 1,1234 (oct. 2026)": el factor y el mes del índice, para las tablas. */
export function textoFactor(factor: number, mes: string | null) {
  const numero = factor.toLocaleString("es-AR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return mes ? `× ${numero} (${nombreDelMes(mes)})` : `× ${numero}`;
}
