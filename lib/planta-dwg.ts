/**
 * Un DWG o un DXF como plano de base de una planta.
 *
 * El archivo se lee en el navegador (`lib/leer-cad.ts`, con libredwg en
 * WebAssembly) y acá se aplana: todo lo del espacio modelo —líneas,
 * polilíneas, arcos, círculos, elipses, splines y los bloques con su
 * inserción— queda en segmentos rectos, cada uno con su capa. Los arcos se
 * aproximan con tramos cortos; sus puntos intermedios no son esquinas.
 *
 * De ahí salen dos cosas, las dos en píxeles de la imagen de la planta:
 *
 * - **La imagen**, dibujada acá mismo en un lienzo, igual que la página de un
 *   PDF. Todo lo que ya trabaja sobre la imagen —calcar, girar, el 3D— sigue
 *   igual.
 * - **El fondo vectorial** (`FondoCad`): los segmentos y las esquinas de verdad
 *   —puntas, vértices y cruces—, para que el imán del editor se pegue a las
 *   líneas del archivo y no a ojo sobre la imagen. Se guarda aparte del dibujo
 *   (un JSON en Drive): son decenas de miles de números que no cambian, y el
 *   dibujo se vuelve a guardar en cada cambio.
 *
 * La escala no se marca: como la imagen la arma la app, se sabe cuántos
 * píxeles mide cada unidad del archivo. Lo único que hay que saber es si esa
 * unidad es el metro, el centímetro o el milímetro, y eso el archivo lo dice
 * mal seguido (INSUNITS en mm con el dibujo en metros): se propone por el
 * tamaño de lo elegido y se confirma a mano (`unidadProbable`).
 *
 * Los textos van sólo a la imagen: no son líneas a las que pegarse. Las cotas
 * y los rayados no van a ningún lado: ensucian el imán y la imagen ya los
 * tiene el PDF del proyecto si hacen falta.
 */

import { girarLibre, marcoGirado, type Escala, type Punto } from "@/lib/planta-dibujo";

/** Un rectángulo en las unidades del archivo, con la Y para arriba. */
export type Caja = { minX: number; minY: number; maxX: number; maxY: number };

export type TextoCad = {
  x: number;
  y: number;
  /** Alto de la letra, en unidades del archivo. */
  alto: number;
  /** En radianes, contra reloj, como en el archivo. */
  giro: number;
  /** Renglones: el \P de un MTEXT parte. */
  renglones: string[];
  /** Dónde está el punto respecto del texto: 0 izquierda, 1 centro, 2 derecha. */
  horizontal: 0 | 1 | 2;
  /** 0 base, 1 abajo, 2 medio, 3 arriba. */
  vertical: 0 | 1 | 2 | 3;
  capa: number;
};

/** El archivo ya aplanado, en sus unidades. */
export type DibujoCad = {
  capas: { nombre: string; prendida: boolean; segmentos: number }[];
  /** x1, y1, x2, y2 de cada segmento, de corrido. */
  segmentos: Float64Array;
  capaDeSegmento: Uint16Array;
  /** x, y de cada esquina de verdad: puntas de líneas y arcos, vértices de
   *  polilíneas, centros de círculos. */
  puntos: Float64Array;
  capaDePunto: Uint16Array;
  textos: TextoCad[];
  /** Lo que el archivo dice que es su unidad; null si no dice o es otra. */
  unidadDelArchivo: Unidad | null;
  /** Lo que ocupa todo; null si no hay nada. */
  caja: Caja | null;
  /** Si se cortó por tener demasiadas líneas. */
  recortado: boolean;
};

export const UNIDADES = [
  { valor: "m", nombre: "Metros", metros: 1 },
  { valor: "cm", nombre: "Centímetros", metros: 0.01 },
  { valor: "mm", nombre: "Milímetros", metros: 0.001 },
] as const;

export type Unidad = (typeof UNIDADES)[number]["valor"];

export function metrosDeUnidad(u: Unidad): number {
  return UNIDADES.find((x) => x.valor === u)?.metros ?? 1;
}

/** Más que esto no entra: un archivo así es un plano de manzana, no una planta. */
const MAXIMO_DE_SEGMENTOS = 600_000;
/** Cuánto se abre un arco por tramo: 7,5°. */
const PASO_DE_ARCO = Math.PI / 24;
/** Bloques dentro de bloques: más hondo que esto es un bloque que se nombra a sí mismo. */
const PROFUNDIDAD_DE_BLOQUES = 12;

// ---------------------------------------------------------------------------
// Lectura defensiva de lo que arma libredwg: un objeto cualquiera.

type Crudo = Record<string, unknown>;

function obj(v: unknown): Crudo | null {
  return typeof v === "object" && v !== null ? (v as Crudo) : null;
}
function num(v: unknown, siNo = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : siNo;
}
function pt(v: unknown): Punto | null {
  const o = obj(v);
  if (!o) return null;
  const x = o.x;
  const y = o.y;
  return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y)
    ? { x, y }
    : null;
}
function lista(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

// ---------------------------------------------------------------------------
// Transformaciones: [a, b, c, d, e, f] lleva (x, y) a (a·x + c·y + e, b·x + d·y + f).

type Matriz = readonly [number, number, number, number, number, number];

const IDENTIDAD: Matriz = [1, 0, 0, 1, 0, 0];
/** El sistema propio de una entidad con la normal para abajo: la X al revés. */
const ESPEJO_X: Matriz = [-1, 0, 0, 1, 0, 0];

/** Primero `n`, después `m`. */
function componer(m: Matriz, n: Matriz): Matriz {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function aplicar(m: Matriz, x: number, y: number): Punto {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

/** Cuánto agranda la matriz, en promedio: para el alto de los textos. */
function escalaDe(m: Matriz): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
}

/** La entidad se dibuja en su propio sistema si su normal mira para abajo. */
function conNormal(m: Matriz, e: Crudo): Matriz {
  const normal = obj(e.extrusionDirection) ?? obj(e.normal);
  return normal && num(normal.z, 1) < 0 ? componer(m, ESPEJO_X) : m;
}

// ---------------------------------------------------------------------------
// Curvas en tramos.

function arco(cx: number, cy: number, r: number, desde: number, barrido: number): Punto[] {
  const pasos = Math.max(2, Math.ceil(Math.abs(barrido) / PASO_DE_ARCO));
  const puntos: Punto[] = [];
  for (let i = 0; i <= pasos; i++) {
    const t = desde + (barrido * i) / pasos;
    puntos.push({ x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) });
  }
  return puntos;
}

/**
 * El tramo de una polilínea con comba (`bulge`): la tangente de un cuarto del
 * ángulo del arco, positiva contra reloj. Sin comba, la recta.
 */
function tramoConComba(p: Punto, q: Punto, comba: number): Punto[] {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const cuerda = Math.hypot(dx, dy);
  if (Math.abs(comba) < 1e-9 || !(cuerda > 0)) return [p, q];
  const barrido = 4 * Math.atan(comba);
  // El centro, sobre la mediatriz de la cuerda, a la izquierda si la comba es
  // positiva.
  const d = (cuerda * (1 - comba * comba)) / (4 * comba);
  const cx = (p.x + q.x) / 2 - (dy / cuerda) * d;
  const cy = (p.y + q.y) / 2 + (dx / cuerda) * d;
  const r = Math.hypot(p.x - cx, p.y - cy);
  const puntos = arco(cx, cy, r, Math.atan2(p.y - cy, p.x - cx), barrido);
  // Las puntas exactas: que el cierre no dependa del redondeo del arco.
  puntos[0] = p;
  puntos[puntos.length - 1] = q;
  return puntos;
}

/** Una spline por sus nodos (de Boor), con pesos si es racional. */
function spline(control: Punto[], nodos: number[], grado: number, pesos: number[] | null): Punto[] {
  const n = control.length;
  if (n < 2 || nodos.length !== n + grado + 1 || grado < 1) return control;
  const desde = nodos[grado];
  const hasta = nodos[n];
  if (!(hasta > desde)) return control;
  const muestras = Math.min(400, Math.max(16, n * 8));
  const puntos: Punto[] = [];
  for (let i = 0; i <= muestras; i++) {
    const t = i === muestras ? hasta - 1e-12 : desde + ((hasta - desde) * i) / muestras;
    let k = grado;
    while (k < n - 1 && t >= nodos[k + 1]) k++;
    const d: { x: number; y: number; w: number }[] = [];
    for (let j = 0; j <= grado; j++) {
      const c = control[k - grado + j];
      const w = pesos ? pesos[k - grado + j] ?? 1 : 1;
      d.push({ x: c.x * w, y: c.y * w, w });
    }
    for (let r = 1; r <= grado; r++) {
      for (let j = grado; j >= r; j--) {
        const i0 = k - grado + j;
        const den = nodos[i0 + grado - r + 1] - nodos[i0];
        const a = den > 0 ? (t - nodos[i0]) / den : 0;
        d[j] = {
          x: (1 - a) * d[j - 1].x + a * d[j].x,
          y: (1 - a) * d[j - 1].y + a * d[j].y,
          w: (1 - a) * d[j - 1].w + a * d[j].w,
        };
      }
    }
    const fin = d[grado];
    puntos.push({ x: fin.x / (fin.w || 1), y: fin.y / (fin.w || 1) });
  }
  return puntos;
}

/** Saca los códigos de formato de un MTEXT y lo parte en renglones. */
export function textoLimpio(crudo: string): string[] {
  return crudo
    .replace(/\\P/g, "\n")
    .replace(/\\[ACcFfHhQqTtWw][^;]*;/g, "")
    .replace(/\\[LlOoKk]/g, "")
    .replace(/\\S([^;]*)[#^/]([^;]*);/g, "$1/$2")
    .replace(/\\~/g, " ")
    .replace(/\\\\/g, "\\")
    .replace(/[{}]/g, "")
    .replace(/%%[cC]/g, "Ø")
    .replace(/%%[dD]/g, "°")
    .replace(/%%[pP]/g, "±")
    .replace(/%%[uUoO]/g, "")
    .split("\n")
    .map((r) => r.trim())
    .filter((r, i, todos) => r.length > 0 || (i > 0 && i < todos.length - 1));
}

// ---------------------------------------------------------------------------

function unidadDeInsunits(v: unknown): Unidad | null {
  const n = num(v, 0);
  return n === 4 ? "mm" : n === 5 ? "cm" : n === 6 ? "m" : null;
}

/**
 * Aplana el espacio modelo de lo que devuelve `LibreDwg.convert`.
 */
export function aplanarCad(base: unknown): DibujoCad {
  const db = obj(base) ?? {};
  const tablas = obj(db.tables) ?? {};
  const encabezado = obj(db.header) ?? {};

  const capas: DibujoCad["capas"] = [];
  const indiceDeCapa = new Map<string, number>();
  for (const c of lista(obj(tablas.LAYER)?.entries)) {
    const capa = obj(c);
    if (!capa || typeof capa.name !== "string" || indiceDeCapa.has(capa.name)) continue;
    indiceDeCapa.set(capa.name, capas.length);
    capas.push({
      nombre: capa.name,
      prendida: !capa.off && !capa.frozen && capa.name.toLowerCase() !== "defpoints",
      segmentos: 0,
    });
  }
  const capaDe = (nombre: string): number => {
    const ya = indiceDeCapa.get(nombre);
    if (ya !== undefined) return ya;
    indiceDeCapa.set(nombre, capas.length);
    capas.push({ nombre, prendida: true, segmentos: 0 });
    return capas.length - 1;
  };

  const bloques = new Map<string, Crudo>();
  for (const b of lista(obj(tablas.BLOCK_RECORD)?.entries)) {
    const bloque = obj(b);
    if (bloque && typeof bloque.name === "string") bloques.set(bloque.name, bloque);
  }

  const segmentos: number[] = [];
  const capaDeSegmento: number[] = [];
  const puntos: number[] = [];
  const capaDePunto: number[] = [];
  const textos: TextoCad[] = [];
  let recortado = false;

  const segmento = (m: Matriz, p: Punto, q: Punto, capa: number) => {
    if (segmentos.length / 4 >= MAXIMO_DE_SEGMENTOS) {
      recortado = true;
      return;
    }
    const a = aplicar(m, p.x, p.y);
    const b = aplicar(m, q.x, q.y);
    if (a.x === b.x && a.y === b.y) return;
    segmentos.push(a.x, a.y, b.x, b.y);
    capaDeSegmento.push(capa);
    capas[capa].segmentos++;
  };
  const esquina = (m: Matriz, p: Punto, capa: number) => {
    const a = aplicar(m, p.x, p.y);
    puntos.push(a.x, a.y);
    capaDePunto.push(capa);
  };
  /** Una línea quebrada: sus tramos, y sus puntas como esquinas. */
  const quebrada = (m: Matriz, ps: Punto[], capa: number, esquinas: Punto[] = [ps[0], ps[ps.length - 1]]) => {
    for (let i = 1; i < ps.length; i++) segmento(m, ps[i - 1], ps[i], capa);
    for (const p of esquinas) if (p) esquina(m, p, capa);
  };

  /** Los vértices de una polilínea 2D, con comba, en sus tramos. */
  const polilinea = (m: Matriz, vertices: { p: Punto; comba: number }[], cerrada: boolean, capa: number) => {
    if (vertices.length === 0) return;
    const tramos = cerrada ? vertices.length : vertices.length - 1;
    for (let i = 0; i < tramos; i++) {
      const v = vertices[i];
      const w = vertices[(i + 1) % vertices.length];
      const ps = tramoConComba(v.p, w.p, v.comba);
      for (let j = 1; j < ps.length; j++) segmento(m, ps[j - 1], ps[j], capa);
    }
    for (const v of vertices) esquina(m, v.p, capa);
  };

  const texto = (
    m: Matriz,
    p: Punto,
    alto: number,
    giro: number,
    renglones: string[],
    horizontal: TextoCad["horizontal"],
    vertical: TextoCad["vertical"],
    capa: number
  ) => {
    if (renglones.length === 0 || !(alto > 0)) return;
    const a = aplicar(m, p.x, p.y);
    // El giro, llevado por la matriz: un bloque girado gira su texto.
    const dir = aplicar([m[0], m[1], m[2], m[3], 0, 0], Math.cos(giro), Math.sin(giro));
    textos.push({
      x: a.x,
      y: a.y,
      alto: alto * escalaDe(m),
      giro: Math.atan2(dir.y, dir.x),
      renglones,
      horizontal,
      vertical,
      capa,
    });
  };

  const entidad = (e: Crudo, m: Matriz, capaHeredada: string | null, profundidad: number) => {
    if (e.isVisible === false || e.isInPaperSpace === true) return;
    const nombreDeCapa = typeof e.layer === "string" ? e.layer : "0";
    // Lo de un bloque en la capa 0 toma la capa de su inserción.
    const nombre = nombreDeCapa === "0" && capaHeredada ? capaHeredada : nombreDeCapa;
    const capa = capaDe(nombre);

    switch (e.type) {
      case "LINE": {
        const p = pt(e.startPoint);
        const q = pt(e.endPoint);
        if (p && q) quebrada(m, [p, q], capa);
        return;
      }
      case "LWPOLYLINE": {
        const mo = conNormal(m, e);
        const vertices = lista(e.vertices).flatMap((v) => {
          const p = pt(v);
          return p ? [{ p, comba: num(obj(v)?.bulge) }] : [];
        });
        polilinea(mo, vertices, (num(e.flag) & 1) === 1, capa);
        return;
      }
      case "POLYLINE2D":
      case "POLYLINE3D": {
        const mo = e.type === "POLYLINE2D" ? conNormal(m, e) : m;
        const vertices = lista(e.vertices).flatMap((v) => {
          const o = obj(v);
          const p = pt(v);
          // Los puntos de control de una polilínea suavizada no están en la curva.
          if (!o || !p || (num(o.flag) & 16) === 16) return [];
          return [{ p, comba: e.type === "POLYLINE2D" ? num(o.bulge) : 0 }];
        });
        polilinea(mo, vertices, (num(e.flag) & 1) === 1, capa);
        return;
      }
      case "ARC": {
        const mo = conNormal(m, e);
        const c = pt(e.center);
        const r = num(e.radius);
        if (!c || !(r > 0)) return;
        const desde = num(e.startAngle);
        let barrido = num(e.endAngle) - desde;
        while (barrido <= 0) barrido += 2 * Math.PI;
        const ps = arco(c.x, c.y, r, desde, barrido);
        quebrada(mo, ps, capa);
        return;
      }
      case "CIRCLE": {
        const mo = conNormal(m, e);
        const c = pt(e.center);
        const r = num(e.radius);
        if (!c || !(r > 0)) return;
        quebrada(mo, arco(c.x, c.y, r, 0, 2 * Math.PI), capa, [c]);
        return;
      }
      case "ELLIPSE": {
        const c = pt(e.center);
        const mayor = pt(e.majorAxisEndPoint);
        const razon = num(e.axisRatio, 1);
        if (!c || !mayor) return;
        const nz = num(obj(e.extrusionDirection)?.z, 1) < 0 ? -1 : 1;
        const menor = { x: -nz * mayor.y * razon, y: nz * mayor.x * razon };
        const desde = num(e.startAngle);
        let barrido = num(e.endAngle, 2 * Math.PI) - desde;
        while (barrido <= 0) barrido += 2 * Math.PI;
        const pasos = Math.max(8, Math.ceil(barrido / PASO_DE_ARCO));
        const ps: Punto[] = [];
        for (let i = 0; i <= pasos; i++) {
          const t = desde + (barrido * i) / pasos;
          ps.push({
            x: c.x + mayor.x * Math.cos(t) + menor.x * Math.sin(t),
            y: c.y + mayor.y * Math.cos(t) + menor.y * Math.sin(t),
          });
        }
        quebrada(m, ps, capa);
        return;
      }
      case "SPLINE": {
        const ajuste = lista(e.fitPoints).flatMap((v) => pt(v) ?? []);
        const control = lista(e.controlPoints).flatMap((v) => pt(v) ?? []);
        const nodos = lista(e.knots).map((k) => num(k));
        const pesos = lista(e.weights).map((w) => num(w, 1));
        const ps =
          control.length >= 2
            ? spline(control, nodos, Math.round(num(e.degree, 3)), pesos.length === control.length ? pesos : null)
            : ajuste;
        if (ps.length >= 2) quebrada(m, ps, capa);
        return;
      }
      case "SOLID":
      case "TRACE": {
        const mo = conNormal(m, e);
        const esquinas = [pt(e.corner1), pt(e.corner2), pt(e.corner4) ?? pt(e.corner3), pt(e.corner3)];
        if (esquinas.some((p) => !p)) return;
        // El orden de un SOLID es en zeta: 1, 2, 4, 3 da la vuelta.
        const [p1, p2, p4, p3] = esquinas as Punto[];
        polilinea(mo, [p1, p2, p4, p3].map((p) => ({ p, comba: 0 })), true, capa);
        return;
      }
      case "TEXT":
      case "ATTRIB": {
        const mo = conNormal(m, e);
        const h = num(e.halign);
        const v = num(e.valign);
        const alineado = h !== 0 || v !== 0;
        const p = alineado ? pt(e.endPoint) ?? pt(e.startPoint) : pt(e.startPoint);
        if (!p || typeof e.text !== "string") return;
        texto(
          mo,
          p,
          num(e.textHeight),
          num(e.rotation),
          textoLimpio(e.text),
          h === 1 || h === 4 ? 1 : h === 2 ? 2 : 0,
          h === 4 ? 2 : (Math.min(3, Math.max(0, v)) as TextoCad["vertical"]),
          capa
        );
        return;
      }
      case "MTEXT": {
        const p = pt(e.insertionPoint);
        if (!p || typeof e.text !== "string") return;
        const dir = pt(e.direction);
        const giro = dir && (dir.x !== 0 || dir.y !== 0) ? Math.atan2(dir.y, dir.x) : num(e.rotation);
        // 1 arriba a la izquierda … 9 abajo a la derecha.
        const anclaje = Math.min(9, Math.max(1, Math.round(num(e.attachmentPoint, 1)))) - 1;
        texto(
          m,
          p,
          num(e.textHeight),
          giro,
          textoLimpio(e.text),
          (anclaje % 3) as TextoCad["horizontal"],
          anclaje < 3 ? 3 : anclaje < 6 ? 2 : 1,
          capa
        );
        return;
      }
      case "INSERT": {
        if (profundidad >= PROFUNDIDAD_DE_BLOQUES || typeof e.name !== "string") return;
        const bloque = bloques.get(e.name);
        const mo = conNormal(m, e);
        for (const a of lista(e.attribs)) {
          const at = obj(a);
          if (at) entidad({ ...at, type: "ATTRIB" }, mo, nombre, profundidad + 1);
        }
        if (!bloque) return;
        const base = pt(bloque.basePoint) ?? { x: 0, y: 0 };
        const ins = pt(e.insertionPoint) ?? { x: 0, y: 0 };
        const sx = num(e.xScale, 1) || 1;
        const sy = num(e.yScale, 1) || 1;
        const giro = num(e.rotation);
        const cos = Math.cos(giro);
        const sin = Math.sin(giro);
        const columnas = Math.max(1, Math.min(200, Math.round(num(e.columnCount, 1))));
        const filas = Math.max(1, Math.min(200, Math.round(num(e.rowCount, 1))));
        const contenido = lista(bloque.entities);
        for (let f = 0; f < filas; f++) {
          for (let c = 0; c < columnas; c++) {
            const ox = c * num(e.columnSpacing);
            const oy = f * num(e.rowSpacing);
            const tx = ins.x + ox * cos - oy * sin;
            const ty = ins.y + ox * sin + oy * cos;
            // Correr la base al origen, escalar, girar, llevar al punto.
            const local: Matriz = [
              cos * sx,
              sin * sx,
              -sin * sy,
              cos * sy,
              tx - (cos * sx * base.x - sin * sy * base.y),
              ty - (sin * sx * base.x + cos * sy * base.y),
            ];
            const total = componer(mo, local);
            for (const hijo of contenido) {
              const h = obj(hijo);
              if (h) entidad(h, total, nombre, profundidad + 1);
            }
          }
        }
        return;
      }
      default:
        // DIMENSION, HATCH, VIEWPORT, IMAGE y el resto: nada.
        return;
    }
  };

  for (const e of lista(db.entities)) {
    const o = obj(e);
    if (o) entidad(o, IDENTIDAD, null, 0);
  }

  const caja = cajaDe(segmentos, puntos);

  return {
    capas,
    segmentos: Float64Array.from(segmentos),
    capaDeSegmento: Uint16Array.from(capaDeSegmento),
    puntos: Float64Array.from(puntos),
    capaDePunto: Uint16Array.from(capaDePunto),
    textos,
    unidadDelArchivo: unidadDeInsunits(encabezado.INSUNITS),
    caja,
    recortado,
  };
}

function cajaDe(segmentos: ArrayLike<number>, puntos: ArrayLike<number>): Caja | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const sumar = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };
  for (let i = 0; i < segmentos.length; i += 2) sumar(segmentos[i], segmentos[i + 1]);
  for (let i = 0; i < puntos.length; i += 2) sumar(puntos[i], puntos[i + 1]);
  return minX <= maxX && minY <= maxY ? { minX, minY, maxX, maxY } : null;
}

/** Lo que ocupan sólo las capas prendidas: el encuadre de entrada. */
export function cajaDeCapas(d: DibujoCad, prendidas: ReadonlySet<number>): Caja | null {
  const segmentos: number[] = [];
  for (let i = 0; i < d.capaDeSegmento.length; i++) {
    if (!prendidas.has(d.capaDeSegmento[i])) continue;
    segmentos.push(d.segmentos[4 * i], d.segmentos[4 * i + 1], d.segmentos[4 * i + 2], d.segmentos[4 * i + 3]);
  }
  return cajaDe(segmentos, []);
}

/**
 * En qué unidad está dibujado, más probablemente, lo que se eligió.
 *
 * Una planta mide entre unos pocos metros y un par de cuadras. Si la unidad
 * que dice el archivo da eso, ésa; si no, la que lo da, prefiriendo el metro y
 * después el centímetro, que es como se dibuja acá. Es una propuesta: la
 * pantalla muestra lo que mide en metros y se cambia a mano.
 */
export function unidadProbable(delArchivo: Unidad | null, caja: Caja | null): Unidad {
  if (!caja) return delArchivo ?? "m";
  const lado = Math.max(caja.maxX - caja.minX, caja.maxY - caja.minY);
  const razonable = (u: Unidad) => {
    const metros = lado * metrosDeUnidad(u);
    return metros >= 2 && metros <= 300;
  };
  if (delArchivo && razonable(delArchivo)) return delArchivo;
  return (["m", "cm", "mm"] as const).find(razonable) ?? delArchivo ?? "m";
}

/** La caja con un margen alrededor, para que lo del borde no quede pegado. */
export function conMargen(caja: Caja, parte = 0.03): Caja {
  const m = Math.max(caja.maxX - caja.minX, caja.maxY - caja.minY) * parte || 1;
  return { minX: caja.minX - m, minY: caja.minY - m, maxX: caja.maxX + m, maxY: caja.maxY + m };
}

/** De unidades del archivo a píxeles de una imagen que muestra `caja` con `k` px por unidad. */
export function aPixeles(caja: Caja, k: number, x: number, y: number): Punto {
  return { x: (x - caja.minX) * k, y: (caja.maxY - y) * k };
}

/**
 * Recorta un segmento a la caja (Liang–Barsky). Null si queda afuera.
 */
function recortar(c: Caja, x1: number, y1: number, x2: number, y2: number): [number, number, number, number] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lados: [number, number][] = [
    [-dx, x1 - c.minX],
    [dx, c.maxX - x1],
    [-dy, y1 - c.minY],
    [dy, c.maxY - y1],
  ];
  for (const [p, q] of lados) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
}

/**
 * Dibuja lo elegido en un lienzo de `ancho`×`alto` que muestra `caja` a `k`
 * píxeles por unidad. Para la vista previa y para la imagen que se sube.
 */
export function dibujarCad(
  ctx: CanvasRenderingContext2D,
  d: DibujoCad,
  caja: Caja,
  k: number,
  prendidas: ReadonlySet<number>,
  o: { ancho: number; alto: number; grosor: number; textos: boolean }
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, o.ancho, o.alto);
  ctx.strokeStyle = "#1C2026";
  ctx.lineWidth = o.grosor;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < d.capaDeSegmento.length; i++) {
    if (!prendidas.has(d.capaDeSegmento[i])) continue;
    const j = 4 * i;
    const x1 = d.segmentos[j];
    const y1 = d.segmentos[j + 1];
    const x2 = d.segmentos[j + 2];
    const y2 = d.segmentos[j + 3];
    if (Math.max(x1, x2) < caja.minX || Math.min(x1, x2) > caja.maxX) continue;
    if (Math.max(y1, y2) < caja.minY || Math.min(y1, y2) > caja.maxY) continue;
    ctx.moveTo((x1 - caja.minX) * k, (caja.maxY - y1) * k);
    ctx.lineTo((x2 - caja.minX) * k, (caja.maxY - y2) * k);
  }
  ctx.stroke();

  if (!o.textos) return;
  ctx.fillStyle = "#4A525D";
  for (const t of d.textos) {
    if (!prendidas.has(t.capa)) continue;
    if (t.x < caja.minX || t.x > caja.maxX || t.y < caja.minY || t.y > caja.maxY) continue;
    const alto = t.alto * k;
    // Letras de menos de un píxel no se leen y cuestan.
    if (alto < 1.5) continue;
    ctx.save();
    ctx.translate((t.x - caja.minX) * k, (caja.maxY - t.y) * k);
    ctx.rotate(-t.giro);
    ctx.font = `${alto}px sans-serif`;
    ctx.textAlign = t.horizontal === 0 ? "left" : t.horizontal === 1 ? "center" : "right";
    const { inicio, interlineado } = inicioDeTexto(alto, t.renglones.length, t.vertical);
    ctx.textBaseline = "alphabetic";
    t.renglones.forEach((r, i) => ctx.fillText(r, 0, inicio + i * interlineado));
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// El fondo vectorial guardado: en píxeles de la imagen de la planta.

export type FondoCad = {
  version: 1;
  capas: string[];
  /** x1, y1, x2, y2 de cada segmento, en píxeles de la imagen. */
  segmentos: number[];
  capaDeSegmento: number[];
  /** x, y de cada esquina: puntas, vértices y donde se cruzan dos líneas. */
  puntos: number[];
  /** Los textos, para dibujarlos nítidos encima. Las plantas que se subieron
   *  antes de guardarlos no los traen: ésas muestran los de la imagen. */
  textos?: TextoDeFondo[];
};

/** Un texto del DWG en píxeles de la imagen. `giro` en grados de pantalla
 *  (a favor del reloj, como el `rotate` del SVG). */
export type TextoDeFondo = {
  x: number;
  y: number;
  alto: number;
  giro: number;
  renglones: string[];
  horizontal: TextoCad["horizontal"];
  vertical: TextoCad["vertical"];
};

/**
 * Dónde va el primer renglón de un texto, medido desde su punto y en la
 * dirección del texto, según su anclaje vertical: lo mismo en la imagen y en
 * el editor.
 */
export function inicioDeTexto(alto: number, renglones: number, vertical: TextoCad["vertical"]) {
  const interlineado = alto * 1.6;
  const total = (renglones - 1) * interlineado;
  return {
    interlineado,
    inicio: vertical === 3 ? alto : vertical === 2 ? alto / 2 - total / 2 : -total,
  };
}

/** Lo que se le pasa al editor: líneas y esquinas como las del dibujo. */
export type FondoParaElIman = { lineas: { a: Punto; b: Punto }[]; puntos: Punto[] };

/**
 * Arma la imagen (sus medidas), la escala y el fondo vectorial de lo elegido.
 *
 * `lado` es el lado mayor de la imagen, en píxeles. La escala va a lo largo
 * del borde de arriba: dos puntos a lo ancho de la imagen y los metros que
 * eso es en el archivo.
 */
export function armarFondo(
  d: DibujoCad,
  elegida: Caja,
  prendidas: ReadonlySet<number>,
  unidad: Unidad,
  lado: number
): { caja: Caja; k: number; ancho: number; alto: number; escala: Escala; fondo: FondoCad } {
  const caja = conMargen(elegida);
  const w = caja.maxX - caja.minX;
  const h = caja.maxY - caja.minY;
  const k = lado / Math.max(w, h);
  const ancho = Math.max(1, Math.round(w * k));
  const alto = Math.max(1, Math.round(h * k));
  const r = (v: number) => Math.round(v * 10) / 10;

  // Las capas que quedan, renumeradas.
  const nuevaCapa = new Map<number, number>();
  const capas: string[] = [];
  const indice = (c: number) => {
    let n = nuevaCapa.get(c);
    if (n === undefined) {
      n = capas.length;
      nuevaCapa.set(c, n);
      capas.push(d.capas[c]?.nombre ?? "");
    }
    return n;
  };

  const segmentos: number[] = [];
  const capaDeSegmento: number[] = [];
  for (let i = 0; i < d.capaDeSegmento.length; i++) {
    const c = d.capaDeSegmento[i];
    if (!prendidas.has(c)) continue;
    const j = 4 * i;
    const corte = recortar(caja, d.segmentos[j], d.segmentos[j + 1], d.segmentos[j + 2], d.segmentos[j + 3]);
    if (!corte) continue;
    const a = aPixeles(caja, k, corte[0], corte[1]);
    const b = aPixeles(caja, k, corte[2], corte[3]);
    if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01) continue;
    segmentos.push(r(a.x), r(a.y), r(b.x), r(b.y));
    capaDeSegmento.push(indice(c));
  }

  const vistos = new Set<string>();
  const puntos: number[] = [];
  const sumarPunto = (x: number, y: number) => {
    const clave = `${r(x)},${r(y)}`;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    puntos.push(r(x), r(y));
  };
  for (let i = 0; i < d.capaDePunto.length; i++) {
    if (!prendidas.has(d.capaDePunto[i])) continue;
    const x = d.puntos[2 * i];
    const y = d.puntos[2 * i + 1];
    if (x < caja.minX || x > caja.maxX || y < caja.minY || y > caja.maxY) continue;
    const p = aPixeles(caja, k, x, y);
    sumarPunto(p.x, p.y);
  }
  for (const p of crucesDeSegmentos(segmentos, lado / 400)) sumarPunto(p.x, p.y);

  const textos: TextoDeFondo[] = [];
  for (const t of d.textos) {
    if (!prendidas.has(t.capa)) continue;
    if (t.x < caja.minX || t.x > caja.maxX || t.y < caja.minY || t.y > caja.maxY) continue;
    const p = aPixeles(caja, k, t.x, t.y);
    textos.push({
      x: r(p.x),
      y: r(p.y),
      alto: Math.round(t.alto * k * 100) / 100,
      giro: Math.round((-t.giro * 180) / Math.PI * 100) / 100,
      renglones: t.renglones,
      horizontal: t.horizontal,
      vertical: t.vertical,
    });
  }

  const metros = (ancho / k) * metrosDeUnidad(unidad);
  return {
    caja,
    k,
    ancho,
    alto,
    escala: { a: { x: 0, y: 0 }, b: { x: ancho, y: 0 }, metros },
    fondo: { version: 1, capas, segmentos, capaDeSegmento, puntos, textos },
  };
}

/** Más cruces que esto no ayudan: es un rayado que se coló. */
const MAXIMO_DE_CRUCES = 200_000;

/**
 * Donde se cruzan dos segmentos, sin contar las puntas (ésas ya son esquinas).
 * Con una grilla, para no comparar cada uno con todos. `celda` es el lado de
 * la grilla, en las mismas unidades.
 */
export function crucesDeSegmentos(segmentos: number[], celda: number): Punto[] {
  const n = segmentos.length / 4;
  if (n === 0 || !(celda > 0)) return [];
  const grilla = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const j = 4 * i;
    const x0 = Math.floor(Math.min(segmentos[j], segmentos[j + 2]) / celda);
    const x1 = Math.floor(Math.max(segmentos[j], segmentos[j + 2]) / celda);
    const y0 = Math.floor(Math.min(segmentos[j + 1], segmentos[j + 3]) / celda);
    const y1 = Math.floor(Math.max(segmentos[j + 1], segmentos[j + 3]) / celda);
    // Un segmento larguísimo cruza muchas celdas: hasta un límite, que si no
    // una línea de borde llena la grilla.
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 4000) continue;
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        const clave = `${gx},${gy}`;
        const en = grilla.get(clave);
        if (en) en.push(i);
        else grilla.set(clave, [i]);
      }
    }
  }
  const cruces: Punto[] = [];
  for (const [clave, en] of grilla) {
    // Una celda atestada es un rayado o un texto explotado: compararlos todos
    // contra todos cuesta y no da esquinas que sirvan.
    if (en.length > 400) continue;
    const [gx, gy] = clave.split(",").map(Number);
    for (let u = 0; u < en.length; u++) {
      for (let v = u + 1; v < en.length; v++) {
        const p = cruce(segmentos, en[u], en[v]);
        // Cada par se encuentra en todas las celdas que comparten: cuenta sólo
        // en la que cae el cruce, y así sale una vez sin anotar los pares.
        if (!p || Math.floor(p.x / celda) !== gx || Math.floor(p.y / celda) !== gy) continue;
        cruces.push(p);
        if (cruces.length >= MAXIMO_DE_CRUCES) return cruces;
      }
    }
  }
  return cruces;
}

function cruce(s: number[], i: number, k: number): Punto | null {
  const ax = s[4 * i];
  const ay = s[4 * i + 1];
  const bx = s[4 * i + 2];
  const by = s[4 * i + 3];
  const cx = s[4 * k];
  const cy = s[4 * k + 1];
  const dx = s[4 * k + 2];
  const dy = s[4 * k + 3];
  const rx = bx - ax;
  const ry = by - ay;
  const sx = dx - cx;
  const sy = dy - cy;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  // Adentro de los dos, y no en una punta: ésas ya están.
  const e = 1e-6;
  if (t <= e || t >= 1 - e || u <= e || u >= 1 - e) return null;
  return { x: ax + t * rx, y: ay + t * ry };
}

/** Lee el JSON guardado. Null si no es un fondo. */
export function leerFondoCad(valor: unknown): FondoCad | null {
  const o = obj(valor);
  if (!o || o.version !== 1) return null;
  const numeros = (v: unknown) => (Array.isArray(v) && v.every((x) => typeof x === "number" && Number.isFinite(x)) ? (v as number[]) : null);
  const segmentos = numeros(o.segmentos);
  const puntos = numeros(o.puntos);
  const capaDeSegmento = numeros(o.capaDeSegmento);
  const capas = Array.isArray(o.capas) ? o.capas.map((c) => (typeof c === "string" ? c : "")) : [];
  if (!segmentos || segmentos.length % 4 !== 0 || !puntos || puntos.length % 2 !== 0) return null;
  const textos = Array.isArray(o.textos) ? o.textos.flatMap((t) => leerTexto(t) ?? []) : undefined;
  return {
    version: 1,
    capas,
    segmentos,
    capaDeSegmento: capaDeSegmento && capaDeSegmento.length === segmentos.length / 4 ? capaDeSegmento : [],
    puntos,
    ...(textos ? { textos } : {}),
  };
}

function leerTexto(valor: unknown): TextoDeFondo | null {
  const t = obj(valor);
  if (!t) return null;
  const x = num(t.x, NaN);
  const y = num(t.y, NaN);
  const alto = num(t.alto, NaN);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(alto > 0) || !Array.isArray(t.renglones)) return null;
  const h = num(t.horizontal);
  const v = num(t.vertical);
  return {
    x,
    y,
    alto,
    giro: num(t.giro),
    renglones: t.renglones.filter((r): r is string => typeof r === "string"),
    horizontal: h === 1 || h === 2 ? h : 0,
    vertical: v === 1 || v === 2 || v === 3 ? v : 0,
  };
}

/** El fondo como lo usa el imán. */
export function fondoParaElIman(f: FondoCad): FondoParaElIman {
  const lineas: FondoParaElIman["lineas"] = [];
  for (let i = 0; i < f.segmentos.length; i += 4) {
    lineas.push({ a: { x: f.segmentos[i], y: f.segmentos[i + 1] }, b: { x: f.segmentos[i + 2], y: f.segmentos[i + 3] } });
  }
  const puntos: Punto[] = [];
  for (let i = 0; i < f.puntos.length; i += 2) puntos.push({ x: f.puntos[i], y: f.puntos[i + 1] });
  return { lineas, puntos };
}

/**
 * El fondo girado como `planoGirado` gira el dibujo: alrededor del 0,0 y
 * corrido para que la imagen vuelva a arrancar en 0,0. De a cuartos o lo que
 * haga falta para enderezarlo.
 */
export function fondoGirado(f: FondoCad, ancho: number, alto: number, grados: number): FondoCad {
  const g = ((grados % 360) + 360) % 360;
  if (g === 0) return f;
  const { corrimiento } = marcoGirado(ancho, alto, g);
  const r = (v: number) => Math.round(v * 10) / 10;
  const pares = (lista: number[]) => {
    const fuera: number[] = [];
    for (let i = 0; i < lista.length; i += 2) {
      const q = girarLibre({ x: lista[i], y: lista[i + 1] }, g);
      fuera.push(r(q.x + corrimiento.x), r(q.y + corrimiento.y));
    }
    return fuera;
  };
  const textos = f.textos?.map((t) => {
    const q = girarLibre({ x: t.x, y: t.y }, g);
    return { ...t, x: r(q.x + corrimiento.x), y: r(q.y + corrimiento.y), giro: Math.round((t.giro + g) * 100) / 100 };
  });
  return { ...f, segmentos: pares(f.segmentos), puntos: pares(f.puntos), ...(textos ? { textos } : {}) };
}
