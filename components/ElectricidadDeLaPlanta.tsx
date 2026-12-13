"use client";

/**
 * Lo de la electricidad en el editor de plantas: cómo se dibujan las bocas en
 * el plano y lo que se ve de ellas en el panel. Las cuentas y el modelo están
 * en `lib/planta-electricidad.ts`; el editor decide cuándo se ponen, se eligen
 * y se arrastran.
 */

import { useState } from "react";

import {
  BotonIcono,
  CampoNumero,
  Desplegable,
  Encabezado,
  Fila,
  Seccion,
  SelectorDeTarea,
} from "@/components/PanelPropiedades";
import { formatMetros } from "@/lib/format";
import type { Punto } from "@/lib/planta-dibujo";
import {
  ALTURAS_DE_BOCA,
  CAJAS,
  COLORES,
  LUGARES,
  MODULOS,
  MODULOS_DIN,
  MONTAJES,
  colorDeSimbolo,
  esTablero,
  llevaArmado,
  piezaDeGabinete,
  sistemaDe,
  vaEn,
  type Gabinete,
  armadoDe,
  colorDe,
  losQueEntran,
  ocupados,
  armadosEnLista,
  contarBocas,
  modulosDelSimbolo,
  moduloDe,
  nombreDeBoca,
  simboloDelArmado,
  sumarArmados,
  nBocas,
  puntoDeBoca,
  simboloDe,
  simbolosDe,
  tareaEfectiva,
  tareaPropia,
  type Boca,
  type Color,
  type BocaEnMuro,
  type Caja,
  type Modulo,
  type Simbolo,
} from "@/lib/planta-electricidad";

/** El rojo de las referencias de instalación eléctrica: todo lo de electricidad
 *  en el plano —símbolos, líneas y cotas— va en este color, tenga tarea o no. */
export const ELECTRICIDAD = "#e8401c";
/** El de la boca elegida: el mismo azul que el resto de lo que se elige. */
const ELEGIDA = "#2563eb";

export type TareaDeBoca = { id: string; nombre: string; rubro: string; unidad: string };

/** Con qué sale la próxima boca. */
export type MoldeDeBoca = {
  tarea: string | null;
  caja: Caja;
  altura: number;
  simbolo: Simbolo;
  modulos: Modulo[];
  horizontal: boolean;
  color: Color;
  gabinete: Gabinete;
};

/** Dónde se dibuja cada boca en muro: el punto de su cara y hacia dónde mira. */
export type PosicionDeBoca = { punto: Punto; normal: Punto; direccion: Punto };

/**
 * Dónde queda cada boca en muro sobre el plano, por el cuerpo de su muro.
 * Una boca cuyo muro no tiene cuerpo no se dibuja.
 */
export function posicionesDeBocas(
  bocas: Boca[],
  cuerpos: Map<string, { ejeA: Punto; ejeB: Punto; grosor: number }>
): Map<string, PosicionDeBoca> {
  const salida = new Map<string, PosicionDeBoca>();
  for (const b of bocas) {
    if (b.en !== "muro") continue;
    const cuerpo = cuerpos.get(b.muroId);
    if (cuerpo) salida.set(b.id, puntoDeBoca(b, cuerpo.ejeA, cuerpo.ejeB, cuerpo.grosor));
  }
  return salida;
}

// ---- Los símbolos -------------------------------------------------------------
//
// Se dibujan en un sistema propio, en píxeles de pantalla: x a lo largo del
// muro, y hacia afuera de su cara, con el origen sobre la cara. Así cada
// símbolo se escribe una sola vez y queda de pie contra su muro, gire como
// gire. Los de techo se dibujan centrados en su punto.

/** Cuánto del símbolo sale del muro: donde se centra lo que se agarra. */
const ALTO_EN_MURO = 14;
const K = 0.5523; // Un cuarto de círculo con una Bézier.

/** Media circunferencia hacia afuera, de centro (cx, cy). Con Béziers y no con
 *  un arco: un arco cambia de lado cuando el símbolo se espeja. */
function mediaVuelta(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy}C${cx - r} ${cy + K * r} ${cx - K * r} ${cy + r} ${cx} ${cy + r}C${cx + K * r} ${cy + r} ${cx + r} ${cy + K * r} ${cx + r} ${cy}`;
}

/** El brazo de una llave: del punto, inclinado `grados`, con su remate. Con
 *  `remates` 2 es el de combinación. */
function brazo(grados: number, remates = 1) {
  const a = (grados * Math.PI) / 180;
  const dir = { x: Math.sin(a), y: Math.cos(a) };
  const perp = { x: -dir.y, y: dir.x };
  const desde = { x: 0, y: 4 };
  const punta = { x: desde.x + dir.x * 9, y: desde.y + dir.y * 9 };
  let d = `M${desde.x} ${desde.y}L${punta.x} ${punta.y}`;
  for (let i = 0; i < remates; i++) {
    const p = { x: punta.x - dir.x * 3 * i, y: punta.y - dir.y * 3 * i };
    d += `M${p.x} ${p.y}L${p.x + perp.x * 4} ${p.y + perp.y * 4}`;
  }
  return d;
}

/** Hacia dónde va cada brazo de una llave, según cuántas teclas tiene. */
const ABANICO_DE_BRAZOS = [[15], [-24, 24], [-32, 0, 32], [-39, -13, 13, 39]];

/** El círculo con una cruz en diagonal: el extractor. */
function equis(cx: number, cy: number, r: number) {
  const d = r * Math.SQRT1_2;
  return `M${cx - d} ${cy - d}L${cx + d} ${cy + d}M${cx + d} ${cy - d}L${cx - d} ${cy + d}`;
}

/**
 * Los trazos de un símbolo, en su sistema propio. `caja` sólo cuenta para la
 * caja sin símbolo, que se dibuja del ancho de su tapa.
 */
function Trazos({
  simbolo,
  en,
  caja,
  modulos,
  color,
  punteado,
}: {
  simbolo: Simbolo;
  en: "muro" | "techo";
  caja: Caja;
  /** Lo que lleva la tapa: una llave se dibuja con un brazo por tecla. */
  modulos?: readonly Modulo[];
  color: string;
  punteado?: string;
}) {
  const linea = { fill: "none", stroke: color, strokeWidth: 1.4, strokeDasharray: punteado, strokeLinecap: "round" as const };
  const lleno = { fill: color, stroke: color, strokeWidth: 1 };
  const blanco = { ...linea, fill: "#ffffff" };
  const tallo = <path d="M0 0L0 2" {...linea} />;
  switch (simbolo) {
    case "tug":
    case "tue":
      return (
        <>
          {simbolo === "tue" && <path d={`M0 1.5L6 1.5C6 ${1.5 + K * 6} ${K * 6} 7.5 0 7.5Z`} {...lleno} />}
          <path d={`M-8 1.5L8 1.5${mediaVuelta(0, 1.5, 6)}M0 7.5L0 11`} {...linea} />
        </>
      );
    case "llave":
    case "llave2":
    case "llave3":
    case "combinacion": {
      // Un brazo por tecla de la tapa, y el de combinación con su doble
      // remate (pedido del usuario, 13/12/2026: una de un efecto y otra de
      // combinación se tienen que ver así en el plano). Sin teclas armadas,
      // los del símbolo.
      const teclas = (modulos ?? []).filter((m) => m === "tecla" || m === "combinacion");
      const deCombinacion =
        teclas.length > 0 ? teclas.map((m) => m === "combinacion") : { llave: [false], llave2: [false, false], llave3: [false, false, false], combinacion: [true] }[simbolo];
      const n = Math.min(deCombinacion.length, ABANICO_DE_BRAZOS.length);
      const angulos = n === 1 ? [deCombinacion[0] ? 18 : 15] : ABANICO_DE_BRAZOS[n - 1];
      const brazos = angulos.map((g, i) => brazo(g, deCombinacion[i] ? 2 : 1));
      return (
        <>
          {deCombinacion.some(Boolean) && <path d="M-5 1L5 1" {...linea} />}
          <path d={brazos.join("")} {...linea} />
          <circle cx={0} cy={4} r={2.2} {...lleno} />
        </>
      );
    }
    case "sensor": {
      const rayos = [-60, -30, 0, 30, 60]
        .map((g) => {
          const a = (g * Math.PI) / 180;
          return `M${Math.sin(a) * 3} ${2 + Math.cos(a) * 3}L${Math.sin(a) * 11} ${2 + Math.cos(a) * 11}`;
        })
        .join("");
      return (
        <>
          <path d={`M-3 2L3 2${rayos}`} {...linea} />
          <circle cx={0} cy={2} r={1.6} {...lleno} />
        </>
      );
    }
    case "aplique":
      return (
        <>
          <path d="M0 0L0 3" {...linea} />
          <circle cx={0} cy={8} r={5} {...lleno} />
        </>
      );
    case "techo":
      return (
        <>
          <path d="M-9 0L9 0M0 -9L0 9" {...linea} />
          <circle cx={0} cy={0} r={5} {...lleno} />
        </>
      );
    case "piso":
      return (
        <>
          <path d="M0 -10L10 0L0 10L-10 0Z" {...blanco} />
          <circle cx={0} cy={0} r={5} {...lleno} />
        </>
      );
    case "led":
      return <path d="M-12 -2.5L12 -2.5L12 2.5L-12 2.5Z" {...blanco} />;
    case "pulsador":
      return (
        <>
          {tallo}
          <circle cx={0} cy={7} r={5} {...blanco} />
          <path d={`${mediaVuelta(0, 7, 5)}Z`} {...lleno} />
        </>
      );
    case "timbre":
      return (
        <>
          {tallo}
          <circle cx={0} cy={7} r={5} {...blanco} />
          <path d={`${mediaVuelta(0, 7, 5)}Z`} {...lleno} />
        </>
      );
    case "campanilla": {
      // En el muro con su tallo; en el cielorraso, centrada en su punto.
      const cy = en === "muro" ? 7 : 0;
      return (
        <>
          {en === "muro" && tallo}
          <circle cx={0} cy={cy} r={5} {...blanco} />
          <circle cx={0} cy={cy} r={1.6} {...lleno} />
        </>
      );
    }
    case "portero":
      // El frente del portero: la caja con su rejilla.
      return (
        <>
          {tallo}
          <path d="M-6 2L6 2L6 12L-6 12Z" {...blanco} />
          <path d="M-3 5L3 5M-3 7L3 7M-3 9L3 9" {...linea} />
        </>
      );
    case "tv":
      // La pantalla sobre su pie.
      return (
        <>
          {tallo}
          <path d="M-7 4L7 4L7 12L-7 12Z" {...blanco} />
          <path d="M-3 2L3 2" {...linea} />
        </>
      );
    case "datos":
      // El triángulo lleno de las referencias de teléfono y datos.
      return (
        <>
          {tallo}
          <path d="M-6 2L6 2L0 11Z" {...lleno} />
        </>
      );
    case "tableroPrincipal":
      return <path d="M-9 0L9 0L9 6L-9 6Z" {...lleno} />;
    case "extractor": {
      const cy = en === "muro" ? 7 : 0;
      return (
        <>
          {en === "muro" && tallo}
          <circle cx={0} cy={cy} r={5} {...blanco} />
          <path d={equis(0, cy, 5)} {...linea} />
        </>
      );
    }
    case "tablero":
      return (
        <>
          <path d="M-9 0L9 0L9 6L-9 6Z" {...blanco} />
          <path d="M-9 0L9 0L9 6Z" {...lleno} />
        </>
      );
    case "caja": {
      const medio = caja === "mignon" ? 4.5 : 6.5;
      return <path d={`M${-medio} 0L${medio} 0L${medio} 7L${-medio} 7Z`} {...(punteado ? blanco : lleno)} strokeDasharray={punteado} />;
    }
  }
}

/** Cuánto más afuera va cada escalón: un símbolo y un respiro. */
const PASO_ADELANTE = ALTO_EN_MURO + 5;
/** Más cerca que esto a lo largo del muro, dos símbolos se pisan. En píxeles
 *  de pantalla, como los símbolos. */
const ANCHO_DE_SIMBOLO = 20;

/** Una caja en muro, para escalonarla: dónde cae y a qué altura. */
export type CajaParaEscalonar = { id: string; muroId: string; lado: 1 | -1; altura: number; posicion: PosicionDeBoca };

/**
 * Cuánto se corre hacia afuera el símbolo de cada caja en muro, en píxeles de
 * pantalla, para que no se pise con otra.
 *
 * En planta, una toma a 0,30 y una llave a 1,10 en el mismo lugar del muro
 * caen una sobre la otra. Como en un plano a mano, se escalonan hacia afuera
 * de la cara: **la más baja contra el muro** y cada una de más arriba un
 * escalón más adelante, con una línea fina hasta su lugar en el muro. Se
 * juntan las de la misma cara que quedan a menos de un símbolo una de otra
 * —encadenadas: tres seguidas cuentan como un montón—. Como los símbolos son
 * de tamaño de pantalla, lo que se pisa depende del zoom.
 */
export function escalonesDeBocas(cajas: CajaParaEscalonar[], u: number): Map<string, number> {
  const porCara = new Map<string, CajaParaEscalonar[]>();
  for (const c of cajas) {
    const clave = `${c.muroId}|${c.lado}`;
    porCara.set(clave, [...(porCara.get(clave) ?? []), c]);
  }
  const salida = new Map<string, number>();
  const sobreElMuro = (c: CajaParaEscalonar) =>
    c.posicion.punto.x * c.posicion.direccion.x + c.posicion.punto.y * c.posicion.direccion.y;
  for (const cara of porCara.values()) {
    const enOrden = [...cara].sort((p, q) => sobreElMuro(p) - sobreElMuro(q));
    let monton: CajaParaEscalonar[] = [];
    const cerrar = () => {
      monton
        .sort((p, q) => p.altura - q.altura || p.id.localeCompare(q.id))
        .forEach((c, i) => salida.set(c.id, i * PASO_ADELANTE));
      monton = [];
    };
    let anterior = -Infinity;
    for (const c of enOrden) {
      const k = sobreElMuro(c);
      if (k - anterior > ANCHO_DE_SIMBOLO * u) cerrar();
      monton.push(c);
      anterior = k;
    }
    cerrar();
  }
  return salida;
}

/** Dónde queda el medio de un símbolo en su sistema propio: lo que se centra
 *  al dibujarlo en el techo o en un botón, y lo que se rodea al elegirlo. */
const medioDe = (en: "muro" | "techo") => (en === "muro" ? ALTO_EN_MURO / 2 : 0);

/**
 * El símbolo de una boca, de tamaño fijo en la pantalla, el de las
 * referencias de instalación eléctrica. Todo en rojo, como la lámina: una
 * boca a definir se distingue por el trazo punteado.
 */
export function SimboloDeBoca({
  boca,
  posicion,
  u,
  elegida = false,
  fantasma = false,
  adelante = 0,
}: {
  boca: { en: Boca["en"]; simbolo: Simbolo; caja: Caja; tarea: string | null; modulos?: readonly Modulo[] };
  posicion: PosicionDeBoca | { punto: Punto; normal?: undefined; direccion?: undefined };
  u: number;
  elegida?: boolean;
  fantasma?: boolean;
  /** Cuánto se corre afuera de la cara, en píxeles de pantalla, para no
   *  pisarse con otra caja (`escalonesDeBocas`). */
  adelante?: number;
}) {
  const { punto, normal, direccion } = posicion;
  const enMuro = boca.en === "muro" && normal && direccion;
  // x a lo largo del muro e y hacia afuera; en el techo, y hacia arriba de la
  // pantalla, para que lo que no es simétrico quede como en las referencias.
  const matriz = enMuro
    ? `matrix(${direccion.x * u} ${direccion.y * u} ${normal.x * u} ${normal.y * u} ${punto.x} ${punto.y})`
    : `matrix(${u} 0 0 ${-u} ${punto.x} ${punto.y})`;
  const en = enMuro ? "muro" : "techo";
  const corrido = enMuro ? adelante : 0;
  const color = colorDeSimbolo(boca.simbolo);
  return (
    <g transform={matriz} opacity={fantasma ? 0.5 : 1}>
      {/* La línea que la ata a su lugar en el muro. */}
      {corrido > 0 && <path d={`M0 0L0 ${corrido}`} stroke={color} strokeWidth={0.8} strokeDasharray="2 2" fill="none" />}
      {elegida && <circle cx={0} cy={medioDe(en) + corrido} r={13} fill="none" stroke={ELEGIDA} strokeWidth={2} />}
      <g transform={corrido > 0 ? `translate(0 ${corrido})` : undefined}>
        <Trazos
          simbolo={boca.simbolo}
          en={en}
          caja={boca.caja}
          modulos={boca.modulos}
          color={color}
          punteado={boca.tarea === null ? "3 2" : undefined}
        />
      </g>
    </g>
  );
}

/** El símbolo suelto, para los botones y las listas del panel. En muro lleva
 *  un trazo del muro detrás, para que se lea de qué lado está. */
export function IconoDeSimbolo({
  simbolo,
  en,
  tamano = 24,
  color = colorDeSimbolo(simbolo),
}: {
  simbolo: Simbolo;
  en: "muro" | "techo";
  tamano?: number;
  color?: string;
}) {
  return (
    <svg width={tamano} height={tamano} viewBox="-14 -14 28 28" aria-hidden style={{ flex: "none" }}>
      {en === "muro" && <path d="M-14 8L14 8" stroke="#bbbbbb" strokeWidth={3} />}
      <g transform={en === "muro" ? "translate(0 7) scale(1 -1)" : "scale(1 -1)"}>
        <Trazos simbolo={simbolo} en={en} caja="rectangular" color={color} />
      </g>
    </svg>
  );
}

/**
 * Todas las bocas de la planta. Fuera del modo Electricidad se ven atenuadas
 * y no se tocan, como la estructura en el modo de arquitectura.
 */
export function BocasEnElPlano({
  bocas,
  posiciones,
  escalones,
  u,
  elegida,
  tocable,
  atenuadas,
  alTocar,
}: {
  bocas: Boca[];
  posiciones: Map<string, PosicionDeBoca>;
  /** Cuánto se corre afuera cada caja en muro (`escalonesDeBocas`). */
  escalones: Map<string, number>;
  u: number;
  elegida: string | null;
  tocable: boolean;
  atenuadas: boolean;
  alTocar: (e: React.PointerEvent, boca: Boca) => void;
}) {
  return (
    <g opacity={atenuadas ? 0.45 : 1}>
      {bocas.map((b) => {
        const enMuro = b.en === "muro" ? posiciones.get(b.id) : undefined;
        if (b.en === "muro" && !enMuro) return null;
        const posicion = enMuro ?? { punto: (b as { p: Punto }).p };
        // Hacia afuera de la cara, medio símbolo y su escalón: su centro.
        const adelante = escalones.get(b.id) ?? 0;
        const medio = (medioDe(b.en) + adelante) * u;
        const agarre = enMuro
          ? { x: enMuro.punto.x + enMuro.normal.x * medio, y: enMuro.punto.y + enMuro.normal.y * medio }
          : posicion.punto;
        return (
          <g
            key={b.id}
            style={{ pointerEvents: tocable ? "auto" : "none", cursor: tocable ? "move" : undefined }}
            onPointerDown={(e) => {
              if (!tocable || e.button !== 0) return;
              e.stopPropagation();
              alTocar(e, b);
            }}
          >
            {/* Lo que se agarra es más grande que el dibujo: un símbolo de
                pocos píxeles no se acierta con el mouse. */}
            {tocable && <circle cx={agarre.x} cy={agarre.y} r={12 * u} fill="transparent" />}
            <SimboloDeBoca
              boca={{
                en: b.en,
                simbolo: b.simbolo,
                tarea: b.tarea,
                caja: b.en === "muro" ? b.caja : "rectangular",
                modulos: b.en === "muro" ? b.modulos : undefined,
              }}
              posicion={posicion}
              u={u}
              elegida={b.id === elegida}
              adelante={adelante}
            />
          </g>
        );
      })}
    </g>
  );
}

/**
 * Las cotas de una caja en muro: de su eje a cada borde del tramo libre de su
 * cara —la esquina, el muro que llega, el vano de una puerta—, como en un
 * plano. Con `alCambiar`, cada número se toca y se escribe la medida: la caja
 * se corre para quedar a esa distancia de ese borde.
 *
 * `a` y `b` son los dos bordes sobre la cara, `caja` el eje de la caja sobre
 * la cara y `normal` hacia dónde mira, todo en el plano.
 */
export function CotasDeBoca({
  caja,
  a,
  b,
  normal,
  u,
  mpp,
  fantasma = false,
  separacion = 0,
  alCambiar,
}: {
  caja: Punto;
  a: Punto;
  b: Punto;
  normal: Punto;
  u: number;
  mpp: number;
  fantasma?: boolean;
  /** Cuánto más afuera va, en píxeles de pantalla: dos cadenas de cotas en
   *  la misma cara no se pisan. */
  separacion?: number;
  alCambiar?: (borde: "a" | "b", metros: number) => void;
}) {
  const [editando, setEditando] = useState<"a" | "b" | null>(null);
  const [texto, setTexto] = useState("");
  const color = ELECTRICIDAD;
  // Afuera del símbolo, para no taparlo.
  const afuera = (ALTO_EN_MURO + 9 + separacion) * u;
  const p = (q: Punto, k = afuera) => ({ x: q.x + normal.x * k, y: q.y + normal.y * k });
  const tramos = (
    [
      ["a", a],
      ["b", b],
    ] as const
  ).map(([borde, extremo]) => ({ borde, extremo, metros: Math.hypot(extremo.x - caja.x, extremo.y - caja.y) * mpp }));

  const aplicar = (borde: "a" | "b") => {
    const metros = Number(texto.replace(",", ".").replace(/[^\d.]/g, ""));
    setEditando(null);
    if (texto.trim() !== "" && Number.isFinite(metros) && metros >= 0) alCambiar?.(borde, metros);
  };

  // La marca de arquitecto: un trazo a 45° en cada punta de la cota.
  const largo = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const d = { x: (b.x - a.x) / largo, y: (b.y - a.y) / largo };
  const marca = (q: Punto) => {
    const t = 4 * u;
    const m = { x: (d.x + normal.x) * t, y: (d.y + normal.y) * t };
    return `M${q.x - m.x} ${q.y - m.y}L${q.x + m.x} ${q.y + m.y}`;
  };
  const referencias = [a, caja, b]
    .map((q) => {
      const desde = p(q, 3 * u);
      const hasta = p(q, afuera + 4 * u);
      return `M${desde.x} ${desde.y}L${hasta.x} ${hasta.y}`;
    })
    .join("");

  return (
    <g opacity={fantasma ? 0.55 : 1}>
      <g style={{ pointerEvents: "none" }}>
        <path d={referencias} stroke={color} strokeWidth={0.7 * u} fill="none" />
        <path
          d={`M${p(a).x} ${p(a).y}L${p(b).x} ${p(b).y}${marca(p(a))}${marca(p(caja))}${marca(p(b))}`}
          stroke={color}
          strokeWidth={0.9 * u}
          fill="none"
        />
      </g>
      {tramos.map(({ borde, extremo, metros }) => {
        if (metros < 0.005) return null;
        const medio = p({ x: (extremo.x + caja.x) / 2, y: (extremo.y + caja.y) / 2 }, afuera + 9 * u);
        if (editando === borde) {
          const ancho = 64;
          const alto = 22;
          return (
            <foreignObject
              key={borde}
              x={medio.x - (ancho / 2) * u}
              y={medio.y - (alto / 2) * u}
              width={ancho * u}
              height={alto * u}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {/* El campo, de tamaño de pantalla gire el zoom como gire. */}
              <div style={{ width: ancho, height: alto, transform: `scale(${u})`, transformOrigin: "0 0" }}>
                <input
                  autoFocus
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => aplicar(borde)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") aplicar(borde);
                    if (e.key === "Escape") setEditando(null);
                  }}
                  aria-label="Distancia al borde, en metros"
                  style={campoDeCota}
                />
              </div>
            </foreignObject>
          );
        }
        return (
          <text
            key={borde}
            x={medio.x}
            y={medio.y + 4 * u}
            textAnchor="middle"
            fontSize={11 * u}
            fontWeight={600}
            fill={color}
            stroke="#ffffff"
            strokeWidth={3 * u}
            paintOrder="stroke"
            style={{
              pointerEvents: alCambiar ? "auto" : "none",
              cursor: alCambiar ? "text" : undefined,
              textDecoration: alCambiar ? "underline dotted" : undefined,
            }}
            onPointerDown={(e) => {
              if (!alCambiar || e.button !== 0) return;
              e.stopPropagation();
              // Sin esto el clic enfoca el plano y el campo se cierra solo.
              e.preventDefault();
              setTexto(String(Math.round(metros * 100) / 100).replace(".", ","));
              setEditando(borde);
            }}
          >
            {alCambiar && <title>Tocá para escribir la distancia</title>}
            {formatMetros(metros)}
          </text>
        );
      })}
    </g>
  );
}

/**
 * Las cotas de un centro: de su punto a la cara del muro en cada una de las
 * cuatro direcciones (`cortesDeCentro`). Con `alCambiar`, cada número se toca
 * y se escribe la medida: el centro se corre para quedar a esa distancia de
 * esa pared, sin moverse en la otra dirección.
 */
export function CotasDeCentro({
  centro,
  cortes,
  u,
  mpp,
  fantasma = false,
  alCambiar,
}: {
  centro: Punto;
  cortes: { direccion: Punto; hasta: Punto }[];
  u: number;
  mpp: number;
  fantasma?: boolean;
  alCambiar?: (corte: { direccion: Punto; hasta: Punto }, metros: number) => void;
}) {
  const [editando, setEditando] = useState<number | null>(null);
  const [texto, setTexto] = useState("");
  const color = ELECTRICIDAD;
  // Desde afuera del símbolo, para no taparlo.
  const libre = 11 * u;

  const aplicar = (i: number) => {
    const metros = Number(texto.replace(",", ".").replace(/[^\d.]/g, ""));
    setEditando(null);
    if (texto.trim() !== "" && Number.isFinite(metros) && metros >= 0) alCambiar?.(cortes[i], metros);
  };

  return (
    <g opacity={fantasma ? 0.55 : 1}>
      {cortes.map(({ direccion: d, hasta }, i) => {
        const metros = Math.hypot(hasta.x - centro.x, hasta.y - centro.y) * mpp;
        if (metros < 0.005) return null;
        const desde = { x: centro.x + d.x * libre, y: centro.y + d.y * libre };
        // La marca de arquitecto, a 45°, en la pared.
        const n = { x: -d.y, y: d.x };
        const t = 4 * u;
        const m = { x: (d.x + n.x) * t, y: (d.y + n.y) * t };
        const marca = `M${hasta.x - m.x} ${hasta.y - m.y}L${hasta.x + m.x} ${hasta.y + m.y}`;
        // El número al costado de la línea, a mitad de camino.
        const medio = { x: (centro.x + hasta.x) / 2 + n.x * 9 * u, y: (centro.y + hasta.y) / 2 + n.y * 9 * u };
        return (
          <g key={i}>
            <path
              d={`M${desde.x} ${desde.y}L${hasta.x} ${hasta.y}${marca}`}
              stroke={color}
              strokeWidth={0.9 * u}
              fill="none"
              style={{ pointerEvents: "none" }}
            />
            {editando === i ? (
              <foreignObject
                x={medio.x - 32 * u}
                y={medio.y - 11 * u}
                width={64 * u}
                height={22 * u}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {/* El campo, de tamaño de pantalla gire el zoom como gire. */}
                <div style={{ width: 64, height: 22, transform: `scale(${u})`, transformOrigin: "0 0" }}>
                  <input
                    autoFocus
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onBlur={() => aplicar(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") aplicar(i);
                      if (e.key === "Escape") setEditando(null);
                    }}
                    aria-label="Distancia a la pared, en metros"
                    style={campoDeCota}
                  />
                </div>
              </foreignObject>
            ) : (
              <text
                x={medio.x}
                y={medio.y + 4 * u}
                textAnchor="middle"
                fontSize={11 * u}
                fontWeight={600}
                fill={color}
                stroke="#ffffff"
                strokeWidth={3 * u}
                paintOrder="stroke"
                style={{
                  pointerEvents: alCambiar ? "auto" : "none",
                  cursor: alCambiar ? "text" : undefined,
                  textDecoration: alCambiar ? "underline dotted" : undefined,
                }}
                onPointerDown={(e) => {
                  if (!alCambiar || e.button !== 0) return;
                  e.stopPropagation();
                  // Sin esto el clic enfoca el plano y el campo se cierra solo.
                  e.preventDefault();
                  setTexto(String(Math.round(metros * 100) / 100).replace(".", ","));
                  setEditando(i);
                }}
              >
                {alCambiar && <title>Tocá para escribir la distancia a la pared</title>}
                {formatMetros(metros)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

// ---- En el panel --------------------------------------------------------------

/** Sin tareas de electricidad en el catálogo no hay qué elegir: se dice cómo
 *  se crean. */
function SinTareas() {
  return (
    <p style={nota}>
      No hay tareas de Instalación Eléctrica por unidad en el catálogo. Creá «Boca de electricidad»
      y «Toma de electricidad» desde el cómputo, con «+ Crear tarea nueva», y cargales su
      composición: caño, cable, mano de obra. La caja, el bastidor, los módulos y la tapa los pone
      cada caja. Mientras tanto, las bocas quedan a definir.
    </p>
  );
}

const CAJAS_EN_LISTA = CAJAS.map((c) => ({ valor: c.valor, nombre: c.nombre }));

/** Los botones de las alturas de todos los días. */
function AlturasRapidas({ valor, alCambiar }: { valor: number; alCambiar: (altura: number) => void }) {
  return (
    <div style={alturas}>
      {ALTURAS_DE_BOCA.map((a) => (
        <button
          key={a.valor}
          type="button"
          onClick={() => alCambiar(a.valor)}
          title={`${a.nombre}: ${formatMetros(a.valor)}`}
          style={Math.abs(valor - a.valor) < 1e-6 ? alturaElegida : alturaBoton}
        >
          {a.nombre} {String(a.valor).replace(".", ",")}
        </button>
      ))}
    </div>
  );
}

/**
 * El armado de una caja, como se ve de frente: la tapa Cambre con su bastidor
 * —cuatro módulos la rectangular, dos la mignon— y lo que lleva puesto, cada
 * pieza del alto que ocupa (pedido del usuario, 13/12/2026: "un gráfico de 4
 * módulos y ahí voy agregando qué llevan"). Al lado, las piezas que se pueden
 * sumar: la que no entra en lo libre queda apagada. Tocar una pieza de la tapa
 * la saca. Arriba, si la caja va parada o acostada y el color. Abajo, lo que
 * lleva entera —es lo que va al desglose de su tarea—.
 */
function ArmadoDeLaCaja({
  boca,
  alCambiar,
}: {
  boca: { caja: Caja; horizontal: boolean; color: Color; simbolo: Simbolo; modulos: Modulo[] };
  alCambiar: (cambios: { modulos?: Modulo[]; horizontal?: boolean; color?: Color }) => void;
}) {
  const lugares = LUGARES[boca.caja];
  const libres = lugares - ocupados(boca.modulos);
  const piezas = armadoDe({ ...boca, en: "muro" } as Boca);
  const cuantas = new Map<string, number>();
  for (const p of piezas) cuantas.set(p, (cuantas.get(p) ?? 0) + 1);
  // La mignon es casi cuadrada: parada o acostada es lo mismo.
  const acostada = boca.caja === "rectangular" && boca.horizontal;
  return (
    <>
      <div style={filaDeArmado}>
        {boca.caja === "rectangular" ? (
          <div style={segmentos} role="group" aria-label="Cómo va la caja">
            {[
              { valor: false, nombre: "Vertical" },
              { valor: true, nombre: "Horizontal" },
            ].map((o) => (
              <button
                key={o.nombre}
                type="button"
                aria-pressed={boca.horizontal === o.valor}
                onClick={() => alCambiar({ horizontal: o.valor })}
                style={boca.horizontal === o.valor ? segmentoElegido : segmento}
              >
                {o.nombre}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div style={segmentos} role="group" aria-label="Color">
          {COLORES.map((c) => (
            <button
              key={c.valor}
              type="button"
              aria-pressed={boca.color === c.valor}
              onClick={() => alCambiar({ color: c.valor })}
              style={boca.color === c.valor ? segmentoElegido : segmento}
            >
              <span style={{ ...muestraDeColor, background: c.muestra }} />
              {c.nombre}
            </button>
          ))}
        </div>
      </div>
      <div style={armado}>
        <TapaCambre
          caja={boca.caja}
          acostada={acostada}
          color={colorDe(boca.color).muestra}
          modulos={boca.modulos}
          alSacar={(i) => alCambiar({ modulos: boca.modulos.filter((_, j) => j !== i) })}
        />
        <div style={paraSumar}>
          {MODULOS.map((m) => {
            const cabe = m.ocupa <= libres;
            return (
              <button
                key={m.valor}
                type="button"
                disabled={!cabe}
                onClick={() => alCambiar({ modulos: [...boca.modulos, m.valor] })}
                title={cabe ? `Sumar: ${m.nombre}` : `Ocupa ${m.ocupa} módulos y quedan ${libres}`}
                style={cabe ? piezaParaSumar : { ...piezaParaSumar, opacity: 0.4, cursor: "default" }}
              >
                <span>+ {m.nombre}</span>
                <span style={cuantosModulos}>{m.ocupa}</span>
              </button>
            );
          })}
        </div>
      </div>
      {piezas.length > 0 && (
        <p style={nota}>
          {Array.from(cuantas, ([p, n]) => (n > 1 ? `${n} × ${p}` : p)).join(" · ")}
        </p>
      )}
    </>
  );
}

/** El lado de un módulo en el dibujo de la tapa, en píxeles. */
const MODULO_EN_TAPA = 23;

/**
 * La tapa de frente: su marco del color elegido, la ventana del bastidor con
 * un renglón por módulo, y en ella cada pieza del largo que ocupa. Parada, los
 * módulos van uno abajo del otro; acostada, uno al lado del otro.
 */
function TapaCambre({
  caja,
  acostada,
  color,
  modulos,
  alSacar,
}: {
  caja: Caja;
  acostada: boolean;
  color: string;
  modulos: Modulo[];
  alSacar: (indice: number) => void;
}) {
  const lugares = LUGARES[caja];
  const borde = 14;
  const ventana = { largo: lugares * MODULO_EN_TAPA, ancho: 56 };
  // Las medidas de la tapa siguen a las de Cambre: 81 × 116 la de cuatro
  // módulos, 81 × 79 la mignon.
  const tapa = { largo: ventana.largo + borde * 2, ancho: ventana.ancho + borde * 2 };
  const ancho = acostada ? tapa.largo : tapa.ancho;
  const alto = acostada ? tapa.ancho : tapa.largo;
  /** Un tramo de la ventana, de `desde` y `cuantos` módulos, como rectángulo. */
  const tramo = (desde: number, cuantos: number) => {
    const a = borde + desde * MODULO_EN_TAPA;
    const l = cuantos * MODULO_EN_TAPA;
    return acostada
      ? { x: a, y: borde, w: l, h: ventana.ancho }
      : { x: borde, y: a, w: ventana.ancho, h: l };
  };
  // Cada pieza arranca donde terminan las de antes.
  const puestas = modulos.map((m, i) => ({ m, i, r: tramo(ocupados(modulos.slice(0, i)), moduloDe(m).ocupa) }));
  const usados = ocupados(modulos);
  const libres = Array.from({ length: Math.max(0, lugares - usados) }, (_, k) => tramo(usados + k, 1));
  return (
    <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} style={{ display: "block", flexShrink: 0 }}>
      <rect x={0.5} y={0.5} width={ancho - 1} height={alto - 1} rx={6} fill={color} stroke="#b9bcc2" />
      {libres.map((r, k) => (
        <rect
          key={`libre-${k}`}
          x={r.x + 2}
          y={r.y + 2}
          width={r.w - 4}
          height={r.h - 4}
          rx={3}
          fill="none"
          stroke="#c9ccd1"
          strokeDasharray="3 2"
        />
      ))}
      {puestas.map(({ m, i, r }) => (
        <g key={i} onClick={() => alSacar(i)} style={{ cursor: "pointer" }}>
          <title>{`${moduloDe(m).nombre} · tocá para sacarlo`}</title>
          <rect x={r.x + 1} y={r.y + 1} width={r.w - 2} height={r.h - 2} rx={3} fill={color} stroke="#8d9096" />
          <DibujoDeModulo modulo={m} cx={r.x + r.w / 2} cy={r.y + r.h / 2} acostada={acostada} />
        </g>
      ))}
    </svg>
  );
}

/** Cómo se ve de frente cada pieza, en su lugar de la tapa. */
function DibujoDeModulo({ modulo, cx, cy, acostada }: { modulo: Modulo; cx: number; cy: number; acostada: boolean }) {
  const trazo = { fill: "none", stroke: "#3f4247", strokeWidth: 1.3, strokeLinecap: "round" as const };
  // El enchufe de tres patas: las dos planas en V y la de tierra abajo.
  const enchufe = (x: number, y: number, r: number) => (
    <g>
      <circle cx={x} cy={y} r={r} {...trazo} />
      <path
        d={`M${x - r * 0.45} ${y - r * 0.45} L${x - r * 0.18} ${y + r * 0.05} M${x + r * 0.45} ${y - r * 0.45} L${x + r * 0.18} ${y + r * 0.05} M${x} ${y + r * 0.3} L${x} ${y + r * 0.65}`}
        {...trazo}
      />
    </g>
  );
  // A lo largo del bastidor: parada, hacia abajo; acostada, hacia el costado.
  const corrido = (d: number) => (acostada ? { x: cx + d, y: cy } : { x: cx, y: cy + d });
  const giro = acostada ? `rotate(90 ${cx} ${cy})` : undefined;
  switch (modulo) {
    case "toma":
      return enchufe(cx, cy, 13);
    case "toma20":
      return (
        <g>
          {enchufe(cx, cy, 15)}
          <circle cx={cx} cy={cy} r={18} fill="none" stroke="#3f4247" strokeWidth={0.8} strokeDasharray="2 2" />
        </g>
      );
    case "tomaDoble": {
      const a = corrido(-MODULO_EN_TAPA);
      const b = corrido(MODULO_EN_TAPA);
      return (
        <g>
          {enchufe(a.x, a.y, 13)}
          {enchufe(b.x, b.y, 13)}
        </g>
      );
    }
    case "tecla":
      return (
        <g transform={giro}>
          <rect x={cx - 18} y={cy - 6} width={36} height={12} rx={2} {...trazo} />
          <path d={`M${cx - 12} ${cy} L${cx - 7} ${cy}`} {...trazo} />
        </g>
      );
    case "combinacion":
      return (
        <g transform={giro}>
          <rect x={cx - 18} y={cy - 6} width={36} height={12} rx={2} {...trazo} />
          <path d={`M${cx - 3} ${cy - 2.5} L${cx} ${cy - 4.5} L${cx + 3} ${cy - 2.5} M${cx - 3} ${cy + 2.5} L${cx} ${cy + 4.5} L${cx + 3} ${cy + 2.5}`} {...trazo} />
        </g>
      );
    case "pulsador":
      return (
        <g>
          <circle cx={cx} cy={cy} r={6} {...trazo} />
          <circle cx={cx} cy={cy} r={2.5} fill="#3f4247" />
        </g>
      );
    case "tv":
      return (
        <g>
          <circle cx={cx} cy={cy} r={7} {...trazo} />
          <circle cx={cx} cy={cy} r={1.8} fill="#3f4247" />
        </g>
      );
    case "datos":
      return (
        <path
          d={`M${cx - 6} ${cy - 5} H${cx + 6} V${cy + 3} H${cx + 3} V${cy + 6} H${cx - 3} V${cy + 3} H${cx - 6} Z`}
          {...trazo}
        />
      );
  }
}

/** El botón elegido, del color de su instalación: verde las débiles. */
function elegidoDe(simbolo: Simbolo) {
  if (sistemaDe(simbolo) === "fuerza") return {};
  const color = colorDeSimbolo(simbolo);
  return { border: `1px solid ${color}`, background: `${color}14`, color };
}

/** Los símbolos de las referencias, para elegir qué es la boca. */
function SelectorDeSimbolo({
  en,
  valor,
  alElegir,
}: {
  /** Null: los que van en el muro y los que van en el techo. */
  en: "muro" | "techo" | null;
  valor: Simbolo;
  alElegir: (simbolo: Simbolo) => void;
}) {
  // Sólo los de su instalación: cada herramienta tiene los suyos (pedido del
  // usuario, 13/12/2026: el timbre y el TS salen de Caja en muro).
  return (
    <div style={simbolos}>
      {simbolosDe(en, sistemaDe(valor)).map((s) => (
        <button
          key={s.valor}
          type="button"
          title={s.nombre}
          aria-pressed={s.valor === valor}
          onClick={() => alElegir(s.valor)}
          style={s.valor === valor ? { ...simboloElegido, ...elegidoDe(s.valor) } : simboloBoton}
        >
          <IconoDeSimbolo simbolo={s.valor} en={en ?? (vaEn(s.valor, "muro") ? "muro" : "techo")} />
          <span style={{ fontSize: 10, lineHeight: 1.1 }}>{s.corto}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * La tarea que le corresponde a un símbolo: la de la última boca de ese
 * símbolo que ya tiene una o, si no hay, la del catálogo que lo nombra.
 *
 * Si ninguna lo nombra queda sin elegir —y cuenta en la de boca en general,
 * por el símbolo— en vez de quedar puesta: así, cuando se crea la tarea que
 * lo nombra ("Boca de portero eléctrico"), la toma sola. Antes quedaba fija en
 * "Boca de electricidad" (visto con el usuario, 13/12/2026).
 */
function tareaDelSimbolo(simbolo: Simbolo, bocas: Boca[], tareas: TareaDeBoca[]) {
  const ultima = [...bocas].reverse().find((b) => b.simbolo === simbolo && b.tarea !== null);
  return ultima?.tarea ?? tareaPropia(simbolo, tareas);
}

/**
 * Qué dice la opción vacía del desplegable de tarea: la tarea que sale del
 * símbolo, si hay una, o "A definir".
 */
function sinElegir(simbolo: Simbolo, tareas: TareaDeBoca[]) {
  const id = tareaEfectiva({ tarea: null, simbolo }, tareas);
  const nombre = tareas.find((t) => t.id === id)?.nombre;
  return nombre ? `${nombre} (por el símbolo)` : "A definir";
}

/** Las opciones de la herramienta: con qué sale la próxima boca. */
export function OpcionesDeBoca({
  en,
  molde,
  tareas,
  bocas,
  alCambiar,
}: {
  /** Null: las corrientes débiles, que van en el muro o en el cielorraso
   *  según dónde se haga clic. */
  en: "muro" | "techo" | null;
  molde: MoldeDeBoca;
  tareas: TareaDeBoca[];
  /** Las de la planta: de ahí sale la tarea que se repite con cada símbolo. */
  bocas: Boca[];
  alCambiar: (molde: MoldeDeBoca) => void;
}) {
  /** Al armar la tapa, lo que es la sigue: una tecla y una de combinación,
   *  llave de 2 efectos. La altura y la tarea, como al elegir el símbolo. */
  const cambiarArmado = (cambios: { modulos?: Modulo[]; horizontal?: boolean; color?: Color }) => {
    const simbolo = cambios.modulos ? simboloDelArmado(cambios.modulos, molde.simbolo) : null;
    alCambiar(
      simbolo && simbolo !== molde.simbolo
        ? {
            ...molde,
            ...cambios,
            simbolo,
            altura: Math.abs(molde.altura - simboloDe(molde.simbolo).altura) < 1e-6 ? simboloDe(simbolo).altura : molde.altura,
            tarea: tareaDelSimbolo(simbolo, bocas, tareas),
          }
        : { ...molde, ...cambios }
    );
  };
  // Las débiles van al muro si el símbolo puede y el clic cae en uno; si no,
  // al cielorraso.
  const enMuro = en === "muro" || (en === null && vaEn(molde.simbolo, "muro"));
  const tablero = esTablero(molde.simbolo);
  return (
    <>
      <Encabezado
        icono={en === "techo" ? "centro" : "boca"}
        color={colorDeSimbolo(molde.simbolo)}
        titulo={nombreDeBoca(molde)}
        detalle={
          en === "techo"
            ? "Un clic en el techo del ambiente"
            : en === null && vaEn(molde.simbolo, "techo")
              ? enMuro
                ? "Un clic sobre la cara del muro o en el cielorraso"
                : "Un clic en el cielorraso"
              : "Un clic sobre la cara del muro"
        }
      />
      <Seccion titulo="Qué es">
        <SelectorDeSimbolo
          en={en}
          valor={molde.simbolo}
          alElegir={(simbolo) =>
            alCambiar({
              ...molde,
              simbolo,
              altura: en !== "techo" ? simboloDe(simbolo).altura : molde.altura,
              tarea: tareaDelSimbolo(simbolo, bocas, tareas),
              modulos: modulosDelSimbolo(simbolo, molde.caja),
            })
          }
        />
      </Seccion>
      <Seccion titulo="Boca">
        <Fila icono="tarea" nombre="Tarea">
          <SelectorDeTarea
            valor={molde.tarea}
            tareas={tareas}
            vacio={sinElegir(molde.simbolo, tareas)}
            alCambiar={(tarea) => alCambiar({ ...molde, tarea })}
          />
        </Fila>
        {enMuro && (
          <>
            {!tablero && (
              <Fila icono="tipo" nombre="Caja">
                <Desplegable
                  valor={molde.caja}
                  opciones={CAJAS_EN_LISTA}
                  alCambiar={(caja) => alCambiar({ ...molde, caja, modulos: losQueEntran(molde.modulos, caja) })}
                />
              </Fila>
            )}
            <Fila icono="altura" nombre="Altura al eje">
              <CampoNumero
                valor={molde.altura}
                unidad="m"
                paso={0.05}
                alCambiar={(altura) => altura !== null && alCambiar({ ...molde, altura })}
              />
            </Fila>
            <AlturasRapidas valor={molde.altura} alCambiar={(altura) => alCambiar({ ...molde, altura })} />
          </>
        )}
        {en === "techo" && (
          <p style={nota}>
            {molde.simbolo === "piso"
              ? "Va al piso terminado."
              : "Va al cielorraso suspendido del ambiente, o al techo de la planta si no tiene."}
          </p>
        )}
      </Seccion>
      {tablero && <SeccionDeGabinete gabinete={molde.gabinete} alCambiar={(gabinete) => alCambiar({ ...molde, gabinete })} />}
      {enMuro && llevaArmado(molde.simbolo) && (
        <Seccion titulo="Armado · Cambre">
          <ArmadoDeLaCaja boca={molde} alCambiar={cambiarArmado} />
        </Seccion>
      )}
      {tareas.length === 0 && <SinTareas />}
    </>
  );
}

/** La ficha de la boca elegida. */
export function FichaDeBoca({
  boca,
  tareas,
  bocas,
  alturaDelCentro,
  otrasSinTarea,
  alCambiar,
  alPonerATodas,
  alBorrar,
}: {
  boca: Boca;
  tareas: TareaDeBoca[];
  bocas: Boca[];
  /** A qué altura queda un centro, y por qué: el cielorraso o el techo. */
  alturaDelCentro: string | null;
  /** Cuántas otras bocas de su símbolo no tienen tarea. */
  otrasSinTarea: number;
  alCambiar: (
    cambios: Partial<
      Pick<BocaEnMuro, "tarea" | "caja" | "altura" | "lado" | "simbolo" | "modulos" | "horizontal" | "color" | "gabinete">
    >
  ) => void;
  alPonerATodas: () => void;
  alBorrar: () => void;
}) {
  // La que cuenta: la elegida o, sin elegir, la de su símbolo.
  const efectiva = tareaEfectiva(boca, tareas);
  const nombre = tareas.find((t) => t.id === efectiva)?.nombre;
  const simbolo = simboloDe(boca.simbolo);
  // Al cambiar de símbolo, la altura sigue al símbolo si estaba en la del
  // anterior —si alguien la corrigió a mano, se respeta— y una boca sin
  // tarea toma la que le corresponde al nuevo.
  const cambiarSimbolo = (nuevo: Simbolo) =>
    alCambiar({
      simbolo: nuevo,
      ...(boca.en === "muro" && Math.abs(boca.altura - simbolo.altura) < 1e-6
        ? { altura: simboloDe(nuevo).altura }
        : {}),
      ...(boca.tarea === null ? { tarea: tareaDelSimbolo(nuevo, bocas, tareas) } : {}),
      // Lo que lleva sigue a lo que es: una toma que pasa a llave, su tecla.
      ...(boca.en === "muro" ? { modulos: modulosDelSimbolo(nuevo, boca.caja) } : {}),
    });
  /** Al armar la tapa, lo que es la sigue, con la altura y la tarea como al
   *  elegir el símbolo; lo armado queda como se armó. */
  const cambiarArmado = (cambios: { modulos?: Modulo[]; horizontal?: boolean; color?: Color }) => {
    const nuevo = cambios.modulos ? simboloDelArmado(cambios.modulos, boca.simbolo) : null;
    if (!nuevo || nuevo === boca.simbolo || boca.en !== "muro") {
      alCambiar(cambios);
      return;
    }
    alCambiar({
      ...cambios,
      simbolo: nuevo,
      ...(Math.abs(boca.altura - simbolo.altura) < 1e-6 ? { altura: simboloDe(nuevo).altura } : {}),
      ...(boca.tarea === null ? { tarea: tareaDelSimbolo(nuevo, bocas, tareas) } : {}),
    });
  };
  return (
    <>
      <Encabezado
        icono={boca.en === "muro" ? "boca" : "centro"}
        color={colorDeSimbolo(boca.simbolo)}
        titulo={nombreDeBoca(boca.en === "muro" ? boca : { simbolo: boca.simbolo })}
        detalle={efectiva === null ? "A definir" : nombre ?? "Tarea que ya no está"}
      >
        <BotonIcono icono="borrar" nombre="Eliminar la boca" onClick={alBorrar} peligro />
      </Encabezado>
      <Seccion titulo="Qué es">
        <SelectorDeSimbolo en={boca.en} valor={boca.simbolo} alElegir={cambiarSimbolo} />
      </Seccion>
      <Seccion titulo="Boca">
        <Fila icono="tarea" nombre="Tarea">
          <SelectorDeTarea
            valor={boca.tarea}
            tareas={tareas}
            vacio={sinElegir(boca.simbolo, tareas)}
            alCambiar={(tarea) => alCambiar({ tarea })}
          />
        </Fila>
        {boca.tarea !== null && otrasSinTarea > 0 && (
          <button type="button" onClick={alPonerATodas} style={enlace}>
            Ponérsela a {otrasSinTarea === 1 ? "la otra boca" : `las otras ${otrasSinTarea} bocas`} de{" "}
            {simbolo.nombre.toLowerCase()} a definir
          </button>
        )}
        {boca.en === "muro" ? (
          <>
            {!esTablero(boca.simbolo) && (
              <Fila icono="tipo" nombre="Caja">
                <Desplegable valor={boca.caja} opciones={CAJAS_EN_LISTA} alCambiar={(caja) => alCambiar({ caja })} />
              </Fila>
            )}
            <Fila icono="altura" nombre="Altura al eje">
              <CampoNumero
                valor={boca.altura}
                unidad="m"
                paso={0.05}
                alCambiar={(altura) => altura !== null && alCambiar({ altura })}
              />
            </Fila>
            <AlturasRapidas valor={boca.altura} alCambiar={(altura) => alCambiar({ altura })} />
            <button type="button" onClick={() => alCambiar({ lado: boca.lado === 1 ? -1 : 1 })} style={enlace}>
              Pasarla a la otra cara del muro
            </button>
          </>
        ) : (
          alturaDelCentro && <p style={nota}>{boca.simbolo === "piso" ? "Va al piso terminado." : alturaDelCentro}</p>
        )}
      </Seccion>
      {boca.en === "muro" && esTablero(boca.simbolo) && (
        <SeccionDeGabinete gabinete={boca.gabinete} alCambiar={(gabinete) => alCambiar({ gabinete })} />
      )}
      {boca.en === "muro" && llevaArmado(boca.simbolo) && (
        <Seccion titulo="Armado · Cambre">
          <ArmadoDeLaCaja boca={boca} alCambiar={cambiarArmado} />
        </Seccion>
      )}
    </>
  );
}

const MONTAJES_EN_LISTA = MONTAJES.map((m) => ({ valor: m.valor, nombre: m.nombre }));
const MODULOS_DIN_EN_LISTA = MODULOS_DIN.map((n) => ({ valor: String(n), nombre: `${n} módulos` }));

/** El tipo de tablero: su gabinete, que es el material con que se computa. */
function SeccionDeGabinete({ gabinete, alCambiar }: { gabinete: Gabinete; alCambiar: (g: Gabinete) => void }) {
  return (
    <Seccion titulo="Gabinete">
      <Fila icono="tipo" nombre="Montaje">
        <Desplegable
          valor={gabinete.montaje}
          opciones={MONTAJES_EN_LISTA}
          alCambiar={(montaje) => alCambiar({ ...gabinete, montaje })}
        />
      </Fila>
      <Fila icono="espesor" nombre="Módulos">
        <Desplegable
          valor={String(gabinete.modulos)}
          opciones={MODULOS_DIN_EN_LISTA}
          alCambiar={(n) => alCambiar({ ...gabinete, modulos: Number(n) })}
        />
      </Fila>
      <p style={nota}>{piezaDeGabinete(gabinete)}</p>
    </Seccion>
  );
}

/**
 * Las bocas de la planta por tarea: lo que se pasa al cómputo, una por boca,
 * por cada piso que es esta planta.
 */
export function MedidasDeElectricidad({
  bocas,
  tareas,
  pisos,
}: {
  bocas: Boca[];
  tareas: TareaDeBoca[];
  /** Cuántos pisos son esta planta. */
  pisos: number;
}) {
  const grupos = contarBocas(bocas);
  if (grupos.length === 0) {
    return <p style={nota}>Todavía no hay bocas. Ponelas con Caja en muro y Centro.</p>;
  }
  const total = bocas.length;
  // Las piezas de todas las cajas de la planta, por los pisos que es.
  const piezas = new Map<string, number>();
  for (const a of armadosEnLista(sumarArmados(bocas, pisos, new Map()))) {
    for (const p of a.piezas) piezas.set(p.nombre, (piezas.get(p.nombre) ?? 0) + p.cantidad);
  }
  return (
    <div style={{ display: "grid", gap: 6 }}>
      {grupos.map((g) => (
        <div key={g.tarea ?? "a-definir"} style={renglon}>
          {(() => {
            // El símbolo de la primera boca de la tarea: casi siempre todas
            // las de una tarea son lo mismo.
            const b = bocas.find((x) => x.tarea === g.tarea);
            return b ? <IconoDeSimbolo simbolo={b.simbolo} en={b.en} tamano={18} /> : <span />;
          })()}
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", color: g.tarea === null ? "#b45309" : undefined }}>
              {g.tarea === null ? "A definir" : tareas.find((t) => t.id === g.tarea)?.nombre ?? "Tarea que ya no está"}
            </span>
            <span style={detalle}>
              {[g.enMuro > 0 && `${g.enMuro} en muro`, g.centros > 0 && `${g.centros} ${g.centros === 1 ? "centro" : "centros"}`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <span style={cuanto}>{g.total * pisos} u</span>
        </div>
      ))}
      <p style={nota}>
        {nBocas(total)} en la planta{pisos > 1 ? `, × ${pisos} pisos = ${nBocas(total * pisos)}` : ""}.
      </p>
      {piezas.size > 0 && (
        <>
          <span style={{ ...detalle, marginTop: 4, fontWeight: 600, color: "#555555" }}>Lo que llevan las cajas</span>
          {Array.from(piezas, ([nombre, n]) => (
            <div key={nombre} style={{ ...renglon, gridTemplateColumns: "minmax(0, 1fr) auto" }}>
              <span>{nombre}</span>
              <span style={cuanto}>{n} u</span>
            </div>
          ))}
          <p style={nota}>
            Al pasar al cómputo van al desglose de la tarea de cada caja, por unidad; el resto de su composición queda
            como está.
          </p>
        </>
      )}
    </div>
  );
}

const nota = { margin: 0, fontSize: 12, color: "#777777", lineHeight: 1.45 };
const enlace = {
  border: "none",
  background: "none",
  padding: 0,
  color: "#1d4ed8",
  fontSize: 12,
  cursor: "pointer",
  textAlign: "left" as const,
};
const alturas = { display: "flex", flexWrap: "wrap" as const, gap: 4 };
const alturaBoton = {
  border: "1px solid #dddddd",
  background: "#ffffff",
  borderRadius: 999,
  padding: "2px 8px",
  fontSize: 11,
  color: "#555555",
  cursor: "pointer",
};
const alturaElegida = { ...alturaBoton, border: `1px solid ${ELECTRICIDAD}`, background: "#fff1ec", color: "#9a2a10" };
const renglon = {
  display: "grid",
  gridTemplateColumns: "18px minmax(0, 1fr) auto",
  gap: 8,
  alignItems: "start",
  fontSize: 13,
};
const simbolos = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))", gap: 4 };
const simboloBoton = {
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "center",
  gap: 2,
  padding: "4px 2px",
  border: "1px solid #e5e5e5",
  borderRadius: 6,
  background: "#ffffff",
  color: "#555555",
  cursor: "pointer",
};
const simboloElegido = { ...simboloBoton, border: `1px solid ${ELECTRICIDAD}`, background: "#fff1ec", color: "#9a2a10" };
const detalle = { display: "block", fontSize: 11, color: "#888888" };
/** Arriba del armado: cómo va la caja a la izquierda, el color a la derecha. */
const filaDeArmado = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 };
const segmentos = { display: "inline-flex", border: "1px solid #dddddd", borderRadius: 999, overflow: "hidden" };
const segmento = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  border: "none",
  background: "#ffffff",
  padding: "3px 9px",
  fontSize: 11,
  color: "#555555",
  cursor: "pointer",
};
const segmentoElegido = { ...segmento, background: "#fff1ec", color: "#9a2a10", fontWeight: 600 };
const muestraDeColor = { width: 10, height: 10, borderRadius: 999, border: "1px solid #b9bcc2" };
/** La tapa a la izquierda y lo que se puede sumar a la derecha; si la tapa
 *  acostada no deja lugar, lo que se suma va abajo. */
const armado = { display: "flex", flexWrap: "wrap" as const, gap: 12, alignItems: "flex-start" };
const paraSumar = { display: "grid", gap: 4, flex: "1 1 150px", minWidth: 0 };
const piezaParaSumar = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 6,
  border: "1px solid #dddddd",
  background: "#ffffff",
  borderRadius: 6,
  padding: "4px 8px",
  fontSize: 11,
  color: "#555555",
  cursor: "pointer",
  textAlign: "left" as const,
};
/** Cuántos módulos ocupa la pieza, al costado de su nombre. */
const cuantosModulos = { fontSize: 10, color: "#aaaaaa", fontVariantNumeric: "tabular-nums" as const };
const campoDeCota = {
  width: "100%",
  height: "100%",
  boxSizing: "border-box" as const,
  border: `1px solid ${ELECTRICIDAD}`,
  borderRadius: 4,
  padding: "0 4px",
  fontSize: 12,
  textAlign: "center" as const,
  background: "#ffffff",
  color: "#111111",
  outline: "none",
};
const cuanto = { fontVariantNumeric: "tabular-nums" as const, whiteSpace: "nowrap" as const };
