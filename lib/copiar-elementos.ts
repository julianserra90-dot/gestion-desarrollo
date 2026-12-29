/**
 * Copiar y espejar varias cosas del plano a la vez: muros con sus aberturas,
 * sus bocas y sus capas, ambientes, cajones, banquinas, herrería, columnas,
 * vigas, losas, bases, centros y superficies de venta. Pedido del usuario,
 * 16/12/2026: "armar una unidad y repetirla espejada al lado, para que el
 * modelo 2D/3D se arme mucho más rápido".
 *
 * Es lo de Repetir unidad (`lib/repetir-unidad.ts`) llevado a todo lo
 * dibujado, y se pega igual (`lib/pegar-figura.ts`). Sin React ni base.
 *
 * **Espejar sin dar vuelta las caras.** Un muro espejado tal cual dejaría su
 * lado 1 del otro lado: la capa de adentro afuera, la puerta abriendo para
 * el pasillo. Por eso, al espejar, el muro cambia de punta (a ↔ b): así cada
 * lado sigue siendo el mismo, y lo que va a lo largo —las aberturas, las
 * bocas, los tramos de capa— se mide desde la otra punta (t → 1 − t). Lo único
 * que cambia de verdad es la mano: una puerta derecha espejada es izquierda.
 */

import type {
  Abertura,
  Ambiente,
  Banquina,
  Cajon,
  CapaDibujada,
  Columna,
  Dibujo,
  Losa,
  Muro,
  Punto,
  TramoDeCapa,
  Viga,
} from "@/lib/planta-dibujo";
import type { Base } from "@/lib/planta-bases";
import type { Boca } from "@/lib/planta-electricidad";
import type { ModuloDeHerreria, TramoDeHerreria } from "@/lib/planta-herreria";
import { siguienteNombre } from "@/lib/planta-estructura";
import type { Superficie } from "@/lib/planta-superficies";
import { siguienteUnidad } from "@/lib/repetir-unidad";

/** Lo que se elige entero. Lo que vive encima —aberturas, bocas en muro,
 *  tramos de capa, puertas de herrería— va con lo suyo. */
export type TipoDePieza =
  | "muro"
  | "ambiente"
  | "cajon"
  | "banquina"
  | "columna"
  | "viga"
  | "losa"
  | "base"
  | "boca"
  | "herreria"
  | "superficie";

export type Pieza = { tipo: TipoDePieza; id: string };

/**
 * Cómo se lleva cada punto: p' = M·p + t. M es un giro, o un giro con un
 * espejo (determinante negativo).
 */
export type Movida = { m: [number, number, number, number]; t: Punto };

export function moverPunto(movida: Movida, p: Punto): Punto {
  const [a, b, c, d] = movida.m;
  return { x: a * p.x + b * p.y + movida.t.x, y: c * p.x + d * p.y + movida.t.y };
}

/** Si la movida espeja: el determinante es negativo. */
export function espejaLaMovida(movida: Movida): boolean {
  const [a, b, c, d] = movida.m;
  return a * d - b * c < 0;
}

/** La misma movida, corrida un poco más. */
export function movidaCorrida(movida: Movida, en: Punto): Movida {
  return { m: movida.m, t: { x: movida.t.x + en.x, y: movida.t.y + en.y } };
}

/**
 * La copia bajo el puntero, como en Repetir unidad: el centro de lo elegido
 * va a `destino`, espejado de izquierda a derecha si se pidió y girado de a
 * cuartos de vuelta en el sentido del reloj.
 */
export function movidaDeCopia(centro: Punto, destino: Punto, giro: number, espejada: boolean): Movida {
  const cuartos = ((giro % 4) + 4) % 4;
  // Un cuarto de vuelta, con la y hacia abajo: (x, y) → (−y, x).
  const [cos, sen] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ][cuartos];
  const e = espejada ? -1 : 1;
  const m: Movida["m"] = [cos * e, -sen, sen * e, cos];
  const llevado = moverPunto({ m, t: { x: 0, y: 0 } }, centro);
  return { m, t: { x: destino.x - llevado.x, y: destino.y - llevado.y } };
}

/** El espejo sobre la recta que pasa por `a` y `b`. */
export function espejoSobre(a: Punto, b: Punto): Movida {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const largo2 = dx * dx + dy * dy;
  if (!(largo2 > 0)) return { m: [1, 0, 0, 1], t: { x: 0, y: 0 } };
  const c = (dx * dx - dy * dy) / largo2;
  const s = (2 * dx * dy) / largo2;
  const m: Movida["m"] = [c, s, s, -c];
  const llevado = moverPunto({ m, t: { x: 0, y: 0 } }, a);
  return { m, t: { x: a.x - llevado.x, y: a.y - llevado.y } };
}

/**
 * El espejo que lleva `a` justo sobre `b`: sobre la mediatriz del segmento,
 * la recta que pasa por su punto medio y es perpendicular a él. Pedido del
 * usuario, 16/12/2026: marcar la esquina de una unidad y la de la otra, del
 * otro lado del palier, y que el eje sea el medio entre las dos.
 */
export function espejoEntre(a: Punto, b: Punto): Movida {
  const medio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return espejoSobre(medio, { x: medio.x - (b.y - a.y), y: medio.y + (b.x - a.x) });
}

/** Cuánto gira la movida, en grados y en el sentido del reloj, una vez
 *  sacado el espejo de izquierda a derecha (que va primero). */
function giroEnGrados(movida: Movida): number {
  const [a, , c] = movida.m;
  const s = espejaLaMovida(movida) ? -1 : 1;
  return (Math.atan2(c * s, a * s) * 180) / Math.PI;
}

function normalizarGrados(g: number): number {
  const r = Math.round((((g % 360) + 360) % 360) * 1e6) / 1e6;
  return r === 360 ? 0 : r;
}

// ---- Qué se lleva -----------------------------------------------------------

/** Lo elegido, ya resuelto: cada cosa con lo que lleva encima. */
type Juego = {
  muros: Muro[];
  aberturas: Abertura[];
  bocasEnMuro: Boca[];
  centros: Boca[];
  ambientes: Ambiente[];
  cajones: Cajon[];
  banquinas: Banquina[];
  columnas: Columna[];
  vigas: Viga[];
  losas: Losa[];
  bases: Base[];
  tramos: TramoDeHerreria[];
  modulos: ModuloDeHerreria[];
  superficies: Superficie[];
};

function juegoDe(dibujo: Dibujo, piezas: Pieza[]): Juego {
  const ids = (tipo: TipoDePieza) => new Set(piezas.filter((p) => p.tipo === tipo).map((p) => p.id));
  const muros = ids("muro");
  const tramos = ids("herreria");
  const bocas = ids("boca");
  const { estructura, electricidad, herreria } = dibujo;
  return {
    muros: dibujo.muros.filter((m) => muros.has(m.id)),
    aberturas: dibujo.aberturas.filter((a) => muros.has(a.muroId)),
    bocasEnMuro: electricidad.bocas.filter((b) => b.en === "muro" && muros.has(b.muroId)),
    centros: electricidad.bocas.filter((b) => b.en === "techo" && bocas.has(b.id)),
    ambientes: dibujo.ambientes.filter((a) => ids("ambiente").has(a.id)),
    cajones: dibujo.cajones.filter((c) => ids("cajon").has(c.id)),
    banquinas: dibujo.banquinas.filter((b) => ids("banquina").has(b.id)),
    columnas: estructura.columnas.filter((c) => ids("columna").has(c.id)),
    vigas: estructura.vigas.filter((v) => ids("viga").has(v.id)),
    losas: estructura.losas.filter((l) => ids("losa").has(l.id)),
    bases: dibujo.bases.filter((b) => ids("base").has(b.id)),
    tramos: herreria.tramos.filter((t) => tramos.has(t.id)),
    modulos: herreria.modulos.filter((m) => tramos.has(m.tramoId)),
    superficies: dibujo.superficies.filter((s) => ids("superficie").has(s.id)),
  };
}

/** Los puntos de lo elegido: para su centro y para pegarlo a lo dibujado. */
export function puntosDePiezas(dibujo: Dibujo, piezas: Pieza[]): Punto[] {
  const j = juegoDe(dibujo, piezas);
  return [
    ...j.muros.flatMap((m) => [m.a, m.b]),
    ...j.ambientes.flatMap((a) => a.puntos),
    ...j.cajones.flatMap((c) => c.puntos),
    ...j.banquinas.flatMap((b) => b.puntos),
    ...j.columnas.map((c) => c.p),
    ...j.vigas.flatMap((v) => [v.a, v.b]),
    ...j.losas.flatMap((l) => l.puntos),
    // La base, por su eje: la copia se suelta sobre el eje de otra columna.
    ...j.bases.map((b) => b.p),
    ...j.tramos.flatMap((t) => [t.a, t.b]),
    ...j.centros.flatMap((b) => (b.en === "techo" ? [b.p] : [])),
    ...j.superficies.flatMap((s) => s.puntos),
  ];
}

/** El centro del rectángulo que encierra los puntos. */
export function centroDeLaCaja(puntos: Punto[]): Punto | null {
  if (puntos.length === 0) return null;
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

/** El rectángulo que encierra los puntos. */
export function cajaDePuntos(puntos: Punto[]): { min: Punto; max: Punto } | null {
  if (puntos.length === 0) return null;
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  return { min: { x: Math.min(...xs), y: Math.min(...ys) }, max: { x: Math.max(...xs), y: Math.max(...ys) } };
}

// ---- Llevar ----------------------------------------------------------------

const MANO_CONTRARIA = { derecha: "izquierda", izquierda: "derecha" } as const;

/**
 * Lleva lo elegido con la movida: una copia (`copia`, con ids nuevos, al lado
 * de lo que había) o lo mismo, en su lugar nuevo. Devuelve el dibujo y lo que
 * quedó elegido —la copia, o lo mismo—.
 *
 * `unidades` son las unidades de la planta: cada unidad copiada sale con la
 * que sigue, como en Repetir unidad. Las columnas, las vigas y las losas
 * copiadas siguen la numeración (C01 → la que sigue a la más alta).
 */
export function llevarPiezas(
  dibujo: Dibujo,
  piezas: Pieza[],
  movida: Movida,
  { copia, nuevoId, unidades = [] }: { copia: boolean; nuevoId: () => string; unidades?: string[] }
): { dibujo: Dibujo; piezas: Pieza[] } {
  const j = juegoDe(dibujo, piezas);
  const espejo = espejaLaMovida(movida);
  const giro = giroEnGrados(movida);
  const p = (q: Punto) => moverPunto(movida, q);
  /** El id de lo llevado: uno nuevo si es copia. */
  const ids = new Map<string, string>();
  const id = (viejo: string) => {
    if (!copia) return viejo;
    let nuevo = ids.get(viejo);
    if (!nuevo) {
      nuevo = nuevoId();
      ids.set(viejo, nuevo);
    }
    return nuevo;
  };
  const t = (x: number) => (espejo ? 1 - x : x);
  /** Una línea con dos puntas: espejada cambia de punta, y así cada lado
   *  sigue siendo el mismo. */
  const puntas = (a: Punto, b: Punto) => (espejo ? { a: p(b), b: p(a) } : { a: p(a), b: p(b) });

  const muros = j.muros.map((m): Muro => ({ ...m, id: id(m.id), ...puntas(m.a, m.b) }));
  const aberturas = j.aberturas.map(
    (ab): Abertura => ({
      ...ab,
      id: id(ab.id),
      muroId: id(ab.muroId),
      t: t(ab.t),
      mano: espejo && ab.mano ? MANO_CONTRARIA[ab.mano] : ab.mano,
    })
  );
  const bocasEnMuro = j.bocasEnMuro.map(
    (b): Boca => (b.en === "muro" ? { ...b, id: id(b.id), muroId: id(b.muroId), t: t(b.t) } : b)
  );
  const centros = j.centros.map((b): Boca => (b.en === "techo" ? { ...b, id: id(b.id), p: p(b.p) } : b));
  const poligono = <T extends { id: string; puntos: Punto[] }>(x: T): T => ({
    ...x,
    id: id(x.id),
    puntos: x.puntos.map(p),
  });
  const ambientes = j.ambientes.map(
    (a): Ambiente => ({
      ...poligono(a),
      contornoCielorraso: a.contornoCielorraso?.map(p) ?? null,
      buna: a.buna && {
        ...a.buna,
        anillo: a.buna.anillo?.map((q) => ({ ...p(q), lleva: q.lleva })) ?? null,
      },
    })
  );
  const cajones = j.cajones.map(poligono);
  const banquinas = j.banquinas.map(poligono);

  /** Las columnas, vigas, losas y bases nuevas siguen la numeración de la
   *  planta: la B16 copiada sale B17, o la que siga a la más alta. */
  const nombres = [
    ...dibujo.estructura.columnas.map((c) => c.nombre),
    ...dibujo.estructura.vigas.map((v) => v.nombre),
    ...dibujo.estructura.losas.map((l) => l.nombre),
    ...dibujo.bases.map((b) => b.nombre),
  ];
  const nombre = (viejo: string) => {
    if (!copia) return viejo;
    const partes = viejo.trim().match(/^(.*?)(\d+)$/);
    if (!partes) return viejo;
    const nuevo = siguienteNombre(partes[1], nombres);
    nombres.push(nuevo);
    return nuevo;
  };
  const ANCLA_ESPEJADA = { si: "sd", sd: "si", ii: "id", id: "ii", centro: "centro" } as const;
  const columnas = j.columnas.map(
    (c): Columna => ({
      ...c,
      id: id(c.id),
      nombre: nombre(c.nombre),
      p: p(c.p),
      // Espejada, la que se tomaba de la izquierda se toma de la derecha, gira
      // al revés y sus lados vistos de los costados cambian (1 ↔ 3).
      ancla: espejo ? ANCLA_ESPEJADA[c.ancla] : c.ancla,
      giro: normalizarGrados((espejo ? -c.giro : c.giro) + giro),
      vistas: espejo ? c.vistas.map((v) => (v === 1 ? 3 : v === 3 ? 1 : v)) : c.vistas,
    })
  );
  const vigas = j.vigas.map(
    (v): Viga => ({
      ...v,
      id: id(v.id),
      nombre: nombre(v.nombre),
      ...puntas(v.a, v.b),
      // Cambiada de punta, la punta de b (1) es la de a (3).
      vistas: espejo ? v.vistas.map((x) => (x === 1 ? 3 : x === 3 ? 1 : x)) : v.vistas,
    })
  );
  const losas = j.losas.map((l): Losa => ({ ...poligono(l), nombre: nombre(l.nombre) }));
  // Una base espejada gira al revés y su izquierda pasa a ser su derecha: la
  // de medianera sigue al ras del lado que da a la medianera de enfrente.
  // Media vuelta es lo mismo que cambiar las cotas de lado: así una base
  // espejada sobre una horizontal queda con giro 0 y arriba ↔ abajo, que es
  // como se la lee en el panel.
  const bases = j.bases.map((b): Base => {
    let g = normalizarGrados((espejo ? -b.giro : b.giro) + giro);
    let { izquierda, derecha, arriba, abajo } = espejo
      ? { izquierda: b.derecha, derecha: b.izquierda, arriba: b.arriba, abajo: b.abajo }
      : b;
    if (g >= 180) {
      g = normalizarGrados(g - 180);
      [izquierda, derecha, arriba, abajo] = [derecha, izquierda, abajo, arriba];
    }
    return { ...b, id: id(b.id), nombre: nombre(b.nombre), p: p(b.p), giro: g, izquierda, derecha, arriba, abajo };
  });
  const tramos = j.tramos.map((tr): TramoDeHerreria => ({ ...tr, id: id(tr.id), ...puntas(tr.a, tr.b) }));
  const modulos = j.modulos.map(
    (m): ModuloDeHerreria => ({
      ...m,
      id: id(m.id),
      tramoId: id(m.tramoId),
      t: t(m.t),
      mano: espejo ? MANO_CONTRARIA[m.mano] : m.mano,
    })
  );

  // Cada unidad copiada sale con la que sigue; el depto y su balcón, juntos.
  const usadas = [...unidades];
  const unidadNueva = new Map<string, string>();
  const superficies = j.superficies.map((s): Superficie => {
    let unidad = s.unidad;
    if (copia && s.unidad.trim()) {
      unidad = unidadNueva.get(s.unidad) ?? siguienteUnidad(s.unidad, usadas);
      unidadNueva.set(s.unidad, unidad);
      usadas.push(unidad);
    }
    return { ...poligono(s), unidad };
  });

  // Los tramos de capa sobre los muros llevados. Copiados, cada capa con algo
  // encima de ellos sale de nuevo, con sólo esos tramos.
  const deLosMuros = new Set(j.muros.map((m) => m.id));
  const tramoLlevado = (tr: TramoDeCapa): TramoDeCapa => ({
    ...tr,
    muroId: id(tr.muroId),
    cara: !espejo ? tr.cara : tr.cara === "a" ? "b" : tr.cara === "b" ? "a" : tr.cara,
    desde: espejo ? 1 - tr.hasta : tr.desde,
    hasta: espejo ? 1 - tr.desde : tr.hasta,
  });
  let capas: CapaDibujada[];
  if (copia) {
    const nuevas = dibujo.capas.flatMap((capa): CapaDibujada[] => {
      const tramosDeCapa = capa.tramos.filter((tr) => deLosMuros.has(tr.muroId)).map(tramoLlevado);
      return tramosDeCapa.length > 0 ? [{ ...capa, id: nuevoId(), tramos: tramosDeCapa }] : [];
    });
    capas = [...dibujo.capas, ...nuevas];
  } else {
    capas = dibujo.capas.map((capa) => ({
      ...capa,
      tramos: capa.tramos.map((tr) => (deLosMuros.has(tr.muroId) ? tramoLlevado(tr) : tr)),
    }));
  }

  // Las caras con capas propias (`muro|lado|ambiente`, o `muro|a|ambiente` en
  // un canto). El lado sigue siendo el mismo; el canto cambia de punta.
  const deLosAmbientes = new Set(j.ambientes.map((a) => a.id));
  const caras: Dibujo["caras"] = copia ? { ...dibujo.caras } : {};
  for (const [clave, lista] of Object.entries(dibujo.caras)) {
    const [muroId, lado, ambienteId = ""] = clave.split("|");
    if (!deLosMuros.has(muroId)) {
      if (!copia) caras[clave] = lista;
      continue;
    }
    const ladoNuevo = espejo && lado === "a" ? "b" : espejo && lado === "b" ? "a" : lado;
    const ambienteNuevo = deLosAmbientes.has(ambienteId) ? id(ambienteId) : copia ? "" : ambienteId;
    // Una copia sin su ambiente no da a él: queda como una cara sin ambiente,
    // salvo que ya haya una así.
    const nueva = `${id(muroId)}|${ladoNuevo}|${ambienteNuevo}`;
    if (copia && nueva in caras) continue;
    caras[nueva] = lista;
  }

  const reemplazar = <T extends { id: string }>(lista: T[], llevados: T[]): T[] => {
    if (copia) return [...lista, ...llevados];
    const por = new Map(llevados.map((x) => [x.id, x]));
    return lista.map((x) => por.get(x.id) ?? x);
  };

  const bocasLlevadas = [...bocasEnMuro, ...centros];
  const nuevo: Dibujo = {
    ...dibujo,
    muros: reemplazar(dibujo.muros, muros),
    aberturas: reemplazar(dibujo.aberturas, aberturas),
    ambientes: reemplazar(dibujo.ambientes, ambientes),
    cajones: reemplazar(dibujo.cajones, cajones),
    banquinas: reemplazar(dibujo.banquinas, banquinas),
    capas,
    caras,
    estructura: {
      ...dibujo.estructura,
      columnas: reemplazar(dibujo.estructura.columnas, columnas),
      vigas: reemplazar(dibujo.estructura.vigas, vigas),
      losas: reemplazar(dibujo.estructura.losas, losas),
    },
    electricidad: { ...dibujo.electricidad, bocas: reemplazar(dibujo.electricidad.bocas, bocasLlevadas) },
    herreria: {
      ...dibujo.herreria,
      tramos: reemplazar(dibujo.herreria.tramos, tramos),
      modulos: reemplazar(dibujo.herreria.modulos, modulos),
    },
    superficies: reemplazar(dibujo.superficies, superficies),
    bases: reemplazar(dibujo.bases, bases),
  };

  return { dibujo: nuevo, piezas: piezas.map((x) => ({ tipo: x.tipo, id: id(x.id) })) };
}

/** Borra lo elegido, con lo que lleva encima. */
export function borrarPiezas(dibujo: Dibujo, piezas: Pieza[]): Dibujo {
  const ids = (tipo: TipoDePieza) => new Set(piezas.filter((p) => p.tipo === tipo).map((p) => p.id));
  const muros = ids("muro");
  const ambientes = ids("ambiente");
  const tramos = ids("herreria");
  const bocas = ids("boca");
  const sin = <T extends { id: string }>(lista: T[], fuera: Set<string>) => lista.filter((x) => !fuera.has(x.id));
  return {
    ...dibujo,
    muros: sin(dibujo.muros, muros),
    aberturas: dibujo.aberturas.filter((a) => !muros.has(a.muroId)),
    ambientes: sin(dibujo.ambientes, ambientes),
    cajones: sin(dibujo.cajones, ids("cajon")),
    banquinas: sin(dibujo.banquinas, ids("banquina")),
    capas: dibujo.capas
      .map((c) => ({ ...c, tramos: c.tramos.filter((t) => !muros.has(t.muroId)) }))
      .filter((c, i) => c.tramos.length > 0 || dibujo.capas[i].tramos.length === 0),
    caras: Object.fromEntries(
      Object.entries(dibujo.caras).flatMap(([clave, lista]) => {
        const [muroId, lado, ambienteId = ""] = clave.split("|");
        if (muros.has(muroId)) return [];
        // Las caras que daban a un ambiente borrado pasan a no dar a ninguno.
        if (ambientes.has(ambienteId)) {
          const otra = `${muroId}|${lado}|`;
          return otra in dibujo.caras ? [] : [[otra, lista]];
        }
        return [[clave, lista]];
      })
    ),
    estructura: {
      ...dibujo.estructura,
      columnas: sin(dibujo.estructura.columnas, ids("columna")),
      vigas: sin(dibujo.estructura.vigas, ids("viga")),
      losas: sin(dibujo.estructura.losas, ids("losa")),
    },
    electricidad: {
      ...dibujo.electricidad,
      bocas: dibujo.electricidad.bocas.filter((b) => !bocas.has(b.id) && !(b.en === "muro" && muros.has(b.muroId))),
    },
    herreria: {
      ...dibujo.herreria,
      tramos: sin(dibujo.herreria.tramos, tramos),
      modulos: dibujo.herreria.modulos.filter((m) => !tramos.has(m.tramoId)),
    },
    superficies: sin(dibujo.superficies, ids("superficie")),
    bases: sin(dibujo.bases, ids("base")),
  };
}

// ---- Elegir con un rectángulo ---------------------------------------------------

export type Rectangulo = { min: Punto; max: Punto };

function dentro(p: Punto, r: Rectangulo): boolean {
  return p.x >= r.min.x && p.x <= r.max.x && p.y >= r.min.y && p.y <= r.max.y;
}

function seCortan(a: Punto, b: Punto, c: Punto, d: Punto): boolean {
  const lado = (p: Punto, q: Punto, r: Punto) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = lado(c, d, a);
  const d2 = lado(c, d, b);
  const d3 = lado(a, b, c);
  const d4 = lado(a, b, d);
  return d1 * d2 <= 0 && d3 * d4 <= 0;
}

function bordesDe(r: Rectangulo): [Punto, Punto][] {
  const a = r.min;
  const b = { x: r.max.x, y: r.min.y };
  const c = r.max;
  const d = { x: r.min.x, y: r.max.y };
  return [
    [a, b],
    [b, c],
    [c, d],
    [d, a],
  ];
}

/** Si la figura —una línea abierta o un contorno cerrado— entra en el
 *  rectángulo: entera, o tocándolo. */
function entra(puntos: Punto[], cerrada: boolean, r: Rectangulo, entero: boolean): boolean {
  if (puntos.length === 0) return false;
  if (entero) return puntos.every((p) => dentro(p, r));
  if (puntos.some((p) => dentro(p, r))) return true;
  const n = puntos.length;
  const lados = cerrada ? n : n - 1;
  for (let i = 0; i < lados; i++) {
    const a = puntos[i];
    const b = puntos[(i + 1) % n];
    if (bordesDe(r).some(([c, d]) => seCortan(a, b, c, d))) return true;
  }
  // El rectángulo entero adentro de un contorno.
  if (cerrada && n >= 3) {
    let adentro = false;
    const q = r.min;
    for (let i = 0, k = n - 1; i < n; k = i++) {
      const pi = puntos[i];
      const pk = puntos[k];
      if (pi.y > q.y !== pk.y > q.y && q.x < ((pk.x - pi.x) * (q.y - pi.y)) / (pk.y - pi.y) + pi.x) {
        adentro = !adentro;
      }
    }
    return adentro;
  }
  return false;
}

/**
 * Lo que agarra un rectángulo, como en un programa de dibujo: de izquierda a
 * derecha, lo que queda entero adentro (`entero`); de derecha a izquierda, lo
 * que toca. `ve` dice qué clases están a la vista: lo oculto no se elige.
 * `huellas` son las de las columnas y las bases, para mirarlas por su forma.
 */
export function piezasEnRectangulo(
  dibujo: Dibujo,
  r: Rectangulo,
  entero: boolean,
  ve: (tipo: TipoDePieza, de?: Superficie) => boolean,
  huellas: Map<string, Punto[]>
): Pieza[] {
  const piezas: Pieza[] = [];
  const sumar = (tipo: TipoDePieza, id: string, puntos: Punto[], cerrada: boolean) => {
    if (entra(puntos, cerrada, r, entero)) piezas.push({ tipo, id });
  };
  if (ve("muro")) for (const m of dibujo.muros) sumar("muro", m.id, [m.a, m.b], false);
  if (ve("ambiente")) for (const a of dibujo.ambientes) sumar("ambiente", a.id, a.puntos, true);
  if (ve("cajon")) for (const c of dibujo.cajones) sumar("cajon", c.id, c.puntos, true);
  if (ve("banquina")) for (const b of dibujo.banquinas) sumar("banquina", b.id, b.puntos, true);
  if (ve("herreria")) for (const t of dibujo.herreria.tramos) sumar("herreria", t.id, [t.a, t.b], false);
  if (ve("columna")) {
    for (const c of dibujo.estructura.columnas) sumar("columna", c.id, huellas.get(c.id) ?? [c.p], true);
  }
  if (ve("viga")) for (const v of dibujo.estructura.vigas) sumar("viga", v.id, [v.a, v.b], false);
  if (ve("losa")) for (const l of dibujo.estructura.losas) sumar("losa", l.id, l.puntos, true);
  if (ve("base")) for (const b of dibujo.bases) sumar("base", b.id, huellas.get(b.id) ?? [b.p], true);
  if (ve("boca")) {
    for (const b of dibujo.electricidad.bocas) if (b.en === "techo") sumar("boca", b.id, [b.p], false);
  }
  for (const s of dibujo.superficies) if (ve("superficie", s)) sumar("superficie", s.id, s.puntos, true);
  return piezas;
}

/** Cuántas de cada cosa, para el panel: "4 muros · 2 ambientes". */
export function resumenDePiezas(dibujo: Dibujo, piezas: Pieza[]): string {
  const j = juegoDe(dibujo, piezas);
  const partes: [number, string, string][] = [
    [j.muros.length, "muro", "muros"],
    [j.aberturas.length, "abertura", "aberturas"],
    [j.ambientes.length, "ambiente", "ambientes"],
    [j.cajones.length, "cajón", "cajones"],
    [j.banquinas.length, "banquina", "banquinas"],
    [j.tramos.length, "baranda", "barandas"],
    [j.columnas.length, "columna", "columnas"],
    [j.vigas.length, "viga", "vigas"],
    [j.losas.length, "losa", "losas"],
    [j.bases.length, "base", "bases"],
    [j.bocasEnMuro.length + j.centros.length, "boca", "bocas"],
    [j.superficies.length, "superficie", "superficies"],
  ];
  return partes
    .filter(([n]) => n > 0)
    .map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`)
    .join(" · ");
}
