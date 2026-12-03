/**
 * El **encofrado** de la estructura de hormigón de una planta, en m²: la
 * superficie de hormigón que va contra el molde.
 *
 * Es la de las caras libres de cada pieza:
 *
 *   - Los costados de todas, desde abajo hasta arriba.
 *   - El fondo de las losas y de las vigas, que quedan colgados.
 *   - No la cara de arriba, que se cuela abierta, ni el pie de las columnas y
 *     los tabiques, que apoyan en la losa de abajo.
 *   - Nada de lo que toca otra pieza de hormigón: el costado de la viga en el
 *     espesor de la losa que llega a ella, el fondo de la losa sobre la viga,
 *     la punta de la viga contra la columna.
 *
 * Lo libre no depende de quién se queda con el nudo: es la cáscara de todo
 * el hormigón junto. Quién se queda con cada parte sí: la columna (y el
 * tabique) antes que la losa, y la losa antes que la viga, como en el
 * hormigón. El canto de una losa al ras de la viga de borde es de la losa.
 *
 * Cada cara es **común o vista**. Vista, se encofra con fenólico: la marcada
 * en el plano —un lado de la columna, un costado o una punta de la viga, un
 * canto de la losa— o su fondo. Una cara que es de dos piezas a la vez —el
 * canto de la losa y el costado de la viga de borde, en el mismo plano— es
 * vista si cualquiera de las dos la marcó.
 *
 * Las metálicas no van: no llevan encofrado ni se lo sacan a nadie.
 *
 * Sin React y sin base: son cuentas, y se prueban solas.
 */

import { type Estructura, type Punto, areaDe, distancia } from "@/lib/planta-dibujo";
import {
  type MedidaDeEstructura,
  enConvexos,
  huellaDeColumna,
  huellaDeVigaUnida,
  medirEstructura,
  restar,
} from "@/lib/planta-estructura";

export type ClaseDePieza = "columna" | "tabique" | "losa" | "viga";

/** El encofrado de una pieza, en m². */
export type EncofradoDePieza = {
  id: string;
  clase: ClaseDePieza;
  nombre: string;
  comun: number;
  visto: number;
};

export type MedidaDeEncofrado = {
  /** Las de hormigón, en el orden en que se quedan con lo compartido. */
  piezas: EncofradoDePieza[];
  comun: number;
  visto: number;
};

/**
 * Hasta qué separación dos caras se tocan, en metros: una luz de menos que
 * esto entre la viga y la losa es el mismo hormigón, dibujado a mano.
 */
const CONTACTO = 0.005;
/** Dos caras en el mismo plano, con este margen en metros. */
const MISMO_PLANO = 0.001;

type Pieza = {
  id: string;
  clase: ClaseDePieza;
  nombre: string;
  huella: Punto[];
  desde: number;
  hasta: number;
  vistas: Set<number>;
  /** Si su fondo se encofra: losas y vigas. */
  conFondo: boolean;
  fondoVisto: boolean;
};

/**
 * Cuánto encofrado lleva la estructura de una planta, común y visto, pieza por
 * pieza. Null sin escala.
 */
export function medirEncofrado(
  estructura: Estructura,
  mpp: number | null,
  alturaDePlanta: number,
  pisoAPiso: number | null = null,
  medida: MedidaDeEstructura | null = medirEstructura(estructura, mpp, alturaDePlanta, pisoAPiso)
): MedidaDeEncofrado | null {
  if (mpp === null || !medida) return null;
  const piezas = piezasDeHormigon(estructura, mpp, medida);
  const resultado = piezas.map((p) => ({ id: p.id, clase: p.clase, nombre: p.nombre, comun: 0, visto: 0 }));

  piezas.forEach((pieza, i) => {
    const costados = costadosLibres(piezas, i, mpp);
    resultado[i].comun += costados.comun;
    resultado[i].visto += costados.visto;
    if (pieza.conFondo) {
      const fondo = fondoLibre(piezas, i, mpp);
      resultado[i][pieza.fondoVisto ? "visto" : "comun"] += fondo;
    }
  });

  return {
    piezas: resultado,
    comun: resultado.reduce((s, p) => s + p.comun, 0),
    visto: resultado.reduce((s, p) => s + p.visto, 0),
  };
}

/**
 * Las piezas de hormigón con sus alturas, en el orden en que se quedan con lo
 * compartido: columnas, tabiques, losas, vigas; y en cada clase, la que se
 * dibujó primero.
 */
function piezasDeHormigon(estructura: Estructura, mpp: number, medida: MedidaDeEstructura): Pieza[] {
  const piezas: Pieza[] = [];
  const poner = (
    m: { desde: number; hasta: number } | undefined,
    pieza: Omit<Pieza, "desde" | "hasta">
  ) => {
    if (!m || !(m.hasta - m.desde > 1e-6) || pieza.huella.length < 3) return;
    piezas.push({ ...pieza, desde: m.desde, hasta: m.hasta });
  };
  for (const c of estructura.columnas) {
    if (c.material !== "hormigon") continue;
    poner(medida.columnas.find((x) => x.id === c.id), {
      id: c.id,
      clase: "columna",
      nombre: c.nombre,
      huella: huellaDeColumna(c, mpp),
      vistas: new Set(c.vistas),
      conFondo: false,
      fondoVisto: false,
    });
  }
  for (const tabiques of [true, false]) {
    if (!tabiques) {
      for (const l of estructura.losas) {
        poner(medida.losas.find((x) => x.id === l.id), {
          id: l.id,
          clase: "losa",
          nombre: l.nombre,
          huella: l.puntos,
          vistas: new Set(l.vistas),
          conFondo: true,
          fondoVisto: l.fondoVisto,
        });
      }
    }
    for (const v of estructura.vigas) {
      if (v.material !== "hormigon" || v.tabique !== tabiques) continue;
      poner(medida.vigas.find((x) => x.id === v.id), {
        id: v.id,
        clase: tabiques ? "tabique" : "viga",
        nombre: v.nombre,
        huella: huellaDeVigaUnida(v, estructura.vigas, mpp),
        vistas: new Set(v.vistas),
        conFondo: !tabiques,
        fondoVisto: !tabiques && v.fondoVisto,
      });
    }
  }
  return piezas;
}

/** Dos veces el área con signo: positiva si va en sentido antihorario. */
function areaConSigno(puntos: Punto[]): number {
  let doble = 0;
  for (let i = 0; i < puntos.length; i++) {
    const p = puntos[i];
    const q = puntos[(i + 1) % puntos.length];
    doble += p.x * q.y - q.x * p.y;
  }
  return doble;
}

/** Si un punto está adentro de un polígono de cualquier forma. */
function adentro(p: Punto, poligono: Punto[]): boolean {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i];
    const b = poligono[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

type Caja = { x0: number; y0: number; x1: number; y1: number };
const cajaDe = (puntos: Punto[]): Caja => ({
  x0: Math.min(...puntos.map((p) => p.x)),
  y0: Math.min(...puntos.map((p) => p.y)),
  x1: Math.max(...puntos.map((p) => p.x)),
  y1: Math.max(...puntos.map((p) => p.y)),
});
const seTocan = (a: Caja, b: Caja, margen: number) =>
  a.x0 <= b.x1 + margen && b.x0 <= a.x1 + margen && a.y0 <= b.y1 + margen && b.y0 <= a.y1 + margen;

/**
 * Los costados de una pieza que van contra el molde, en m², comunes y vistos.
 *
 * Cada costado es un rectángulo: a lo largo de su lado, y de abajo hacia
 * arriba. Se lo parte en celdas donde cambia algo —donde empieza o termina
 * otra pieza, al lado o en el mismo plano—, y de cada celda se mira un punto
 * apenas afuera: si cae adentro de otro hormigón, la cara está tapada. Si la
 * comparte con otra cara en el mismo plano, es de la que va primero.
 */
function costadosLibres(piezas: Pieza[], i: number, mpp: number): { comun: number; visto: number } {
  const pieza = piezas[i];
  const huella = pieza.huella;
  const sentido = areaConSigno(huella) >= 0 ? 1 : -1;
  const afuera = CONTACTO / mpp;
  const mismoPlano = MISMO_PLANO / mpp;
  const cajas = piezas.map((p) => cajaDe(p.huella));
  let comun = 0;
  let visto = 0;

  for (let k = 0; k < huella.length; k++) {
    const a = huella[k];
    const b = huella[(k + 1) % huella.length];
    const largo = distancia(a, b);
    if (!(largo * mpp > 1e-4)) continue;
    const t = { x: (b.x - a.x) / largo, y: (b.y - a.y) / largo };
    // El adentro queda a la izquierda de a→b si va en sentido antihorario.
    const n = { x: sentido * t.y, y: -sentido * t.x };
    const enU = (p: Punto) => (p.x - a.x) * t.x + (p.y - a.y) * t.y;
    const enN = (p: Punto) => (p.x - a.x) * n.x + (p.y - a.y) * n.y;
    const caja = cajaDe([a, b]);

    // Las caras de este plano: la propia y las de otras piezas que miran
    // para el mismo lado y caen en la misma recta.
    const caras: { pieza: number; u0: number; u1: number; z0: number; z1: number; vista: boolean }[] = [
      { pieza: i, u0: 0, u1: largo, z0: pieza.desde, z1: pieza.hasta, vista: pieza.vistas.has(k) },
    ];
    const cortesU = new Set([0, largo]);
    const cortesZ = new Set([pieza.desde, pieza.hasta]);
    const vecinas: number[] = [];

    piezas.forEach((otra, j) => {
      if (!seTocan(caja, cajas[j], afuera * 2)) return;
      if (otra.hasta <= pieza.desde || otra.desde >= pieza.hasta) return;
      vecinas.push(j);
      cortesZ.add(otra.desde);
      cortesZ.add(otra.hasta);
      const s = otra.huella;
      const sentidoOtra = areaConSigno(s) >= 0 ? 1 : -1;
      for (let m = 0; m < s.length; m++) {
        const c = s[m];
        const d = s[(m + 1) % s.length];
        // Dónde cruza su borde la recta de los puntos de afuera.
        const sc = enN(c) - afuera;
        const sd = enN(d) - afuera;
        if (sc > 0 !== sd > 0) {
          const l = sc / (sc - sd);
          cortesU.add(enU({ x: c.x + (d.x - c.x) * l, y: c.y + (d.y - c.y) * l }));
        }
        if (j === i) continue;
        // Una cara de la otra en este mismo plano.
        const l = distancia(c, d);
        if (!(l > 0)) continue;
        const nOtra = {
          x: (sentidoOtra * (d.y - c.y)) / l,
          y: (-sentidoOtra * (d.x - c.x)) / l,
        };
        if (nOtra.x * n.x + nOtra.y * n.y < 1 - 1e-6) continue;
        if (Math.abs(enN(c)) > mismoPlano || Math.abs(enN(d)) > mismoPlano) continue;
        const [u0, u1] = [Math.min(enU(c), enU(d)), Math.max(enU(c), enU(d))];
        if (u1 <= 0 || u0 >= largo) continue;
        caras.push({ pieza: j, u0, u1, z0: otra.desde, z1: otra.hasta, vista: otra.vistas.has(m) });
        cortesU.add(u0);
        cortesU.add(u1);
      }
    });

    const us = Array.from(cortesU).filter((u) => u >= 0 && u <= largo).sort((x, y) => x - y);
    const zs = Array.from(cortesZ)
      .filter((z) => z >= pieza.desde && z <= pieza.hasta)
      .sort((x, y) => x - y);
    for (let iu = 0; iu + 1 < us.length; iu++) {
      const du = us[iu + 1] - us[iu];
      if (!(du * mpp > 1e-6)) continue;
      const um = (us[iu] + us[iu + 1]) / 2;
      const fuera = { x: a.x + t.x * um + n.x * afuera, y: a.y + t.y * um + n.y * afuera };
      const tapan = vecinas.filter((j) => adentro(fuera, piezas[j].huella));
      for (let iz = 0; iz + 1 < zs.length; iz++) {
        const dz = zs[iz + 1] - zs[iz];
        if (!(dz > 1e-6)) continue;
        const zm = (zs[iz] + zs[iz + 1]) / 2;
        if (tapan.some((j) => piezas[j].desde < zm && piezas[j].hasta > zm)) continue;
        const deEsta = caras.filter((c) => c.u0 <= um && c.u1 >= um && c.z0 <= zm && c.z1 >= zm);
        if (Math.min(...deEsta.map((c) => c.pieza)) !== i) continue;
        const area = du * mpp * dz;
        if (deEsta.some((c) => c.vista)) visto += area;
        else comun += area;
      }
    }
  }
  return { comun, visto };
}

/**
 * El fondo de una losa o una viga que va contra el molde, en m²: su huella,
 * sin lo que apoya en otro hormigón —la viga debajo de la losa, la columna
 * que la atraviesa— ni lo que comparte, en el mismo plano, con una pieza que
 * va primero.
 */
function fondoLibre(piezas: Pieza[], i: number, mpp: number): number {
  const pieza = piezas[i];
  const z = pieza.desde;
  const caja = cajaDe(pieza.huella);
  let pedazos = enConvexos(pieza.huella);
  piezas.forEach((otra, j) => {
    if (j === i || pedazos.length === 0) return;
    if (!seTocan(caja, cajaDe(otra.huella), 0)) return;
    const debajo = otra.desde < z - CONTACTO && otra.hasta > z - CONTACTO;
    const alLado = j < i && otra.conFondo && Math.abs(otra.desde - z) < CONTACTO;
    if (!debajo && !alLado) return;
    pedazos = pedazos.flatMap((p) => restar(p, otra.huella));
  });
  return pedazos.reduce((s, p) => s + areaDe(p), 0) * mpp * mpp;
}
