/**
 * Qué entró de cada compra y dónde está. Módulo puro: lo usan la ficha del
 * gasto, la solapa Entregas y Materiales con lo que leyó `lib/entregas.ts`.
 *
 * Una compra de materiales dice qué se compró (su detalle). Sus **remitos**
 * dicen qué llegó y dónde: a la obra o a un depósito. Lo que está en un
 * depósito llega a la obra con un **traslado**, cuyo renglón dice de qué
 * compra sale. Con eso, por compra y por material:
 *
 *   pendiente  = comprado − lo que trajeron los remitos (nunca menos de cero)
 *   en depósito = lo que un remito dejó ahí − lo que se trasladó desde ahí
 *   en obra    = lo que un remito dejó en la obra + lo trasladado
 *
 * En un acopio el detalle es lo que quedó acopiado, si se sabe: lo pendiente
 * sale de ahí, y si no se detalló nada no hay pendiente que calcular.
 */

export type ItemCantidad = { materialId: string; cantidad: number };

export type RemitoDeCompra = {
  /** Null: se entregó en la obra. */
  depositoId: string | null;
  items: ItemCantidad[];
};

export type TrasladoDeCompra = {
  depositoId: string;
  /** Sólo los renglones que salen de esta compra. */
  items: ItemCantidad[];
};

export type EstadoDeMaterial = {
  materialId: string;
  comprado: number;
  entregado: number;
  pendiente: number;
  enObra: number;
  /** Por depósito, sólo los que tienen algo. */
  enDeposito: Record<string, number>;
};

/** Lo que tiene un número que se considera cero: las cantidades van con tres decimales. */
const CASI_CERO = 0.0005;

export function redondear(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function estadoDeCompra(
  comprados: ItemCantidad[],
  remitos: RemitoDeCompra[],
  traslados: TrasladoDeCompra[]
): EstadoDeMaterial[] {
  const estado = new Map<string, EstadoDeMaterial>();
  const de = (materialId: string) => {
    let e = estado.get(materialId);
    if (!e) {
      e = { materialId, comprado: 0, entregado: 0, pendiente: 0, enObra: 0, enDeposito: {} };
      estado.set(materialId, e);
    }
    return e;
  };

  for (const i of comprados) de(i.materialId).comprado += i.cantidad;
  for (const r of remitos) {
    for (const i of r.items) {
      const e = de(i.materialId);
      e.entregado += i.cantidad;
      if (r.depositoId === null) e.enObra += i.cantidad;
      else e.enDeposito[r.depositoId] = (e.enDeposito[r.depositoId] ?? 0) + i.cantidad;
    }
  }
  for (const t of traslados) {
    for (const i of t.items) {
      const e = de(i.materialId);
      e.enObra += i.cantidad;
      e.enDeposito[t.depositoId] = (e.enDeposito[t.depositoId] ?? 0) - i.cantidad;
    }
  }

  return [...estado.values()].map((e) => {
    const enDeposito: Record<string, number> = {};
    for (const [d, n] of Object.entries(e.enDeposito)) {
      if (n > CASI_CERO) enDeposito[d] = redondear(n);
    }
    return {
      ...e,
      comprado: redondear(e.comprado),
      entregado: redondear(e.entregado),
      pendiente: e.comprado - e.entregado > CASI_CERO ? redondear(e.comprado - e.entregado) : 0,
      enObra: redondear(e.enObra),
      enDeposito,
    };
  });
}

/** Lo que hay guardado en total, en todos los depósitos. */
export function totalEnDepositos(e: Pick<EstadoDeMaterial, "enDeposito">): number {
  return redondear(Object.values(e.enDeposito).reduce((t, n) => t + n, 0));
}

/** Si a la compra le falta llegar algo. */
export function tienePendiente(estado: EstadoDeMaterial[]): boolean {
  return estado.some((e) => e.pendiente > 0);
}

/**
 * Cómo se nombra el papel de una compra: "Factura A · 0001-00001234",
 * "Factura B" o "Efectivo · 0452". Facturada en varias, los números de todas.
 */
export function textoDeComprobante(g: {
  tipo_factura: string | null;
  numero_factura: string | null;
  gasto_facturas?: { numero: string | null }[] | null;
}): string {
  const facturas = g.gasto_facturas ?? [];
  const numeros = facturas.map((f) => f.numero).filter(Boolean);
  const numero =
    numeros.length > 0
      ? numeros.join(" + ")
      : facturas.length > 1
        ? `${facturas.length} facturas`
        : g.numero_factura;
  return `${g.tipo_factura ? `Factura ${g.tipo_factura}` : "Efectivo"}${numero ? ` · ${numero}` : ""}`;
}

/**
 * Las cantidades no son plata: 2.500 ladrillos se escriben sin decimales, pero
 * 6,5 m³ de arena los necesitan. Se muestran los que tengan, hasta tres.
 */
/**
 * Una cantidad escrita como se muestra ("27.000", "2,5"): el punto separa
 * miles y la coma, decimales. NaN si no es un número.
 */
export function leerCantidad(texto: string): number {
  const limpio = texto.trim().replace(/\./g, "").replace(",", ".");
  return limpio === "" ? NaN : Number(limpio);
}

export function formatCantidad(valor: number): string {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(valor);
}
