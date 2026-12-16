/**
 * La herrería de una planta: barandas trazadas como una línea y, montadas
 * sobre ellas, puertas y portones (pedido del usuario, 16/12/2026: "una nueva
 * herramienta que sería herrería ... barandas donde se define altura, puertas,
 * portones").
 *
 * No se modela el detalle —el herrero trabaja con su plano—: se dibuja dónde
 * va y de qué tipo es, como la planilla de carpinterías. Cada **tipo** (B1,
 * PH1, PT1) es lo que se cotiza: "global por tipo", el plano cuenta cuántos
 * hay. Una baranda que dobla una esquina es una sola: los tramos seguidos del
 * mismo tipo se cuentan juntos.
 *
 * Sin base de datos: vive en el dibujo de la planta (`Dibujo.herreria`).
 */

// Sólo tipos: `planta-dibujo` importa este archivo, y al revés quedaría un
// ciclo que deja `HERRERIA_VACIA` sin definir al arrancar.
import type { Mano, Punto } from "@/lib/planta-dibujo";

const distancia = (a: Punto, b: Punto) => Math.hypot(b.x - a.x, b.y - a.y);

/** Qué es: lo que se traza (la baranda) o lo que se monta sobre ella. */
export type ClaseDeHerreria = "baranda" | "puerta" | "porton";

export const CLASES_DE_HERRERIA: { valor: ClaseDeHerreria; nombre: string }[] = [
  { valor: "baranda", nombre: "Baranda" },
  { valor: "puerta", nombre: "Puerta" },
  { valor: "porton", nombre: "Portón" },
];

/**
 * Un tipo de la planilla de herrería: B1 "baranda de planchuela", PT1 "portón
 * de dos hojas". Todas las piezas de un tipo son iguales y se cotizan juntas.
 */
export type TipoDeHerreria = {
  id: string;
  clase: ClaseDeHerreria;
  /** El de la planilla: B1, PH1, PT1. */
  nombre: string;
  /** Lo que sube desde el piso, en metros. */
  alto: number;
  /** Sólo puertas y portones: el ancho del vano, en metros. */
  ancho: number | null;
  /** La tarea del cómputo con que se cotiza, por id. Null: sin elegir. */
  tarea: string | null;
};

/** Un tramo recto de baranda. El que sigue arranca donde termina éste. */
export type TramoDeHerreria = {
  id: string;
  a: Punto;
  b: Punto;
  /** Su tipo, por id. */
  tipo: string;
};

/**
 * Una puerta o un portón montado sobre un tramo, como una abertura en su
 * muro: vive a una fracción del largo del tramo y se va con él.
 */
export type ModuloDeHerreria = {
  id: string;
  tramoId: string;
  /** Dónde está su centro: 0 en la punta a del tramo, 1 en la b. */
  t: number;
  tipo: string;
  /** Hacia qué lado abren las hojas, sobre la normal del tramo. */
  lado: 1 | -1;
  /** De qué lado quedan las bisagras de una puerta. En un portón no cambia nada. */
  mano: Mano;
};

export type Herreria = {
  tipos: TipoDeHerreria[];
  tramos: TramoDeHerreria[];
  modulos: ModuloDeHerreria[];
};

export const HERRERIA_VACIA: Herreria = { tipos: [], tramos: [], modulos: [] };

/** Con qué arranca cada clase: lo de todos los días, para corregir de ahí. */
export const TIPO_INICIAL: Record<ClaseDeHerreria, { prefijo: string; alto: number; ancho: number | null }> = {
  baranda: { prefijo: "B", alto: 1, ancho: null },
  puerta: { prefijo: "PH", alto: 2, ancho: 0.9 },
  porton: { prefijo: "PT", alto: 2, ancho: 3 },
};

/** Un tipo nuevo de esa clase, con el nombre que sigue: B1, B2… */
export function tipoNuevo(clase: ClaseDeHerreria, tipos: TipoDeHerreria[]): TipoDeHerreria {
  const { prefijo, alto, ancho } = TIPO_INICIAL[clase];
  const usados = new Set(tipos.map((t) => t.nombre.trim().toUpperCase()));
  let n = 1;
  while (usados.has(`${prefijo}${n}`)) n += 1;
  return { id: crypto.randomUUID(), clase, nombre: `${prefijo}${n}`, alto, ancho, tarea: null };
}

/** El punto del tramo en la fracción `t`. */
export function enTramo(tramo: Pick<TramoDeHerreria, "a" | "b">, t: number): Punto {
  return { x: tramo.a.x + (tramo.b.x - tramo.a.x) * t, y: tramo.a.y + (tramo.b.y - tramo.a.y) * t };
}

/** Lo que ocupa un módulo sobre su tramo, en fracciones: [desde, hasta]. */
export function intervaloDeModulo(
  modulo: Pick<ModuloDeHerreria, "t">,
  ancho: number,
  largoPx: number,
  mpp: number | null
): [number, number] {
  if (mpp === null || largoPx <= 0) return [modulo.t, modulo.t];
  const medio = ancho / mpp / largoPx / 2;
  return [modulo.t - medio, modulo.t + medio];
}

/**
 * Dónde cae un módulo de ese ancho si se lo pone cerca de `p`: su centro
 * proyectado sobre el tramo, sin que se salga de las puntas.
 */
export function posicionEnTramo(
  p: Punto,
  tramo: Pick<TramoDeHerreria, "a" | "b">,
  ancho: number,
  mpp: number | null
): number {
  const largo = distancia(tramo.a, tramo.b);
  if (largo <= 0) return 0.5;
  const dx = tramo.b.x - tramo.a.x;
  const dy = tramo.b.y - tramo.a.y;
  const crudo = ((p.x - tramo.a.x) * dx + (p.y - tramo.a.y) * dy) / (largo * largo);
  const medio = mpp === null ? 0 : Math.min(0.5, ancho / mpp / largo / 2);
  return Math.min(1 - medio, Math.max(medio, crudo));
}

/** De qué lado del tramo está `p`, sobre la normal (a→b girada un cuarto). */
export function ladoDelTramo(p: Punto, tramo: Pick<TramoDeHerreria, "a" | "b">): 1 | -1 {
  const cruz = (tramo.b.x - tramo.a.x) * (p.y - tramo.a.y) - (tramo.b.y - tramo.a.y) * (p.x - tramo.a.x);
  return cruz >= 0 ? 1 : -1;
}

/** El tramo más cercano a `p`, a no más de `alcance` píxeles. */
export function tramoCercano(p: Punto, tramos: TramoDeHerreria[], alcance: number): TramoDeHerreria | null {
  let mejor: TramoDeHerreria | null = null;
  let menor = alcance;
  for (const tramo of tramos) {
    const largo = distancia(tramo.a, tramo.b);
    if (largo <= 0) continue;
    const t = Math.min(1, Math.max(0, posicionEnTramo(p, tramo, 0, null)));
    const d = distancia(p, enTramo(tramo, t));
    if (d <= menor) {
      menor = d;
      mejor = tramo;
    }
  }
  return mejor;
}

/** Lo que el plano mide de un tipo: cuántas piezas, sus metros y su superficie. */
export type MedidaDeHerreria = {
  tipo: TipoDeHerreria;
  /** Barandas: cuántas corridas seguidas. Puertas y portones: cuántos. */
  cuantas: number;
  /** El largo, en metros: lo trazado en una baranda, la suma de los anchos en un módulo. */
  metros: number;
  /** Metros por el alto del tipo. */
  superficie: number;
};

/**
 * Lo que mide cada tipo de la planta. Una baranda que dobla una esquina es una
 * sola: los tramos del mismo tipo que comparten punta son la misma corrida. Lo
 * que ocupan las puertas y los portones no se le descuenta: la baranda se
 * cotiza por lo trazado.
 */
export function medirHerreria(herreria: Herreria, mpp: number | null): MedidaDeHerreria[] {
  const porId = new Map(herreria.tipos.map((t) => [t.id, t]));
  const medidas = new Map<string, MedidaDeHerreria>();
  const de = (tipo: TipoDeHerreria) => {
    const ya = medidas.get(tipo.id);
    if (ya) return ya;
    const nueva = { tipo, cuantas: 0, metros: 0, superficie: 0 };
    medidas.set(tipo.id, nueva);
    return nueva;
  };

  // Las corridas: tramos del mismo tipo unidos por sus puntas.
  const clave = (p: Punto) => `${Math.round(p.x)}|${Math.round(p.y)}`;
  const padre = new Map<string, string>();
  const raiz = (k: string): string => {
    let r = k;
    while (padre.get(r) !== r) r = padre.get(r) ?? r;
    padre.set(k, r);
    return r;
  };
  for (const tramo of herreria.tramos) {
    const tipo = porId.get(tramo.tipo);
    if (!tipo) continue;
    const a = `${tramo.tipo}#${clave(tramo.a)}`;
    const b = `${tramo.tipo}#${clave(tramo.b)}`;
    if (!padre.has(a)) padre.set(a, a);
    if (!padre.has(b)) padre.set(b, b);
    padre.set(raiz(a), raiz(b));
    const m = de(tipo);
    if (mpp !== null) {
      const largo = distancia(tramo.a, tramo.b) * mpp;
      m.metros += largo;
      m.superficie += largo * tipo.alto;
    }
  }
  const corridas = new Map<string, Set<string>>();
  for (const tramo of herreria.tramos) {
    if (!porId.has(tramo.tipo)) continue;
    const r = raiz(`${tramo.tipo}#${clave(tramo.a)}`);
    corridas.set(tramo.tipo, (corridas.get(tramo.tipo) ?? new Set()).add(r));
  }
  for (const [tipoId, raices] of corridas) {
    const tipo = porId.get(tipoId);
    if (tipo) de(tipo).cuantas = raices.size;
  }

  const tramos = new Set(herreria.tramos.map((t) => t.id));
  for (const modulo of herreria.modulos) {
    const tipo = porId.get(modulo.tipo);
    if (!tipo || !tramos.has(modulo.tramoId)) continue;
    const m = de(tipo);
    m.cuantas += 1;
    m.metros += tipo.ancho ?? 0;
    m.superficie += (tipo.ancho ?? 0) * tipo.alto;
  }

  return herreria.tipos.flatMap((t) => {
    const m = medidas.get(t.id);
    return m ? [m] : [];
  });
}

// ---- Lectura ----------------------------------------------------------------

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

const punto = (v: unknown): Punto | null => {
  if (typeof v !== "object" || v === null) return null;
  const { x, y } = v as Record<string, unknown>;
  const px = numero(x);
  const py = numero(y);
  return px === null || py === null ? null : { x: px, y: py };
};

/** La herrería guardada, limpia. Un dibujo de antes abre sin ella. */
export function leerHerreria(valor: unknown): Herreria {
  if (typeof valor !== "object" || valor === null) return HERRERIA_VACIA;
  const crudo = valor as Record<string, unknown>;

  const tipos: TipoDeHerreria[] = [];
  for (const t of Array.isArray(crudo.tipos) ? crudo.tipos : []) {
    if (typeof t !== "object" || t === null) continue;
    const r = t as Record<string, unknown>;
    const clase = CLASES_DE_HERRERIA.find((c) => c.valor === r.clase)?.valor;
    if (typeof r.id !== "string" || !clase) continue;
    const alto = numero(r.alto);
    const ancho = numero(r.ancho);
    tipos.push({
      id: r.id,
      clase,
      nombre: typeof r.nombre === "string" ? r.nombre : "",
      alto: alto !== null && alto > 0 ? alto : TIPO_INICIAL[clase].alto,
      ancho: clase === "baranda" ? null : ancho !== null && ancho > 0 ? ancho : TIPO_INICIAL[clase].ancho,
      tarea: typeof r.tarea === "string" && r.tarea !== "" ? r.tarea : null,
    });
  }
  const clases = new Map(tipos.map((t) => [t.id, t.clase]));

  const tramos: TramoDeHerreria[] = [];
  for (const t of Array.isArray(crudo.tramos) ? crudo.tramos : []) {
    if (typeof t !== "object" || t === null) continue;
    const r = t as Record<string, unknown>;
    const a = punto(r.a);
    const b = punto(r.b);
    if (typeof r.id !== "string" || typeof r.tipo !== "string" || !a || !b) continue;
    if (clases.get(r.tipo) !== "baranda") continue;
    tramos.push({ id: r.id, a, b, tipo: r.tipo });
  }
  const idsDeTramos = new Set(tramos.map((t) => t.id));

  // Un módulo sin su tramo no está en ningún lado: se va con él.
  const modulos: ModuloDeHerreria[] = [];
  for (const m of Array.isArray(crudo.modulos) ? crudo.modulos : []) {
    if (typeof m !== "object" || m === null) continue;
    const r = m as Record<string, unknown>;
    const t = numero(r.t);
    if (typeof r.id !== "string" || typeof r.tramoId !== "string" || typeof r.tipo !== "string" || t === null) continue;
    const clase = clases.get(r.tipo);
    if (!idsDeTramos.has(r.tramoId) || (clase !== "puerta" && clase !== "porton")) continue;
    modulos.push({
      id: r.id,
      tramoId: r.tramoId,
      t: Math.min(1, Math.max(0, t)),
      tipo: r.tipo,
      lado: r.lado === -1 ? -1 : 1,
      mano: r.mano === "izquierda" ? "izquierda" : "derecha",
    });
  }

  return { tipos, tramos, modulos };
}

// ---- En planta ----------------------------------------------------------------

/** Una hoja dibujada en planta: dónde gira, hasta dónde llega abierta y el barrido. */
export type HojaEnPlanta = {
  /** El gozne. */
  gozne: Punto;
  /** La punta de la hoja abierta, a 90°. */
  punta: Punto;
  /** Dónde cierra: el otro lado de su vano. */
  cierre: Punto;
  /** El largo de la hoja, en píxeles. */
  radio: number;
  /** El sentido del arco en SVG, de la punta al cierre. */
  barrido: 0 | 1;
};

/**
 * Las hojas de una puerta o un portón sobre su tramo, en píxeles del plano:
 * una sola en la puerta —con las bisagras del lado de su mano— y dos que se
 * encuentran en el medio en el portón. Abren hacia su `lado`.
 */
export function hojasEnPlanta(
  tramo: Pick<TramoDeHerreria, "a" | "b">,
  modulo: Pick<ModuloDeHerreria, "t" | "lado" | "mano">,
  clase: ClaseDeHerreria,
  ancho: number,
  mpp: number | null
): HojaEnPlanta[] {
  const largo = distancia(tramo.a, tramo.b);
  if (mpp === null || largo <= 0 || ancho <= 0 || clase === "baranda") return [];
  const [desde, hasta] = intervaloDeModulo(modulo, ancho, largo, mpp);
  const inicio = enTramo(tramo, desde);
  const fin = enTramo(tramo, hasta);
  const dx = (tramo.b.x - tramo.a.x) / largo;
  const dy = (tramo.b.y - tramo.a.y) / largo;
  const n = { x: -dy * modulo.lado, y: dx * modulo.lado };
  const hoja = (gozne: Punto, cierre: Punto): HojaEnPlanta => {
    const radio = distancia(gozne, cierre);
    const punta = { x: gozne.x + n.x * radio, y: gozne.y + n.y * radio };
    const s = { x: (cierre.x - gozne.x) / (radio || 1), y: (cierre.y - gozne.y) / (radio || 1) };
    return { gozne, punta, cierre, radio, barrido: n.x * s.y - n.y * s.x > 0 ? 1 : 0 };
  };
  if (clase === "porton") {
    const medio = enTramo(tramo, modulo.t);
    return [hoja(inicio, medio), hoja(fin, medio)];
  }
  return [modulo.mano === "derecha" ? hoja(fin, inicio) : hoja(inicio, fin)];
}
