/**
 * Las superficies de venta marcadas en una planta: contornos sobre el plano,
 * como un ambiente, que dicen qué se vende y cómo.
 *
 * Sin base de datos: lo usan el editor, el 3D y el servidor por igual.
 *
 * Cada una es cubierta, semicubierta o descubierta, y se vende a un
 * porcentaje: el de su tipo en la obra (cubierta 100 %, semicubierta 50 %…)
 * o uno propio, cuando una en particular va distinta —un balcón al 30 %, un
 * hall común al 0 %—. Pedido del usuario el 13/12/2026: "por tipo, y cada una
 * lo puede cambiar".
 *
 * De todas las plantas salen los dos números de la obra:
 * - **m² de venta**: cada superficie por su porcentaje.
 * - **m² de obra**: la cubierta y la semicubierta enteras, sin porcentaje. Lo
 *   descubierto —un patio, una terraza sin techo— no es superficie construida.
 *   Un hall común marcado al 0 % no se vende, pero sí se construye: por eso
 *   la de obra no mira el porcentaje.
 *
 * Desde el 16/12/2026 (pedido del usuario: "calcular los m² de obra, venta y
 * lote, en capas distintas, que no se pisen") cada contorno es de una
 * **clase**:
 * - **venta**: lo de arriba.
 * - **obra**: lo que se construye, con su tipo (la descubierta no suma). En
 *   una planta que tiene alguna, los m² de obra salen de éstas y no de las de
 *   venta: el muro y el palier se construyen y no se venden.
 * - **lote**: el terreno. Se cuenta una vez, aunque la planta se repita.
 *
 * Los puntos están en píxeles del plano, como todo el dibujo; los metros
 * salen de la escala.
 */

import type { Punto } from "@/lib/planta-dibujo";

export type TipoDeSuperficie = "cubierta" | "semicubierta" | "descubierta";

export const TIPOS_DE_SUPERFICIE: { valor: TipoDeSuperficie; nombre: string }[] = [
  { valor: "cubierta", nombre: "Cubierta" },
  { valor: "semicubierta", nombre: "Semicubierta" },
  { valor: "descubierta", nombre: "Descubierta" },
];

export type ClaseDeSuperficie = "venta" | "obra" | "lote";

export const CLASES_DE_SUPERFICIE: { valor: ClaseDeSuperficie; nombre: string }[] = [
  { valor: "venta", nombre: "Venta" },
  { valor: "obra", nombre: "Construcción" },
  { valor: "lote", nombre: "Lote" },
];

export type Superficie = {
  id: string;
  /** De venta, de construcción o del lote. Un dibujo de antes: de venta. */
  clase: ClaseDeSuperficie;
  /** Lo que es: "Depto 1A", "Balcón", "Hall". "" sin nombre. */
  nombre: string;
  /**
   * De qué unidad funcional es: "A", "Cochera 3". El depto y su balcón
   * llevan la misma, y la unidad los suma. "" es de nadie —el hall, la
   * circulación—: suma a la obra y no a una unidad. En una planta tipo, la
   * "A" es una unidad por cada piso que la repite (pedido del usuario,
   * 13/12/2026: las unidades salen del plano).
   */
  unidad: string;
  tipo: TipoDeSuperficie;
  /** El contorno, sin repetir el primer punto al final. */
  puntos: Punto[];
  /** A cuánto se vende, de 0 a 100. Null: el de su tipo en la obra. */
  porcentaje: number | null;
};

/** A cuánto se vende cada tipo en la obra, de 0 a 100. */
export type PorcentajesDeVenta = Record<TipoDeSuperficie, number>;

/** Los de una obra nueva: lo habitual en una tasación. */
export const PORCENTAJES_INICIALES: PorcentajesDeVenta = {
  cubierta: 100,
  semicubierta: 50,
  descubierta: 25,
};

/** Los porcentajes tal como vienen de la obra. */
export function porcentajesDeLaObra(o: {
  venta_pct_cubierta?: number | null;
  venta_pct_semicubierta?: number | null;
  venta_pct_descubierta?: number | null;
}): PorcentajesDeVenta {
  const uno = (v: number | null | undefined, siFalta: number) => {
    const n = Number(v);
    return v !== null && v !== undefined && Number.isFinite(n) && n >= 0 && n <= 100 ? n : siFalta;
  };
  return {
    cubierta: uno(o.venta_pct_cubierta, PORCENTAJES_INICIALES.cubierta),
    semicubierta: uno(o.venta_pct_semicubierta, PORCENTAJES_INICIALES.semicubierta),
    descubierta: uno(o.venta_pct_descubierta, PORCENTAJES_INICIALES.descubierta),
  };
}

/** Cómo se reconoce una unidad: "A", " a" y "A " son la misma. */
export function claveDeUnidad(unidad: string): string {
  return unidad.trim().toLocaleLowerCase("es");
}

/** A cuánto se vende una superficie: el suyo, o el de su tipo. */
export function porcentajeDe(s: Pick<Superficie, "tipo" | "porcentaje">, obra: PorcentajesDeVenta): number {
  return s.porcentaje ?? obra[s.tipo];
}

/** Si una superficie es construida: cuenta para los m² de obra. */
export function esConstruida(tipo: TipoDeSuperficie): boolean {
  return tipo !== "descubierta";
}

/** Área de un contorno en píxeles al cuadrado. Va acá y no se importa del
 *  dibujo: el dibujo lee las superficies con este archivo. */
function areaEnPixeles(puntos: Punto[]): number {
  let doble = 0;
  for (let i = 0; i < puntos.length; i++) {
    const p = puntos[i];
    const q = puntos[(i + 1) % puntos.length];
    doble += p.x * q.y - q.x * p.y;
  }
  return Math.abs(doble) / 2;
}

/** Los m² de una superficie, enteros (sin porcentaje). */
export function areaDeSuperficie(s: Pick<Superficie, "puntos">, mpp: number): number {
  return areaEnPixeles(s.puntos) * mpp * mpp;
}

export type MedidaDeSuperficie = {
  id: string;
  /** Los m² enteros. */
  area: number;
  porcentaje: number;
  /** Los m² que se venden: el área por el porcentaje. */
  venta: number;
};

export type MedidasDeSuperficies = {
  superficies: MedidaDeSuperficie[];
  /** Por tipo, sólo las de venta: los m² enteros y los que se venden. */
  porTipo: Record<TipoDeSuperficie, { area: number; venta: number }>;
  /** Los m² que se venden, de todas. */
  venta: number;
  /**
   * Los m² construidos: la cubierta y la semicubierta enteras de las de
   * construcción o, si la planta no tiene ninguna, de las de venta.
   */
  obra: number;
  /** De dónde salen los de obra en esta planta. Null si no hay de ninguna. */
  obraDesde: "obra" | "venta" | null;
  /** Los m² del lote. No se multiplican por los pisos: el terreno es uno. */
  lote: number;
};

/**
 * Lo que mide cada superficie de una planta y los totales, por un piso.
 * `veces` multiplica los totales —no cada superficie—: los pisos iguales. El
 * lote no: hay un solo terreno.
 */
export function medirSuperficies(
  superficies: Superficie[],
  mpp: number,
  porcentajes: PorcentajesDeVenta,
  veces = 1
): MedidasDeSuperficies {
  const porTipo: MedidasDeSuperficies["porTipo"] = {
    cubierta: { area: 0, venta: 0 },
    semicubierta: { area: 0, venta: 0 },
    descubierta: { area: 0, venta: 0 },
  };
  let obraPropia = 0;
  let lote = 0;
  const medidas = superficies.map((s) => {
    const area = areaDeSuperficie(s, mpp);
    if (s.clase === "lote") {
      lote += area;
      return { id: s.id, area, porcentaje: 0, venta: 0 };
    }
    if (s.clase === "obra") {
      if (esConstruida(s.tipo)) obraPropia += area * veces;
      return { id: s.id, area, porcentaje: 0, venta: 0 };
    }
    const porcentaje = porcentajeDe(s, porcentajes);
    const venta = (area * porcentaje) / 100;
    porTipo[s.tipo].area += area * veces;
    porTipo[s.tipo].venta += venta * veces;
    return { id: s.id, area, porcentaje, venta };
  });
  const venta = TIPOS_DE_SUPERFICIE.reduce((t, { valor }) => t + porTipo[valor].venta, 0);
  const hayObra = superficies.some((s) => s.clase === "obra");
  const hayVenta = superficies.some((s) => s.clase === "venta");
  const obraDeVenta = TIPOS_DE_SUPERFICIE.reduce(
    (t, { valor }) => t + (esConstruida(valor) ? porTipo[valor].area : 0),
    0
  );
  return {
    superficies: medidas,
    porTipo,
    venta,
    obra: hayObra ? obraPropia : obraDeVenta,
    obraDesde: hayObra ? "obra" : hayVenta ? "venta" : null,
    lote,
  };
}

/** Suma las medidas de varias plantas, ya multiplicadas por sus pisos. */
export function sumarMedidas(
  lista: MedidasDeSuperficies[]
): Omit<MedidasDeSuperficies, "superficies" | "obraDesde"> {
  const porTipo: MedidasDeSuperficies["porTipo"] = {
    cubierta: { area: 0, venta: 0 },
    semicubierta: { area: 0, venta: 0 },
    descubierta: { area: 0, venta: 0 },
  };
  for (const m of lista) {
    for (const { valor } of TIPOS_DE_SUPERFICIE) {
      porTipo[valor].area += m.porTipo[valor].area;
      porTipo[valor].venta += m.porTipo[valor].venta;
    }
  }
  return {
    porTipo,
    venta: lista.reduce((t, m) => t + m.venta, 0),
    obra: lista.reduce((t, m) => t + m.obra, 0),
    lote: lista.reduce((t, m) => t + m.lote, 0),
  };
}

function numero(valor: unknown): number | null {
  const n = typeof valor === "number" ? valor : typeof valor === "string" ? Number(valor) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** Las superficies de un dibujo guardado. Un dibujo de antes no trae ninguna. */
export function leerSuperficies(valor: unknown): Superficie[] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((crudo): Superficie[] => {
    if (typeof crudo !== "object" || crudo === null) return [];
    const r = crudo as Record<string, unknown>;
    const puntos = (Array.isArray(r.puntos) ? r.puntos : []).flatMap((p): Punto[] => {
      if (typeof p !== "object" || p === null) return [];
      const x = numero((p as Record<string, unknown>).x);
      const y = numero((p as Record<string, unknown>).y);
      return x === null || y === null ? [] : [{ x, y }];
    });
    // Con menos de tres puntos no encierra nada.
    if (typeof r.id !== "string" || puntos.length < 3) return [];
    const porcentaje = numero(r.porcentaje);
    return [
      {
        id: r.id,
        clase: CLASES_DE_SUPERFICIE.find((c) => c.valor === r.clase)?.valor ?? "venta",
        nombre: typeof r.nombre === "string" ? r.nombre : "",
        unidad: typeof r.unidad === "string" ? r.unidad : "",
        tipo: TIPOS_DE_SUPERFICIE.find((t) => t.valor === r.tipo)?.valor ?? "cubierta",
        puntos,
        porcentaje:
          r.porcentaje !== null && porcentaje !== null && porcentaje >= 0 && porcentaje <= 100
            ? porcentaje
            : null,
      },
    ];
  });
}
