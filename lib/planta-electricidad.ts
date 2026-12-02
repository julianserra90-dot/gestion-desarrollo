/**
 * La electricidad de una planta: las bocas, para computarlas rápido.
 *
 * No es el proyecto de la instalación —no hay circuitos, ni tablero, ni
 * cañerías—: es contar cuántas bocas de cada clase lleva cada piso y qué lleva
 * cada una. Se dibuja sobre el mismo plano, en su propio modo del editor.
 *
 * **La tarea es el tipo.** Cada boca elige una tarea del catálogo del cómputo
 * —"Boca de tomacorriente doble · Siglo XXII"— y es esa tarea, con su
 * composición, la que dice qué lleva una boca: la caja, el bastidor, los
 * módulos, la tapa, la mano de obra. Así el armado se carga una sola vez, en
 * el catálogo, vale para todas las obras, y sus piezas salen solas en el
 * Listado de materiales del cómputo, que es lo que se le manda a cotizar a la
 * casa de electricidad. Una boca **sin tarea** es una que todavía no se sabe
 * qué va a ser —un chicote que se resuelve después—: se cuenta aparte, como
 * "a definir".
 *
 * Hay dos clases:
 *
 *   en muro   vive en su muro, como una abertura: a una fracción de su largo,
 *             sobre una de sus dos caras y a una altura del piso terminado,
 *             **al eje de la caja**. Si el muro se mueve, la boca va con él;
 *             si se borra, se va con él.
 *   centro    un punto del techo —el centro de un ambiente, un aplique de
 *             cielorraso—. No se le carga altura: va al cielorraso suspendido
 *             del ambiente donde cae y, si no tiene, al techo de la planta.
 *             La boca de iluminación de piso también es un punto, en el piso.
 *
 * Cada boca lleva además su **símbolo** (`SIMBOLOS`), el de las referencias
 * de instalación eléctrica: es cómo se dibuja, no lo que se computa.
 *
 * Sin React y sin base: lo usan el editor, el 3D y el pase al cómputo.
 */

import { esPorUnidad } from "@/lib/avance-del-plano";
import type { Punto } from "@/lib/planta-dibujo";

/** La caja de una boca en muro: cómo es su tapa, en metros. La de un centro
 *  es siempre octogonal. */
export const CAJAS = [
  { valor: "rectangular", nombre: "Rectangular 5 × 10", ancho: 0.05, alto: 0.1 },
  { valor: "mignon", nombre: "Mignon 5 × 5", ancho: 0.05, alto: 0.05 },
] as const;

export type Caja = (typeof CAJAS)[number]["valor"];

/** El lado de la caja octogonal de un centro, como se la dibuja: 10 cm. */
export const LADO_DE_CENTRO = 0.1;

/** Lo que sobresale la tapa de la cara del muro, para verla en el 3D. */
export const SALIENTE_DE_TAPA = 0.01;

/** Las alturas de todos los días, al eje de la caja, para ponerlas de un toque. */
export const ALTURAS_DE_BOCA = [
  { valor: 0.3, nombre: "Toma" },
  { valor: 1.1, nombre: "Llave" },
  { valor: 1.2, nombre: "Mesada" },
  { valor: 1.4, nombre: "Tablero" },
  { valor: 2.2, nombre: "Aplique" },
] as const;

export const ALTURA_INICIAL = 0.3;

/**
 * Qué es cada boca en el plano: el símbolo de las referencias de instalación
 * eléctrica. Es lo que se dibuja y la altura con que sale; lo que se computa
 * sigue siendo su tarea. `donde` dice si va en un muro, en el techo o en las
 * dos, y `claves` sirve para sugerir la tarea del catálogo por su nombre.
 *
 * "caja" es la boca sin símbolo: una caja o un chicote que todavía no se sabe
 * qué va a ser, y la que tienen las bocas en muro dibujadas antes de los
 * símbolos.
 */
export const SIMBOLOS = [
  { valor: "tug", nombre: "Toma de uso general · 10 A", corto: "TUG", donde: ["muro"], altura: 0.3, claves: /toma(?!.*(especial|20))|tomacorriente(?!.*(especial|20))/i },
  { valor: "tue", nombre: "Toma de uso especial · 20 A", corto: "TUE", donde: ["muro"], altura: 0.3, claves: /especial|20 ?a/i },
  { valor: "llave", nombre: "Llave de 1 efecto", corto: "1 ef.", donde: ["muro"], altura: 1.1, claves: /(llave|tecla|interruptor|punto).*\b(1|un|simple)\b/i },
  { valor: "llave2", nombre: "Llave de 2 efectos", corto: "2 ef.", donde: ["muro"], altura: 1.1, claves: /(llave|tecla|interruptor|punto).*\b(2|dos|doble)\b/i },
  { valor: "llave3", nombre: "Llave de 3 efectos", corto: "3 ef.", donde: ["muro"], altura: 1.1, claves: /(llave|tecla|interruptor|punto).*\b(3|tres|triple)\b/i },
  { valor: "combinacion", nombre: "Llave de combinación", corto: "Comb.", donde: ["muro"], altura: 1.1, claves: /combinaci/i },
  { valor: "sensor", nombre: "Sensor de movimiento", corto: "Sensor", donde: ["muro", "techo"], altura: 2.2, claves: /sensor/i },
  { valor: "aplique", nombre: "Boca de iluminación de pared", corto: "Aplique", donde: ["muro"], altura: 2.2, claves: /aplique|ilumin.*pared/i },
  { valor: "techo", nombre: "Boca de iluminación de techo", corto: "Techo", donde: ["techo"], altura: 0, claves: /centro|ilumin.*techo/i },
  { valor: "piso", nombre: "Boca de iluminación de piso", corto: "Piso", donde: ["techo"], altura: 0, claves: /ilumin.*piso|embutid.*piso/i },
  { valor: "led", nombre: "Iluminación LED", corto: "LED", donde: ["techo"], altura: 0, claves: /led/i },
  { valor: "pulsador", nombre: "Pulsador", corto: "Puls.", donde: ["muro"], altura: 1.2, claves: /pulsador/i },
  { valor: "campanilla", nombre: "Campanilla", corto: "Timbre", donde: ["muro"], altura: 1.2, claves: /campanilla|timbre/i },
  { valor: "extractor", nombre: "Extractor de baño", corto: "Extr.", donde: ["muro", "techo"], altura: 2.2, claves: /extractor/i },
  { valor: "tablero", nombre: "Tablero seccional", corto: "TS", donde: ["muro"], altura: 1.4, claves: /tablero/i },
  { valor: "caja", nombre: "Caja o chicote", corto: "Caja", donde: ["muro"], altura: ALTURA_INICIAL, claves: /chicote/i },
] as const satisfies readonly {
  valor: string;
  nombre: string;
  corto: string;
  donde: readonly ("muro" | "techo")[];
  altura: number;
  claves: RegExp;
}[];

export type Simbolo = (typeof SIMBOLOS)[number]["valor"];

/** Con qué sale una boca de cada clase si no dice nada. */
export const SIMBOLO_INICIAL = { muro: "tug", techo: "techo" } as const satisfies Record<"muro" | "techo", Simbolo>;

/** Los símbolos que puede llevar una boca de esa clase, en el orden de las referencias. */
export function simbolosDe(en: "muro" | "techo") {
  return SIMBOLOS.filter((s) => (s.donde as readonly string[]).includes(en));
}

export function simboloDe(valor: Simbolo) {
  return SIMBOLOS.find((s) => s.valor === valor) ?? SIMBOLOS[0];
}

/** La tarea de una boca cualquiera: la que se usa para lo que no tiene una
 *  propia —la llave, el centro, el aplique, el chicote—. */
const BOCA_EN_GENERAL = /\bboca de (electricidad|luz)\b/i;

/**
 * La tarea del catálogo que le va a un símbolo, por su nombre: la que lo
 * nombra —"Toma de electricidad" para una TUG, "Tablero de electricidad" para
 * el TS— y, si ninguna lo nombra, la de una boca en general —"Boca de
 * electricidad"—, que es lo que es una boca de iluminación o una llave
 * (decidido con el usuario, 02/12: "cada caja va según su tarea"). Sólo si hay
 * una sola que coincide: con dos, mejor no adivinar.
 */
export function tareaSugerida<T extends { id: string; nombre: string }>(simbolo: Simbolo, tareas: T[]): string | null {
  const { claves } = simboloDe(simbolo);
  const propias = tareas.filter((t) => claves.test(t.nombre));
  if (propias.length === 1) return propias[0].id;
  if (propias.length > 1) return null;
  const generales = tareas.filter((t) => BOCA_EN_GENERAL.test(t.nombre));
  return generales.length === 1 ? generales[0].id : null;
}

/**
 * La tarea con que cuenta una boca: la que se le eligió o, si no se le eligió
 * ninguna, la de su símbolo (`tareaSugerida`). Null sólo si el catálogo no
 * tiene ninguna que le vaya: ésa queda a definir. Así una caja que se pone sin
 * tocar la tarea igual llega al cómputo, y si después se carga en el catálogo
 * la tarea de su símbolo, la toma sola.
 *
 * `tareas` son las de electricidad del catálogo (`tareasDeBoca`).
 */
export function tareaEfectiva<T extends { id: string; nombre: string }>(
  boca: Pick<Boca, "tarea" | "simbolo">,
  tareas: T[]
): string | null {
  return boca.tarea ?? tareaSugerida(boca.simbolo, tareas);
}

/** Las bocas con la tarea con que cuentan puesta (`tareaEfectiva`). */
export function conTareaEfectiva<B extends Boca, T extends { id: string; nombre: string }>(bocas: B[], tareas: T[]): B[] {
  return bocas.map((b) => (b.tarea !== null ? b : { ...b, tarea: tareaEfectiva(b, tareas) }));
}

export type BocaEnMuro = {
  id: string;
  en: "muro";
  muroId: string;
  /** Dónde está su eje sobre el muro: 0 en un extremo, 1 en el otro. */
  t: number;
  /** De qué cara del muro: 1 o -1, sobre la normal (a→b girada un cuarto). */
  lado: 1 | -1;
  /** A qué altura del piso terminado está el eje de la caja, en metros. */
  altura: number;
  caja: Caja;
  /** Qué es, como se dibuja: toma, llave, aplique… */
  simbolo: Simbolo;
  /** La tarea del catálogo, por id: el armado. Null: a definir. */
  tarea: string | null;
};

export type Centro = {
  id: string;
  en: "techo";
  /** En píxeles del plano, como todo lo dibujado. */
  p: Punto;
  /** Qué es: la boca de iluminación de techo, una de piso, un LED… La de
   *  piso va al piso terminado; las demás, al cielorraso. */
  simbolo: Simbolo;
  tarea: string | null;
};

export type Boca = BocaEnMuro | Centro;

export type Electricidad = { bocas: Boca[] };

export const ELECTRICIDAD_VACIA: Electricidad = { bocas: [] };

const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * Lee la electricidad guardada. Una boca rota se pierde y el resto abre; una
 * boca en muro cuyo muro ya no está, también: sin muro no está en ningún lado.
 */
export function leerElectricidad(valor: unknown, idsDeMuros: Set<string>): Electricidad {
  if (typeof valor !== "object" || valor === null) return ELECTRICIDAD_VACIA;
  const crudas = (valor as Record<string, unknown>).bocas;
  const bocas: Boca[] = [];
  for (const cruda of Array.isArray(crudas) ? crudas : []) {
    if (typeof cruda !== "object" || cruda === null) continue;
    const r = cruda as Record<string, unknown>;
    if (typeof r.id !== "string") continue;
    const tarea = typeof r.tarea === "string" && r.tarea !== "" ? r.tarea : null;
    const en = r.en === "techo" ? "techo" : "muro";
    const simbolo = simbolosDe(en).find((s) => s.valor === r.simbolo)?.valor ?? (en === "muro" ? "caja" : "techo");
    if (r.en === "techo") {
      const p = r.p as Record<string, unknown> | null | undefined;
      const x = numero(p?.x);
      const y = numero(p?.y);
      if (x === null || y === null) continue;
      bocas.push({ id: r.id, en: "techo", p: { x, y }, simbolo, tarea });
      continue;
    }
    const t = numero(r.t);
    const altura = numero(r.altura);
    if (typeof r.muroId !== "string" || !idsDeMuros.has(r.muroId) || t === null) continue;
    bocas.push({
      id: r.id,
      en: "muro",
      muroId: r.muroId,
      t: Math.min(1, Math.max(0, t)),
      lado: r.lado === -1 ? -1 : 1,
      altura: altura !== null && altura >= 0 ? altura : ALTURA_INICIAL,
      caja: CAJAS.find((c) => c.valor === r.caja)?.valor ?? "rectangular",
      simbolo,
      tarea,
    });
  }
  return { bocas };
}

/** La caja de una boca, con sus medidas. */
export function cajaDe(boca: Pick<BocaEnMuro, "caja">) {
  return CAJAS.find((c) => c.valor === boca.caja) ?? CAJAS[0];
}

/**
 * Dónde está una boca en muro sobre el plano: el punto de la cara de su muro.
 *
 * `ejeA`/`ejeB` son el eje del **cuerpo** del muro —no la línea marcada, que
 * con una cara de referencia queda corrida— y `grosor` su espesor, todo en
 * píxeles del plano. Es donde se colocan las aberturas, así una boca al lado
 * de una puerta queda sobre la misma línea.
 */
export function puntoDeBoca(
  boca: Pick<BocaEnMuro, "t" | "lado">,
  ejeA: Punto,
  ejeB: Punto,
  grosor: number
): { punto: Punto; normal: Punto; direccion: Punto } {
  const dx = ejeB.x - ejeA.x;
  const dy = ejeB.y - ejeA.y;
  const largo = Math.hypot(dx, dy) || 1;
  const direccion = { x: dx / largo, y: dy / largo };
  // La misma normal que las aberturas: a→b girada un cuarto.
  const normal = { x: -direccion.y * boca.lado, y: direccion.x * boca.lado };
  const sobreEje = { x: ejeA.x + dx * boca.t, y: ejeA.y + dy * boca.t };
  return {
    punto: { x: sobreEje.x + normal.x * (grosor / 2), y: sobreEje.y + normal.y * (grosor / 2) },
    normal,
    direccion,
  };
}

/** Las bocas de una tarea en una planta. */
export type BocasDeTarea = {
  /** Null: las que no tienen tarea, a definir. */
  tarea: string | null;
  enMuro: number;
  centros: number;
  total: number;
};

/**
 * Cuántas bocas hay de cada tarea, las de tarea primero en el orden en que
 * aparecen y las "a definir" al final. Es lo que muestra Medidas y lo que se
 * pasa al cómputo: por unidad, una cada una.
 */
export function contarBocas(bocas: Boca[]): BocasDeTarea[] {
  const porTarea = new Map<string | null, BocasDeTarea>();
  for (const b of bocas) {
    const ya = porTarea.get(b.tarea) ?? { tarea: b.tarea, enMuro: 0, centros: 0, total: 0 };
    if (b.en === "muro") ya.enMuro += 1;
    else ya.centros += 1;
    ya.total += 1;
    porTarea.set(b.tarea, ya);
  }
  const lista = Array.from(porTarea.values());
  return [...lista.filter((g) => g.tarea !== null), ...lista.filter((g) => g.tarea === null)];
}

/**
 * Las tareas que puede llevar una boca: las del rubro Instalación Eléctrica
 * que se cotizan por unidad. Si no hay ninguna así, todas las del rubro: mejor
 * mostrar de más que un desplegable vacío.
 */
export function tareasDeBoca<T extends { rubro: string; unidad: string }>(tareas: T[]): T[] {
  const delRubro = tareas.filter((t) => /el[eé]ctric/i.test(t.rubro));
  const porUnidad = delRubro.filter((t) => esPorUnidad(t.unidad));
  return porUnidad.length > 0 ? porUnidad : delRubro;
}

/** Cómo se nombra una cantidad de bocas: "1 boca", "12 bocas". */
export function nBocas(n: number) {
  return `${n} ${n === 1 ? "boca" : "bocas"}`;
}
