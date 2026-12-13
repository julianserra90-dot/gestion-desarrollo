/**
 * La electricidad de una planta: las bocas, para computarlas rápido.
 *
 * No es el proyecto de la instalación —no hay circuitos, ni tablero, ni
 * cañerías—: es contar cuántas bocas de cada clase lleva cada piso y qué lleva
 * cada una. Se dibuja sobre el mismo plano, en su propio modo del editor.
 *
 * **La tarea es lo que se cotiza; el armado lo dice la caja.** Cada boca
 * cuenta en una tarea del catálogo —"Toma de electricidad", "Boca de
 * electricidad"—, la que se le eligió o la de su símbolo. Lo que lleva cada
 * caja —la caja misma, el bastidor, los módulos y la tapa, línea Cambre— lo
 * dice la caja, con sus `modulos` (decidido con el usuario, 02/12/2026: una
 * TUG en mignon y otra doble en rectangular son la misma tarea y no llevan lo
 * mismo). Al pasar al cómputo esas piezas reemplazan las del armado en el
 * desglose de la tarea (`armadoPorTarea`); el resto de su composición —caño,
 * cable, mano de obra— queda como está. Una boca **sin tarea** es una que
 * todavía no se sabe qué va a ser —un chicote que se resuelve después—: se
 * cuenta aparte, como "a definir".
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
 *
 * `sistema` dice de qué instalación es, y con eso con qué herramienta se pone
 * y de qué color se dibuja (pedido del usuario, 13/12/2026): la de fuerza y
 * luz con Caja en muro y Centro; las corrientes débiles —portero, timbre,
 * campanilla, TV, datos—, en verde, con la suya, en el muro o en el
 * cielorraso; los tableros, en rojo, con la suya.
 */
export const SIMBOLOS = [
  { valor: "tug", sistema: "fuerza", nombre: "Toma de uso general · 10 A", corto: "TUG", donde: ["muro"], altura: 0.3, claves: /toma(?!.*(especial|20|tv|datos))|tomacorriente(?!.*(especial|20))/i },
  { valor: "tue", sistema: "fuerza", nombre: "Toma de uso especial · 20 A", corto: "TUE", donde: ["muro"], altura: 0.3, claves: /especial|20 ?a/i },
  { valor: "llave", sistema: "fuerza", nombre: "Llave de 1 efecto", corto: "1 ef.", donde: ["muro"], altura: 1.1, claves: /(llave|tecla|interruptor|punto).*\b(1|un|simple)\b/i },
  { valor: "llave2", sistema: "fuerza", nombre: "Llave de 2 efectos", corto: "2 ef.", donde: ["muro"], altura: 1.1, claves: /(llave|tecla|interruptor|punto).*\b(2|dos|doble)\b/i },
  { valor: "llave3", sistema: "fuerza", nombre: "Llave de 3 efectos", corto: "3 ef.", donde: ["muro"], altura: 1.1, claves: /(llave|tecla|interruptor|punto).*\b(3|tres|triple)\b/i },
  { valor: "combinacion", sistema: "fuerza", nombre: "Llave de combinación", corto: "Comb.", donde: ["muro"], altura: 1.1, claves: /combinaci/i },
  { valor: "sensor", sistema: "fuerza", nombre: "Sensor de movimiento", corto: "Sensor", donde: ["muro", "techo"], altura: 2.2, claves: /sensor/i },
  { valor: "aplique", sistema: "fuerza", nombre: "Boca de iluminación de pared", corto: "Aplique", donde: ["muro"], altura: 2.2, claves: /aplique|ilumin.*pared/i },
  { valor: "techo", sistema: "fuerza", nombre: "Boca de iluminación de techo", corto: "Techo", donde: ["techo"], altura: 0, claves: /centro|ilumin.*techo/i },
  { valor: "piso", sistema: "fuerza", nombre: "Boca de iluminación de piso", corto: "Piso", donde: ["techo"], altura: 0, claves: /ilumin.*piso|embutid.*piso/i },
  { valor: "led", sistema: "fuerza", nombre: "Iluminación LED", corto: "LED", donde: ["techo"], altura: 0, claves: /led/i },
  { valor: "pulsador", sistema: "fuerza", nombre: "Pulsador", corto: "Puls.", donde: ["muro"], altura: 1.2, claves: /pulsador(?!.*timbre)/i },
  { valor: "extractor", sistema: "fuerza", nombre: "Extractor de baño", corto: "Extr.", donde: ["muro", "techo"], altura: 2.2, claves: /extractor/i },
  { valor: "caja", sistema: "fuerza", nombre: "Caja o chicote", corto: "Caja", donde: ["muro"], altura: ALTURA_INICIAL, claves: /chicote/i },
  { valor: "portero", sistema: "debiles", nombre: "Portero eléctrico", corto: "Portero", donde: ["muro"], altura: 1.4, claves: /portero/i },
  { valor: "timbre", sistema: "debiles", nombre: "Pulsador de timbre", corto: "Timbre", donde: ["muro"], altura: 1.2, claves: /timbre/i },
  { valor: "campanilla", sistema: "debiles", nombre: "Campanilla", corto: "Campanilla", donde: ["muro", "techo"], altura: 2.2, claves: /campanilla/i },
  { valor: "tv", sistema: "debiles", nombre: "Toma de TV", corto: "TV", donde: ["muro"], altura: 0.3, claves: /\btv\b|televisi|coaxil/i },
  { valor: "datos", sistema: "debiles", nombre: "Toma de datos", corto: "Datos", donde: ["muro"], altura: 0.3, claves: /datos|rj ?45/i },
  { valor: "tableroPrincipal", sistema: "tablero", nombre: "Tablero principal", corto: "TP", donde: ["muro"], altura: 1.4, claves: /tablero(?!.*seccional)/i },
  { valor: "tablero", sistema: "tablero", nombre: "Tablero seccional", corto: "TS", donde: ["muro"], altura: 1.4, claves: /tablero(?!.*principal)/i },
] as const satisfies readonly {
  valor: string;
  sistema: Sistema;
  nombre: string;
  corto: string;
  donde: readonly ("muro" | "techo")[];
  altura: number;
  claves: RegExp;
}[];

export type Simbolo = (typeof SIMBOLOS)[number]["valor"];

/** De qué instalación es una boca: con qué herramienta se pone y de qué
 *  color se dibuja. */
export type Sistema = "fuerza" | "debiles" | "tablero";

export const SISTEMAS = [
  { valor: "fuerza", nombre: "Fuerza y luz", color: "#e8401c" },
  { valor: "debiles", nombre: "Corrientes débiles", color: "#15803d" },
  { valor: "tablero", nombre: "Tablero", color: "#b3121b" },
] as const satisfies readonly { valor: Sistema; nombre: string; color: string }[];

/** La instalación de un símbolo. */
export function sistemaDe(simbolo: Simbolo): Sistema {
  return simboloDe(simbolo).sistema;
}

/** El color con que se dibuja una boca de ese símbolo. */
export function colorDeSimbolo(simbolo: Simbolo): string {
  const sistema = sistemaDe(simbolo);
  return SISTEMAS.find((s) => s.valor === sistema)?.color ?? SISTEMAS[0].color;
}

/** Con qué sale una boca de cada clase si no dice nada. */
export const SIMBOLO_INICIAL = { muro: "tug", techo: "techo" } as const satisfies Record<"muro" | "techo", Simbolo>;

/** Con qué sale la primera boca de cada herramienta. */
export const SIMBOLO_DE_SISTEMA = { fuerza: "tug", debiles: "portero", tablero: "tablero" } as const satisfies Record<
  Sistema,
  Simbolo
>;

/** Los símbolos que puede llevar una boca de esa clase —en muro, en el
 *  techo, o cualquiera con null—, de esa instalación si se dice, en el orden
 *  de las referencias. */
export function simbolosDe(en: "muro" | "techo" | null, sistema?: Sistema) {
  return SIMBOLOS.filter(
    (s) => (en === null || (s.donde as readonly string[]).includes(en)) && (sistema === undefined || s.sistema === sistema)
  );
}

/** Si el símbolo puede ir en el muro, en el techo. */
export function vaEn(simbolo: Simbolo, en: "muro" | "techo") {
  return (simboloDe(simbolo).donde as readonly string[]).includes(en);
}

/** Si el símbolo es de un tablero: no lleva caja ni armado Cambre, lleva su
 *  gabinete. */
export function esTablero(simbolo: Simbolo) {
  return sistemaDe(simbolo) === "tablero";
}

// ---- El gabinete de un tablero ---------------------------------------------

/** Cómo va el gabinete: embutido en el muro o aplicado sobre la cara. */
export const MONTAJES = [
  { valor: "embutir", nombre: "De embutir", pieza: "de embutir" },
  { valor: "exterior", nombre: "Exterior", pieza: "exterior" },
] as const;

export type Montaje = (typeof MONTAJES)[number]["valor"];

/** Para cuántos módulos DIN —un módulo, una térmica unipolar— es el
 *  gabinete: los tamaños que se venden. */
export const MODULOS_DIN = [2, 4, 6, 8, 12, 16, 24, 36, 48] as const;

/** El tipo de tablero de cada unidad o sector (pedido del usuario,
 *  13/12/2026): su montaje y para cuántos módulos. Es el material con que se
 *  computa. */
export type Gabinete = { montaje: Montaje; modulos: number };

export const GABINETE_INICIAL: Gabinete = { montaje: "embutir", modulos: 12 };

/** El material del gabinete: "Tablero de embutir 12 módulos DIN". */
export function piezaDeGabinete(g: Gabinete) {
  const montaje = MONTAJES.find((m) => m.valor === g.montaje) ?? MONTAJES[0];
  return `Tablero ${montaje.pieza} ${g.modulos} módulos DIN`;
}

function leerGabinete(valor: unknown): Gabinete {
  const r = typeof valor === "object" && valor !== null ? (valor as Record<string, unknown>) : {};
  const montaje = MONTAJES.find((m) => m.valor === r.montaje)?.valor ?? GABINETE_INICIAL.montaje;
  const modulos = MODULOS_DIN.find((n) => n === r.modulos) ?? GABINETE_INICIAL.modulos;
  return { montaje, modulos };
}

/** Lo que mide la puerta del gabinete, en metros: filas de hasta 12 módulos
 *  de 18 mm, con su marco. Para verlo en el plano y el 3D, no para pedirlo. */
function medidasDeGabinete(g: Gabinete) {
  const filas = Math.ceil(g.modulos / 12);
  return { ancho: 0.06 + 0.018 * Math.min(12, g.modulos), alto: 0.1 + 0.125 * filas };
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
/** La tarea del catálogo que nombra al símbolo, si hay una sola: sin caer en
 *  la de una boca en general. */
export function tareaPropia<T extends { id: string; nombre: string }>(simbolo: Simbolo, tareas: T[]): string | null {
  const { claves } = simboloDe(simbolo);
  const propias = tareas.filter((t) => claves.test(t.nombre));
  return propias.length === 1 ? propias[0].id : null;
}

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
  /** Si la caja va acostada: la rectangular, con el lado largo horizontal. */
  horizontal: boolean;
  /** El color de los módulos y la tapa. */
  color: Color;
  /** Qué es, como se dibuja: toma, llave, aplique… */
  simbolo: Simbolo;
  /** Lo que va en su bastidor, en orden: dos tomas, una tecla… Cada uno
   *  ocupa sus módulos (`ocupa`). Vacío: tapa ciega, o nada si la cubre un
   *  artefacto (`armadoDe`). */
  modulos: Modulo[];
  /** La tarea del catálogo, por id: en qué se cotiza. Null: la de su símbolo. */
  tarea: string | null;
  /** El gabinete, si es un tablero; en las demás no cuenta. */
  gabinete: Gabinete;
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
    const caja = CAJAS.find((c) => c.valor === r.caja)?.valor ?? "rectangular";
    // Las dibujadas antes de los módulos salen con los de su símbolo.
    const modulos = Array.isArray(r.modulos)
      ? losQueEntran(
          r.modulos.filter((m): m is Modulo => MODULOS.some((x) => x.valor === m)),
          caja
        )
      : modulosDelSimbolo(simbolo, caja);
    bocas.push({
      id: r.id,
      en: "muro",
      muroId: r.muroId,
      t: Math.min(1, Math.max(0, t)),
      lado: r.lado === -1 ? -1 : 1,
      altura: altura !== null && altura >= 0 ? altura : ALTURA_INICIAL,
      caja,
      horizontal: r.horizontal === true,
      color: COLORES.find((c) => c.valor === r.color)?.valor ?? "blanco",
      simbolo,
      modulos,
      tarea,
      gabinete: leerGabinete(r.gabinete),
    });
  }
  return { bocas };
}

/** La caja de una boca, con sus medidas: acostada, el ancho y el alto se
 *  cambian. La de un tablero es su gabinete. */
export function cajaDe(
  boca: Pick<BocaEnMuro, "caja"> & { horizontal?: boolean; simbolo?: Simbolo; gabinete?: Gabinete }
): { nombre: string; ancho: number; alto: number } {
  if (boca.simbolo && esTablero(boca.simbolo)) {
    const g = boca.gabinete ?? GABINETE_INICIAL;
    return { nombre: piezaDeGabinete(g), ...medidasDeGabinete(g) };
  }
  const caja = CAJAS.find((c) => c.valor === boca.caja) ?? CAJAS[0];
  return boca.horizontal ? { ...caja, ancho: caja.alto, alto: caja.ancho } : caja;
}

// ---- El armado: lo que lleva cada caja, línea Cambre -------------------------

/** El color de los módulos y la tapa, como los vende Cambre. Va en el nombre
 *  de cada uno: el material blanco y el gris son dos. */
export const COLORES = [
  { valor: "blanco", nombre: "Blanco", el: "blanco", la: "blanca", muestra: "#ffffff" },
  { valor: "gris", nombre: "Gris", el: "gris", la: "gris", muestra: "#a7abb1" },
] as const;

export type Color = (typeof COLORES)[number]["valor"];

export function colorDe(valor: Color) {
  return COLORES.find((c) => c.valor === valor) ?? COLORES[0];
}

/**
 * Lo que puede ir en el bastidor de una caja, línea Siglo XXII. `ocupa` es
 * cuántos módulos del bastidor toma (pedido del usuario, 13/12/2026: una TUG
 * con un toma doble lleva la tapa de 4 módulos): una tecla, uno; un toma, dos;
 * un toma doble, los cuatro. `pieza` es el material del catálogo con que se
 * computa, sin el color (`piezaDeModulo`).
 */
export const MODULOS = [
  { valor: "toma", nombre: "Toma 10 A", corto: "Toma 10 A", ocupa: 2, pieza: "Módulo tomacorriente 10 A Cambre" },
  {
    valor: "tomaDoble",
    nombre: "Toma doble 10 A",
    corto: "Toma doble",
    ocupa: 4,
    pieza: "Módulo tomacorriente doble 10 A Cambre",
  },
  { valor: "toma20", nombre: "Toma 20 A", corto: "Toma 20 A", ocupa: 2, pieza: "Módulo tomacorriente 20 A Cambre" },
  { valor: "tecla", nombre: "Tecla de un punto", corto: "Tecla", ocupa: 1, pieza: "Módulo tecla de un punto Cambre" },
  {
    valor: "combinacion",
    nombre: "Tecla de combinación",
    corto: "Combinación",
    ocupa: 1,
    pieza: "Módulo tecla de combinación Cambre",
  },
  { valor: "pulsador", nombre: "Pulsador", corto: "Pulsador", ocupa: 1, pieza: "Módulo pulsador Cambre" },
  { valor: "tv", nombre: "Toma de TV", corto: "TV", ocupa: 1, pieza: "Módulo toma de TV Cambre" },
  { valor: "datos", nombre: "Toma de datos", corto: "Datos", ocupa: 1, pieza: "Módulo toma de datos RJ45 Cambre" },
] as const;

export type Modulo = (typeof MODULOS)[number]["valor"];

/** Cuántos módulos tiene el bastidor de cada caja: el de la rectangular,
 *  cuatro; el mignon, dos. */
export const LUGARES: Record<Caja, number> = { rectangular: 4, mignon: 2 };

/** Cuántos módulos del bastidor toman. */
export function ocupados(modulos: readonly Modulo[]): number {
  return modulos.reduce((s, m) => s + moduloDe(m).ocupa, 0);
}

/** Si a lo que ya lleva la caja le entra uno más. */
export function entra(modulos: readonly Modulo[], nuevo: Modulo, caja: Caja): boolean {
  return ocupados(modulos) + moduloDe(nuevo).ocupa <= LUGARES[caja];
}

/** Los que entran en el bastidor de la caja, en orden: los que no, quedan
 *  afuera (al pasar a una caja más chica). */
export function losQueEntran(modulos: readonly Modulo[], caja: Caja): Modulo[] {
  const quedan: Modulo[] = [];
  for (const m of modulos) if (entra(quedan, m, caja)) quedan.push(m);
  return quedan;
}

/** Con qué módulos sale cada símbolo. Los que no están no llevan: los cubre
 *  su artefacto, o son una caja de paso. */
const MODULOS_DEL_SIMBOLO: Partial<Record<Simbolo, Modulo[]>> = {
  tug: ["toma"],
  tue: ["toma20"],
  llave: ["tecla"],
  llave2: ["tecla", "tecla"],
  llave3: ["tecla", "tecla", "tecla"],
  combinacion: ["combinacion"],
  pulsador: ["pulsador"],
  timbre: ["pulsador"],
  tv: ["tv"],
  datos: ["datos"],
};

/** Los módulos con que sale una caja de ese símbolo, los que le entran. */
export function modulosDelSimbolo(simbolo: Simbolo, caja: Caja): Modulo[] {
  return losQueEntran(MODULOS_DEL_SIMBOLO[simbolo] ?? [], caja);
}

export function moduloDe(valor: Modulo) {
  return MODULOS.find((m) => m.valor === valor) ?? MODULOS[0];
}

/** Los símbolos que salen de lo armado: tomas, llaves y pulsador. */
const SIMBOLOS_DEL_ARMADO: readonly Simbolo[] = ["tug", "tue", "llave", "llave2", "llave3", "combinacion", "pulsador", "caja"];

/**
 * Qué es una caja por lo que lleva su tapa (pedido del usuario, 13/12/2026:
 * "armar lo que dice que es desde el gráfico de los módulos"): sólo teclas,
 * la llave de tantos efectos —la de combinación sola, la suya—; sólo tomas,
 * la TUG, o la TUE si hay una de 20 A; sólo pulsadores, el pulsador. Si
 * mezcla —una toma con una tecla— o lleva otra cosa (TV, datos), o la caja
 * es de otra cosa (un aplique, un sensor), null: queda lo que era.
 */
export function simboloDelArmado(modulos: readonly Modulo[], actual: Simbolo): Simbolo | null {
  if (modulos.length === 0 || !SIMBOLOS_DEL_ARMADO.includes(actual)) return null;
  const todas = (valores: readonly Modulo[]) => modulos.every((m) => valores.includes(m));
  if (todas(["tecla", "combinacion"])) {
    if (modulos.length === 1) return modulos[0] === "combinacion" ? "combinacion" : "llave";
    return modulos.length === 2 ? "llave2" : "llave3";
  }
  if (todas(["toma", "tomaDoble", "toma20"])) return modulos.includes("toma20") ? "tue" : "tug";
  if (todas(["pulsador"])) return "pulsador";
  return null;
}

/** Cómo se nombra una caja: el nombre de su símbolo y, si es una llave con
 *  teclas de combinación entre otras, cuántas. */
export function nombreDeBoca(boca: { simbolo: Simbolo; modulos?: readonly Modulo[] }): string {
  const nombre = simboloDe(boca.simbolo).nombre;
  const combinaciones = (boca.modulos ?? []).filter((m) => m === "combinacion").length;
  if (!["llave2", "llave3"].includes(boca.simbolo) || combinaciones === 0) return nombre;
  return `${nombre} · ${combinaciones === 1 ? "1 de combinación" : `${combinaciones} de combinación`}`;
}

/** Los símbolos cuya caja tapa un artefacto —el aplique, el extractor—: sin
 *  módulos no llevan tapa ciega. */
const LO_TAPA_UN_ARTEFACTO: readonly Simbolo[] = ["aplique", "sensor", "campanilla", "extractor", "portero"];

/** Si la caja se arma con módulos Cambre: no el tablero, que lleva su
 *  gabinete, ni el portero ni la campanilla, que son el artefacto. */
export function llevaArmado(simbolo: Simbolo) {
  return !esTablero(simbolo) && simbolo !== "portero" && simbolo !== "campanilla";
}

const modulosEn = (n: number) => `${n} ${n === 1 ? "módulo" : "módulos"}`;

/** Los nombres de las piezas, como materiales del catálogo. Los módulos y
 *  las tapas, con su color: "Tapa Cambre 4 módulos blanca". */
const PIEZA = {
  caja: { rectangular: "Caja rectangular", mignon: "Caja mignon" } satisfies Record<Caja, string>,
  octogonal: "Caja octogonal",
  bastidor: {
    rectangular: "Bastidor Cambre para caja rectangular",
    mignon: "Bastidor mignon Cambre",
  } satisfies Record<Caja, string>,
  modulo: (m: Modulo, color: Color) => `${moduloDe(m).pieza} ${colorDe(color).el}`,
  tapa: (caja: Caja, n: number, color: Color) =>
    `${caja === "mignon" ? "Tapa mignon Cambre" : "Tapa Cambre"} ${modulosEn(n)} ${colorDe(color).la}`,
  ciega: (caja: Caja, color: Color) =>
    `${caja === "mignon" ? "Tapa ciega mignon Cambre" : "Tapa ciega Cambre"} ${colorDe(color).la}`,
};

/** Los nombres de antes del color y de los cuatro módulos: siguen siendo del
 *  armado, para que al pasar al cómputo se reemplacen y no queden repetidos. */
const PIEZAS_DE_ANTES = [
  ...MODULOS.map((m) => m.pieza),
  ...[1, 2, 3].map((n) => `Tapa Cambre ${modulosEn(n)}`),
  ...[1, 2].map((n) => `Tapa mignon Cambre ${modulosEn(n)}`),
  "Tapa ciega Cambre",
  "Tapa ciega mignon Cambre",
];

/**
 * Todas las piezas que puede llevar un armado, en el orden en que van en el
 * desglose: cajas, bastidores, módulos, tapas. Es también cómo se reconoce,
 * en el desglose de una tarea, lo que es del armado y se rehace al pasar.
 */
export const PIEZAS_DE_ARMADO: readonly string[] = [
  PIEZA.caja.rectangular,
  PIEZA.caja.mignon,
  PIEZA.octogonal,
  PIEZA.bastidor.rectangular,
  PIEZA.bastidor.mignon,
  ...COLORES.flatMap((c) => MODULOS.map((m) => PIEZA.modulo(m.valor, c.valor))),
  ...COLORES.flatMap((c) => [1, 2, 3, 4].map((n) => PIEZA.tapa("rectangular", n, c.valor))),
  ...COLORES.flatMap((c) => [1, 2].map((n) => PIEZA.tapa("mignon", n, c.valor))),
  ...COLORES.flatMap((c) => [PIEZA.ciega("rectangular", c.valor), PIEZA.ciega("mignon", c.valor)]),
  ...MONTAJES.flatMap((m) => MODULOS_DIN.map((n) => piezaDeGabinete({ montaje: m.valor, modulos: n }))),
  ...PIEZAS_DE_ANTES,
];

/**
 * Lo que lleva una boca, pieza por pieza (repetidas: dos tomas son dos
 * módulos). Un centro, su caja octogonal —lo demás es el artefacto—. Una caja
 * en muro: la caja; con módulos, su bastidor, los módulos y la tapa de esa
 * cantidad; sin módulos, la tapa ciega, salvo que la cubra un artefacto. Un
 * tablero no lleva nada de esto: lleva su gabinete.
 */
export function armadoDe(boca: Boca): string[] {
  if (boca.en === "techo") return [PIEZA.octogonal];
  if (esTablero(boca.simbolo)) return [piezaDeGabinete(boca.gabinete)];
  const piezas: string[] = [PIEZA.caja[boca.caja]];
  if (boca.modulos.length > 0) {
    // La tapa, de los módulos que se ocupan: un toma, la de 2; un toma doble,
    // la de 4.
    piezas.push(PIEZA.bastidor[boca.caja]);
    for (const m of boca.modulos) piezas.push(PIEZA.modulo(m, boca.color));
    piezas.push(PIEZA.tapa(boca.caja, Math.min(LUGARES[boca.caja], ocupados(boca.modulos)), boca.color));
  } else if (!LO_TAPA_UN_ARTEFACTO.includes(boca.simbolo)) {
    piezas.push(PIEZA.ciega(boca.caja, boca.color));
  }
  return piezas;
}

/** El armado de las bocas de una tarea: cuántas son y cuántas piezas suman. */
export type ArmadoDeTarea = {
  tarea: string;
  bocas: number;
  /** Cuántas de cada pieza, en el orden de `PIEZAS_DE_ARMADO`. */
  piezas: { nombre: string; cantidad: number }[];
};

/**
 * Suma el armado de las bocas por tarea, `unidades` veces (los pisos que es
 * la planta), sobre lo que ya traiga `acumulado`. Las bocas sin tarea no
 * entran: no hay dónde ponerlas.
 */
export function sumarArmados(
  bocas: Boca[],
  unidades: number,
  acumulado: Map<string, { bocas: number; piezas: Map<string, number> }>
) {
  for (const b of bocas) {
    if (b.tarea === null) continue;
    const ya = acumulado.get(b.tarea) ?? { bocas: 0, piezas: new Map<string, number>() };
    ya.bocas += unidades;
    for (const p of armadoDe(b)) ya.piezas.set(p, (ya.piezas.get(p) ?? 0) + unidades);
    acumulado.set(b.tarea, ya);
  }
  return acumulado;
}

/** Lo sumado, como lista: las piezas en su orden. */
export function armadosEnLista(acumulado: Map<string, { bocas: number; piezas: Map<string, number> }>): ArmadoDeTarea[] {
  return Array.from(acumulado, ([tarea, a]) => ({
    tarea,
    bocas: a.bocas,
    piezas: PIEZAS_DE_ARMADO.filter((p) => a.piezas.has(p)).map((nombre) => ({ nombre, cantidad: a.piezas.get(nombre)! })),
  }));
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

// ---- Las cotas de un centro ---------------------------------------------------

/** Dónde corta el rayo que sale de `p` hacia `dir` al tramo a–b: cuánto
 *  avanza hasta ahí, o null si no lo corta. */
function cruceDeRayo(p: Punto, dir: Punto, a: Punto, b: Punto): number | null {
  const e = { x: b.x - a.x, y: b.y - a.y };
  const det = dir.x * e.y - dir.y * e.x;
  if (Math.abs(det) < 1e-9) return null;
  const w = { x: a.x - p.x, y: a.y - p.y };
  const s = (w.x * e.y - w.y * e.x) / det;
  const t = (w.x * dir.y - w.y * dir.x) / det;
  return s > 1e-6 && t >= -1e-6 && t <= 1 + 1e-6 ? s : null;
}

/**
 * Hasta qué cara de muro llega un centro en cada una de las cuatro
 * direcciones, para acotarlo como en un plano (pedido del usuario,
 * 13/12/2026: "no detecta las cotas desde las paredes para poder ubicar los
 * centros"). Las direcciones son las del muro más cercano —así en un ambiente
 * girado las cotas van derechas con sus paredes—. Las que no llegan a ningún
 * muro no están.
 */
export function cortesDeCentro(p: Punto, caras: { a: Punto; b: Punto }[]): { direccion: Punto; hasta: Punto }[] {
  let cercana: { a: Punto; b: Punto } | null = null;
  let menor = Infinity;
  for (const c of caras) {
    const e = { x: c.b.x - c.a.x, y: c.b.y - c.a.y };
    const largo2 = e.x * e.x + e.y * e.y;
    if (!(largo2 > 0)) continue;
    const t = Math.min(1, Math.max(0, ((p.x - c.a.x) * e.x + (p.y - c.a.y) * e.y) / largo2));
    const d = Math.hypot(c.a.x + e.x * t - p.x, c.a.y + e.y * t - p.y);
    if (d < menor) {
      menor = d;
      cercana = c;
    }
  }
  if (!cercana) return [];
  const largo = Math.hypot(cercana.b.x - cercana.a.x, cercana.b.y - cercana.a.y);
  const d = { x: (cercana.b.x - cercana.a.x) / largo, y: (cercana.b.y - cercana.a.y) / largo };
  const direcciones = [d, { x: -d.x, y: -d.y }, { x: -d.y, y: d.x }, { x: d.y, y: -d.x }];
  const salida: { direccion: Punto; hasta: Punto }[] = [];
  for (const dir of direcciones) {
    let s = Infinity;
    for (const c of caras) {
      const k = cruceDeRayo(p, dir, c.a, c.b);
      if (k !== null && k < s) s = k;
    }
    if (Number.isFinite(s)) salida.push({ direccion: dir, hasta: { x: p.x + dir.x * s, y: p.y + dir.y * s } });
  }
  return salida;
}
