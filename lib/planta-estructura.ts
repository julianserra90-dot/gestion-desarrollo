/**
 * La estructura de hormigón de una planta: columnas, vigas y losas, y cuánto
 * hormigón lleva cada una.
 *
 * Es la estructura **de arriba** del piso: las columnas que lo atraviesan y
 * las vigas y la losa que lo cubren —"sobre planta baja", "sobre 1.º"—. Todas
 * las alturas se miden desde el nivel de piso terminado de la planta, que es
 * siempre 0,00; el fondo de losa cae, si no se dice otra cosa, a la altura de
 * piso a techo de la planta.
 *
 * Cada pieza es un prisma: una huella en planta y un tramo de altura. Con eso
 * alcanza para decir cuánto se pisan dos piezas, que es lo que hace falta para
 * no contar dos veces el hormigón de un nudo.
 *
 * Sin React y sin base: son cuentas, y se prueban solas.
 */

import {
  type Ancla,
  type Columna,
  type Dibujo,
  type Escala,
  type Material,
  type Estructura,
  girarLibre,
  metrosPorPixel,
  type Losa,
  type Punto,
  type Viga,
  areaDe,
  distancia,
} from "@/lib/planta-dibujo";
import { troncoDeArriba, type Base } from "@/lib/planta-bases";

// ---- Las huellas ----------------------------------------------------------

/**
 * El rectángulo que ocupa una columna en planta, en píxeles. Sin girar, sus
 * lados van con los ejes del plano: el ancho en horizontal, la profundidad en
 * vertical.
 *
 * El punto que se marcó es el **ancla**: el centro o una de las cuatro
 * esquinas. Una columna se ubica casi siempre por una esquina —la que coincide
 * con la del muro, o con el filo de la medianera—, y marcar esa esquina es más
 * exacto que calcular dónde cae el centro.
 *
 * **Gira alrededor del ancla**, que no se mueve. Las esquinas salen siempre
 * en el mismo orden —las que sin girar serían la superior izquierda, la
 * superior derecha, la inferior derecha y la inferior izquierda—, así que el
 * nombre de cada ancla sigue a su esquina aunque la columna esté dada vuelta.
 */
export function huellaDeColumna(columna: Columna, mpp: number): Punto[] {
  const ancho = columna.ancho / mpp;
  const profundidad = columna.profundidad / mpp;

  const x =
    columna.ancla === "centro"
      ? columna.p.x - ancho / 2
      : columna.ancla === "sd" || columna.ancla === "id"
        ? columna.p.x - ancho
        : columna.p.x;
  const y =
    columna.ancla === "centro"
      ? columna.p.y - profundidad / 2
      : columna.ancla === "ii" || columna.ancla === "id"
        ? columna.p.y - profundidad
        : columna.p.y;

  const derecha = [
    { x, y },
    { x: x + ancho, y },
    { x: x + ancho, y: y + profundidad },
    { x, y: y + profundidad },
  ];
  if (columna.giro % 360 === 0) return derecha;

  // Con la y hacia abajo, como en el plano, este giro es el de las agujas del
  // reloj.
  const angulo = (columna.giro * Math.PI) / 180;
  const cos = Math.cos(angulo);
  const sen = Math.sin(angulo);
  return derecha.map((esquina) => {
    const dx = esquina.x - columna.p.x;
    const dy = esquina.y - columna.p.y;
    return { x: columna.p.x + dx * cos - dy * sen, y: columna.p.y + dx * sen + dy * cos };
  });
}

/**
 * Dónde quedaría el punto marcado de una columna si se la agarrara de otro
 * lado, **sin moverla**. Cambiar el ancla de una columna ya puesta no la tiene
 * que correr: sólo cambia desde dónde crece cuando se le cambia la sección, y
 * alrededor de qué punto gira.
 */
export function puntoDeAncla(columna: Columna, mpp: number, ancla: Ancla): Punto {
  const [si, sd, id, ii] = huellaDeColumna(columna, mpp);
  switch (ancla) {
    case "si":
      return si;
    case "sd":
      return sd;
    case "id":
      return id;
    case "ii":
      return ii;
    default:
      return { x: (si.x + id.x) / 2, y: (si.y + id.y) / 2 };
  }
}

/** Un giro llevado a entre -180 (sin incluir) y 180 grados. */
export function normalizarGiro(grados: number): number {
  const vuelta = ((grados % 360) + 360) % 360;
  return vuelta > 180 ? vuelta - 360 : vuelta;
}

/**
 * El rectángulo que ocupa una viga en planta, en píxeles.
 *
 * La línea marcada es su eje o una de sus caras, igual que en un muro
 * (`cuerpoDeMuro`): el ancho crece centrado o entero hacia un lado.
 */
export function huellaDeViga(viga: Pick<Viga, "a" | "b" | "ancho" | "referencia">, mpp: number): Punto[] {
  const largo = distancia(viga.a, viga.b);
  if (!(largo > 0)) return [];

  const nx = -(viga.b.y - viga.a.y) / largo;
  const ny = (viga.b.x - viga.a.x) / largo;
  const ancho = viga.ancho / mpp;
  const [desde, hasta] =
    viga.referencia === "exterior"
      ? [0, ancho]
      : viga.referencia === "interior"
        ? [-ancho, 0]
        : [-ancho / 2, ancho / 2];

  return [
    { x: viga.a.x + nx * desde, y: viga.a.y + ny * desde },
    { x: viga.b.x + nx * desde, y: viga.b.y + ny * desde },
    { x: viga.b.x + nx * hasta, y: viga.b.y + ny * hasta },
    { x: viga.a.x + nx * hasta, y: viga.a.y + ny * hasta },
  ];
}

/** Entre qué distancias de su línea, sobre su normal, va el ancho de una viga. */
function rangoDeViga(viga: Pick<Viga, "ancho" | "referencia">, mpp: number): [number, number] {
  const ancho = viga.ancho / mpp;
  return viga.referencia === "exterior"
    ? [0, ancho]
    : viga.referencia === "interior"
      ? [-ancho, 0]
      : [-ancho / 2, ancho / 2];
}

const mismo = (p: Punto, q: Punto) => Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6;

/**
 * Las vigas que llegan a un punto, ordenadas al girar alrededor de él, y
 * dónde termina cada costado de cada una: en la **esquina con su vecina**,
 * donde se cruzan los dos costados que se miran. Es el contorno del nudo.
 * Todo medido desde el nudo, en píxeles.
 *
 * Con la vecina en línea (o casi) los costados no se cruzan cerca: ese
 * costado termina a escuadra, a la altura del nudo.
 */
function nudoDeVigas(
  nudo: Punto,
  vigas: Pick<Viga, "id" | "a" | "b" | "ancho" | "referencia">[],
  mpp: number
) {
  const puntas = vigas
    .flatMap((v) => {
      const enA = mismo(v.a, nudo);
      const l = distancia(v.a, v.b);
      if ((!enA && !mismo(v.b, nudo)) || !(l > 0)) return [];
      const dx = (v.b.x - v.a.x) / l;
      const dy = (v.b.y - v.a.y) / l;
      const [d, h] = rangoDeViga(v, mpp);
      // Hacia dónde sale la viga desde el nudo, y cuál de sus costados mira
      // a la que sigue al girar ("mas") y cuál a la anterior ("menos").
      const s = enA ? 1 : -1;
      const mas = enA ? h : d;
      const menos = enA ? d : h;
      return [
        {
          id: v.id,
          ux: s * dx,
          uy: s * dy,
          mas,
          menos,
          angulo: Math.atan2(s * dy, s * dx),
          pMas: { x: -dy * mas, y: dx * mas } as Punto,
          pMenos: { x: -dy * menos, y: dx * menos } as Punto,
        },
      ];
    })
    .sort((p, q) => p.angulo - q.angulo);
  /** `rincon`: la esquina de adentro entre dos vecinas, no la de afuera. */
  const esquinas: (Punto & { rincon: boolean })[] = [];
  for (let k = 0; puntas.length >= 2 && k < puntas.length; k++) {
    const una = puntas[k];
    const otra = puntas[(k + 1) % puntas.length];
    const den = una.ux * otra.uy - una.uy * otra.ux;
    if (Math.abs(den) < 0.2) continue;
    const wx = otra.pMenos.x - una.pMas.x;
    const wy = otra.pMenos.y - una.pMas.y;
    const s = (wx * otra.uy - wy * otra.ux) / den;
    const esquina = { x: una.pMas.x + s * una.ux, y: una.pMas.y + s * una.uy, rincon: s > 0 };
    una.pMas = esquina;
    otra.pMenos = esquina;
    esquinas.push(esquina);
  }
  return { puntas, esquinas };
}

/**
 * La huella de una viga **unida a las que llegan a sus puntas**: en cada
 * punta que comparte con otra viga (o tabique) que no sigue en línea, se
 * estira lo justo para tapar el ancho de la otra, como un muro
 * (`cuerpoDeMuro`). Así el rincón de una L siempre está lleno, se la haya
 * marcado por el eje, por la cara de adentro o por la de afuera. Lo que las
 * dos pisan se cuenta una vez: el nudo es de la que se dibujó primero
 * (`medirEstructura`).
 *
 * **La punta termina sobre la cara de afuera de la otra**, no a escuadra
 * (pedido del usuario, 30/12/2026: "en las uniones se debería recortar ese
 * diente"). A escuadra, una viga que llega en diagonal asomaba una esquina
 * por fuera de la otra y del otro lado no llegaba. Cada costado de la viga se
 * lleva hasta donde corta esa cara: en ángulo recto da lo mismo que antes, y
 * en diagonal la punta queda en inglete. Siguen siendo cuatro puntos, en el
 * mismo orden: los lados que se marcan vistos no cambian de número.
 *
 * **Con tres o más en el mismo punto** la cuenta es otra (`nudoDeVigas`):
 * cortar contra "la primera cara" de todas las demás dejaba puntas torcidas y
 * huecos (el usuario, mismo día, en el nudo de C22: "estas vigas las
 * interseca mal"). Ahí cada costado se corta contra el de la viga **vecina**
 * —la que sigue al girar alrededor del nudo—, que es el contorno de verdad,
 * y después la punta avanza derecho para tapar el medio, hasta donde
 * saldría por la cara de otra o por el rincón entre otras dos.
 */
export function huellaDeVigaUnida(
  viga: Pick<Viga, "id" | "a" | "b" | "ancho" | "referencia">,
  vigas: Pick<Viga, "id" | "a" | "b" | "ancho" | "referencia">[],
  mpp: number
): Punto[] {
  const largo = distancia(viga.a, viga.b);
  if (!(largo > 0)) return [];
  const dx = (viga.b.x - viga.a.x) / largo;
  const dy = (viga.b.y - viga.a.y) / largo;
  // La normal de la viga, la de `huellaDeViga`, y entre qué distancias de su
  // línea van sus dos costados.
  const mx = -dy;
  const my = dx;
  const [desde, hasta] = rangoDeViga(viga, mpp);
  /**
   * Cuánto se alarga cada costado —el de `desde` y el de `hasta`— más allá
   * de la punta, en el sentido `e` (hacia afuera de la viga). Negativo: ese
   * costado se acorta.
   */
  const estirar = (punta: Punto, ex: number, ey: number): [number, number] => {
    const nudo = nudoDeVigas(punta, vigas, mpp);
    const yo = nudo.puntas.find((p) => p.id === viga.id);
    if (yo && nudo.puntas.length >= 3 && hasta - desde > 1e-9) {
      const alLargo = (p: Punto) => p.x * ex + p.y * ey;
      const alAncho = (p: Punto) => p.x * mx + p.y * my;
      let tMas = alLargo(yo.pMas);
      let tMenos = alLargo(yo.pMenos);
      // Después avanza derecho, para tapar el medio del nudo. Lo frena un
      // rincón entre otras dos que le quede adentro del ancho: pasarlo sería
      // asomar por ese rincón.
      let rincon = Infinity;
      for (const c of nudo.esquinas) {
        if (!c.rincon || c === yo.pMas || c === yo.pMenos) continue;
        const o = alAncho(c);
        if (o <= desde + 1e-6 || o >= hasta - 1e-6) continue;
        const enLaPunta = tMenos + ((tMas - tMenos) * (o - yo.menos)) / (yo.mas - yo.menos);
        if (alLargo(c) > enLaPunta + 1e-6) rincon = Math.min(rincon, alLargo(c));
      }
      // Y a cada costado, la primera cara de otra viga por la que saldría
      // del nudo: las caras arrancan en las esquinas y siguen a su viga.
      const salida = (costado: number, t0: number) => {
        let t = Infinity;
        for (const otra of nudo.puntas) {
          if (otra === yo) continue;
          const den = ex * otra.uy - ey * otra.ux;
          if (Math.abs(den) < 1e-9) continue;
          for (const cara of [otra.pMas, otra.pMenos]) {
            const px = cara.x - mx * costado;
            const py = cara.y - my * costado;
            const aca = (px * otra.uy - py * otra.ux) / den;
            const alla = (px * ey - py * ex) / den;
            if (alla >= -1e-6 && aca > t0 + 1e-6) t = Math.min(t, aca);
          }
        }
        return t;
      };
      // Con otra que la sigue en línea no pasa del nudo: del otro lado ya
      // está esa, y por adentro de ella no saldría nunca.
      const sigue = nudo.puntas.some(
        (otra) =>
          otra !== yo &&
          Math.abs(yo.ux * otra.uy - yo.uy * otra.ux) < 0.2 &&
          yo.ux * otra.ux + yo.uy * otra.uy < 0
      );
      const tope = sigue ? Math.min(rincon, 0) : rincon;
      // Si los dos costados salen, la punta queda a escuadra en la primera
      // salida: llegar con cada uno a la suya asoma cuando las caras de
      // enfrente no están a la misma altura (una viga más ancha que la que
      // la sigue).
      const sMas = salida(yo.mas, tMas);
      const sMenos = salida(yo.menos, tMenos);
      const juntas = Number.isFinite(sMas) && Number.isFinite(sMenos) ? Math.min(sMas, sMenos) : Infinity;
      const hastaMas = Math.min(tope, sMas, juntas);
      const hastaMenos = Math.min(tope, sMenos, juntas);
      if (Number.isFinite(hastaMas)) tMas = Math.max(tMas, hastaMas);
      if (Number.isFinite(hastaMenos)) tMenos = Math.max(tMenos, hastaMenos);
      return yo.mas === hasta ? [tMenos, tMas] : [tMas, tMenos];
    }
    let aEscuadra = 0;
    let enInglete: [number, number] | null = null;
    for (const otra of vigas) {
      if (otra.id === viga.id || (!mismo(otra.a, punta) && !mismo(otra.b, punta))) continue;
      const l = distancia(otra.a, otra.b);
      if (!(l > 0)) continue;
      const nx = -(otra.b.y - otra.a.y) / l;
      const ny = (otra.b.x - otra.a.x) / l;
      const haciaAfuera = nx * ex + ny * ey;
      const [d, h] = rangoDeViga(otra, mpp);
      // Casi en línea no hay cara que cruzar cerca: como antes, lo que su
      // ancho asoma en este sentido, que es casi nada.
      if (Math.abs(haciaAfuera) < 0.2) {
        aEscuadra = Math.max(aEscuadra, d * haciaAfuera, h * haciaAfuera);
        continue;
      }
      // La cara de afuera de la otra: la que queda más lejos en este sentido.
      const cara = haciaAfuera > 0 ? h : d;
      const entreNormales = mx * nx + my * ny;
      const hastaLaCara = (costado: number) => (cara - costado * entreNormales) / haciaAfuera;
      const t: [number, number] = [hastaLaCara(desde), hastaLaCara(hasta)];
      enInglete = enInglete ? [Math.min(enInglete[0], t[0]), Math.min(enInglete[1], t[1])] : t;
    }
    return enInglete ?? [aEscuadra, aEscuadra];
  };
  const enA = estirar(viga.a, -dx, -dy);
  const enB = estirar(viga.b, dx, dy);
  const esquina = (punta: Punto, alLargo: number, costado: number): Punto => ({
    x: punta.x + dx * alLargo + mx * costado,
    y: punta.y + dy * alLargo + my * costado,
  });
  // En el orden de `huellaDeViga`: a y b por el costado `desde`, b y a por
  // el `hasta`.
  return [
    esquina(viga.a, -enA[0], desde),
    esquina(viga.b, enB[0], desde),
    esquina(viga.b, enB[1], hasta),
    esquina(viga.a, -enA[1], hasta),
  ];
}

// ---- Recortar polígonos ---------------------------------------------------

/**
 * Lo que queda de un polígono adentro de otro, que tiene que ser convexo
 * (Sutherland–Hodgman). El primero puede tener cualquier forma: la losa en L
 * recortada por el rectángulo de una viga.
 */
export function recortar(sujeto: Punto[], convexo: Punto[]): Punto[] {
  if (sujeto.length < 3 || convexo.length < 3) return [];

  // De qué lado queda el adentro depende de en qué sentido está recorrido.
  let doble = 0;
  for (let i = 0; i < convexo.length; i++) {
    const p = convexo[i];
    const q = convexo[(i + 1) % convexo.length];
    doble += p.x * q.y - q.x * p.y;
  }
  const sentido = doble >= 0 ? 1 : -1;

  let salida = sujeto;
  for (let i = 0; i < convexo.length && salida.length > 0; i++) {
    const a = convexo[i];
    const b = convexo[(i + 1) % convexo.length];
    const lado = (p: Punto) =>
      ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) * sentido;

    const entrada = salida;
    salida = [];
    for (let k = 0; k < entrada.length; k++) {
      const actual = entrada[k];
      const anterior = entrada[(k - 1 + entrada.length) % entrada.length];
      const dActual = lado(actual);
      const dAnterior = lado(anterior);

      if (dActual >= 0 !== dAnterior >= 0) {
        // El lado cruza el borde: el punto donde lo corta.
        const t = dAnterior / (dAnterior - dActual);
        salida.push({
          x: anterior.x + (actual.x - anterior.x) * t,
          y: anterior.y + (actual.y - anterior.y) * t,
        });
      }
      if (dActual >= 0) salida.push(actual);
    }
  }
  return salida;
}

/** Dos veces el área con signo: positiva si el polígono va en sentido antihorario. */
function areaConSigno(puntos: Punto[]): number {
  let doble = 0;
  for (let i = 0; i < puntos.length; i++) {
    const p = puntos[i];
    const q = puntos[(i + 1) % puntos.length];
    doble += p.x * q.y - q.x * p.y;
  }
  return doble;
}

/**
 * Lo que queda de un polígono convexo de un lado de la recta a→b: adentro
 * (`lado` 1) o afuera (`lado` -1), con el adentro a la izquierda de a→b.
 */
function deUnLado(sujeto: Punto[], a: Punto, b: Punto, lado: 1 | -1): Punto[] {
  const d = (p: Punto) => ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) * lado;
  const salida: Punto[] = [];
  for (let k = 0; k < sujeto.length; k++) {
    const actual = sujeto[k];
    const anterior = sujeto[(k - 1 + sujeto.length) % sujeto.length];
    const dActual = d(actual);
    const dAnterior = d(anterior);
    if (dActual >= 0 !== dAnterior >= 0) {
      const t = dAnterior / (dAnterior - dActual);
      salida.push({ x: anterior.x + (actual.x - anterior.x) * t, y: anterior.y + (actual.y - anterior.y) * t });
    }
    if (dActual >= 0) salida.push(actual);
  }
  return salida;
}

/**
 * Un polígono cualquiera en pedazos convexos: él mismo si ya lo es, y si no
 * sus triángulos (cortando orejas). Una losa en L son cuatro triángulos.
 */
export function enConvexos(poligono: Punto[]): Punto[][] {
  if (poligono.length < 3) return [];
  // Antihorario, para que "convexo" sea doblar siempre a la izquierda.
  const ccw = areaConSigno(poligono) >= 0 ? poligono.slice() : poligono.slice().reverse();
  const giro = (a: Punto, b: Punto, c: Punto) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (ccw.every((p, i) => giro(ccw[(i - 1 + ccw.length) % ccw.length], p, ccw[(i + 1) % ccw.length]) >= 0)) {
    return [ccw];
  }
  const adentro = (p: Punto, a: Punto, b: Punto, c: Punto) =>
    giro(a, b, p) > 0 && giro(b, c, p) > 0 && giro(c, a, p) > 0;
  const quedan = ccw.slice();
  const triangulos: Punto[][] = [];
  // Cada vuelta saca una oreja; si alguna vuelta no encuentra (un polígono
  // que se cruza a sí mismo), se corta ahí en vez de girar para siempre.
  while (quedan.length > 3) {
    let saco = false;
    for (let i = 0; i < quedan.length; i++) {
      const a = quedan[(i - 1 + quedan.length) % quedan.length];
      const b = quedan[i];
      const c = quedan[(i + 1) % quedan.length];
      if (giro(a, b, c) <= 0) continue;
      if (quedan.some((p) => p !== a && p !== b && p !== c && adentro(p, a, b, c))) continue;
      triangulos.push([a, b, c]);
      quedan.splice(i, 1);
      saco = true;
      break;
    }
    if (!saco) break;
  }
  if (quedan.length === 3) triangulos.push(quedan);
  return triangulos;
}

/**
 * Lo que queda de un polígono **convexo** afuera de otro de cualquier forma,
 * en pedazos convexos: la parte de una viga que la losa no tapa. Cada pedazo
 * de lo que se resta se saca lado por lado: lo de afuera de un lado queda, y
 * se sigue con lo de adentro.
 */
export function restar(convexo: Punto[], otro: Punto[]): Punto[][] {
  if (convexo.length < 3) return [];
  const minimo = areaDe(convexo) * 1e-6;
  let pedazos = [convexo];
  for (const parte of enConvexos(otro)) {
    pedazos = pedazos.flatMap((pedazo) => {
      const quedan: Punto[][] = [];
      let resto = pedazo;
      for (let i = 0; i < parte.length && resto.length >= 3; i++) {
        const a = parte[i];
        const b = parte[(i + 1) % parte.length];
        const afuera = deUnLado(resto, a, b, -1);
        if (afuera.length >= 3 && areaDe(afuera) > minimo) quedan.push(afuera);
        resto = deUnLado(resto, a, b, 1);
      }
      // Si lo de adentro de todos los lados se achicó a nada, el pedazo
      // quedaba entero afuera de la parte: vuelve entero.
      return resto.length >= 3 && areaDe(resto) > minimo ? quedan : [pedazo];
    });
    if (pedazos.length === 0) break;
  }
  return pedazos;
}

/** Una pieza para dibujar: su huella en planta y entre qué alturas va. */
export type Tramo = { huella: Punto[]; desde: number; hasta: number };

/**
 * Lo que se ve de una pieza cuando otras le ganan el lugar —la columna a la
 * losa, la losa a la viga—, en tramos convexos. La misma regla con que se
 * mide el hormigón (`tapado`), para el dibujo: la altura se corta donde una de
 * las que ganan empieza o termina, y en cada tramo se resta la huella de las
 * que lo ocupan entero. Dibujadas las dos enteras, sus caras caían en el
 * mismo plano y se veían a rayas.
 *
 * Si nada la pisa, vuelve entera y sin partir.
 */
export function sinLoQueLeGanan(huella: Punto[], desde: number, hasta: number, ganan: Tramo[], minimo = 0.001): Tramo[] {
  const entera = [{ huella, desde, hasta }];
  if (huella.length < 3) return [];
  const convexos = enConvexos(huella);
  const pisan = ganan.filter(
    (g) =>
      g.huella.length >= 3 &&
      g.hasta > desde + minimo &&
      g.desde < hasta - minimo &&
      convexos.some((c) => areaDe(recortar(g.huella, c)) > 0)
  );
  if (pisan.length === 0) return entera;

  const cortes = Array.from(
    new Set([desde, hasta, ...pisan.flatMap((g) => [g.desde, g.hasta]).filter((z) => z > desde && z < hasta)])
  ).sort((a, b) => a - b);
  const tramos: Tramo[] = [];
  for (let i = 0; i + 1 < cortes.length; i++) {
    const [abajo, arriba] = [cortes[i], cortes[i + 1]];
    if (!(arriba - abajo > minimo)) continue;
    const enEste = pisan.filter((g) => g.desde <= abajo + minimo && g.hasta >= arriba - minimo);
    // Sin nada que la pise en este tramo va con su huella, sin triángulos.
    let queda = enEste.length === 0 ? [huella] : convexos;
    for (const g of enEste) queda = queda.flatMap((p) => restar(p, g.huella));
    for (const p of queda) tramos.push({ huella: p, desde: abajo, hasta: arriba });
  }
  return tramos;
}

// ---- El plano de corte ----------------------------------------------------

/**
 * A qué altura se corta la planta para dibujarla, en metros sobre el piso
 * terminado: lo que el plano atraviesa va cortado (rayado), lo de arriba en
 * proyección (en líneas de trazos) y lo de abajo se ve, en gris claro.
 */
export const PLANO_DE_CORTE = 1.2;

/** Dónde queda una pieza respecto del plano de corte. */
export type EnElCorte = "arriba" | "cortada" | "abajo";

/** Si una pieza, entre esas alturas, queda arriba, cortada o abajo del plano. */
export function enElCorte(desde: number, hasta: number, corte = PLANO_DE_CORTE): EnElCorte {
  if (desde >= corte - 1e-6) return "arriba";
  if (hasta <= corte + 1e-6) return "abajo";
  return "cortada";
}

// ---- Los prismas ----------------------------------------------------------

/** Una pieza como volumen: su huella y entre qué alturas está. */
type Prisma = { huella: Punto[]; convexa: boolean; desde: number; hasta: number };

const HOLGURA = 1e-9;

/** La superficie que comparten dos huellas, en píxeles². */
function comun(una: Prisma, otra: Prisma): Punto[] {
  if (una.convexa) return recortar(otra.huella, una.huella);
  if (otra.convexa) return recortar(una.huella, otra.huella);
  // Dos formas cualesquiera no se saben recortar entre sí. No pasa: una losa
  // sólo se compara con columnas.
  return [];
}

/**
 * Cuánto del volumen de una pieza está ocupado por otras, en píxeles² · m.
 *
 * Se corta la altura de la pieza en tramos, en cada nivel donde otra empieza
 * o termina: adentro de un tramo, las que la pisan son siempre las mismas, y
 * lo tapado es la superficie que le sacan entre todas por el alto del tramo.
 *
 * Donde dos de las otras se pisan entre sí —una columna y una viga que llega
 * a ella— ese pedazo se le saca una sola vez. Más de dos a la vez en el mismo
 * punto no se corrige: no es una estructura, es un dibujo encimado.
 */
function tapado(pieza: Prisma, otras: Prisma[]): number {
  const niveles = new Set<number>([pieza.desde, pieza.hasta]);
  for (const otra of otras) {
    for (const nivel of [otra.desde, otra.hasta]) {
      if (nivel > pieza.desde + HOLGURA && nivel < pieza.hasta - HOLGURA) niveles.add(nivel);
    }
  }
  const cortes = Array.from(niveles).sort((a, b) => a - b);
  const superficie = areaDe(pieza.huella);

  let volumen = 0;
  for (let i = 0; i + 1 < cortes.length; i++) {
    const abajo = cortes[i];
    const arriba = cortes[i + 1];
    const activas = otras.filter(
      (otra) => otra.desde <= abajo + HOLGURA && otra.hasta >= arriba - HOLGURA
    );
    if (activas.length === 0) continue;

    const partes = activas.map((otra) => comun(pieza, otra));
    let sacado = partes.reduce((t, parte) => t + areaDe(parte), 0);

    // Lo que dos de ellas le sacan en el mismo lugar se había contado doble.
    for (let k = 0; k < activas.length; k++) {
      if (partes[k].length < 3) continue;
      for (let l = k + 1; l < activas.length; l++) {
        if (partes[l].length < 3) continue;
        if (activas[l].convexa) sacado -= areaDe(recortar(partes[k], activas[l].huella));
        else if (activas[k].convexa) sacado -= areaDe(recortar(partes[l], activas[k].huella));
      }
    }

    volumen += Math.min(superficie, Math.max(0, sacado)) * (arriba - abajo);
  }
  return volumen;
}

// ---- Las medidas ----------------------------------------------------------

export type PiezaMedida = {
  id: string;
  nombre: string;
  /** Entre qué alturas está, en metros sobre el piso terminado. */
  desde: number;
  hasta: number;
  /** m³ de la pieza entera, sin mirar a las demás. */
  bruto: number;
  /** m³ que le quedan, sacándole lo que es de otra pieza. */
  neto: number;
};

export type VigaMedida = PiezaMedida & {
  material: Material;
  /** El de la línea marcada. De una metálica es lo que se computa. */
  largo: number;
  /**
   * Cuánto asoma debajo del fondo de la losa que tiene encima, en metros: lo
   * que se ve de la viga desde abajo. Null si no tiene losa encima.
   */
  bajoLosa: number | null;
};
export type LosaMedida = PiezaMedida & { superficie: number };
/** De una metálica, el hormigón es cero y lo que cuenta es `alto`: su largo. */
export type ColumnaMedida = PiezaMedida & { material: Material; alto: number };

export type MedidaDeEstructura = {
  /** Todas, las de hormigón y las metálicas. */
  columnas: ColumnaMedida[];
  vigas: VigaMedida[];
  losas: LosaMedida[];
  /** m³ netos de cada clase y de todo. */
  totalColumnas: number;
  totalVigas: number;
  totalLosas: number;
  total: number;
  /** m³ que se descontaron por cruces: bruto menos neto. */
  descontado: number;
};

/**
 * A qué alturas va una losa, en metros sobre el piso terminado de la planta.
 *
 * **La losa sostiene el piso de arriba, y es desde ese piso terminado que se
 * la ubica**: su cara de arriba queda `bajoNpt` más abajo —lo que ocupan el
 * contrapiso, la carpeta y el piso—, y su fondo, un espesor más abajo todavía.
 * El piso terminado que sostiene está a `pisoAPiso` del de la planta.
 *
 * Sin `bajoNpt` o sin `pisoAPiso` —no se dijo cuánto, o la planta todavía no
 * es de ningún piso de la obra— no hay de dónde colgarla: va con su fondo a
 * la altura de piso a techo de la planta, y `bajoNpt` vuelve con lo que eso
 * deja entre la losa y el piso de arriba, si se sabe, para mostrarlo.
 *
 * `propio` es lo que la losa dice de sí (`nivelPropioDeLosa`): qué cara
 * queda en ese nivel —la de arriba o el fondo— y, si se la midió desde el NPT
 * de esta planta, a cuánto (`enPlanta`). Sin él, como siempre: la cara de
 * arriba, desde el piso que sostiene.
 */
export function nivelesDeLosa(
  espesor: number,
  bajoNpt: number | null,
  alturaDePlanta: number,
  pisoAPiso: number | null,
  propio?: { de: "arriba" | "fondo"; enPlanta: number | null }
): { arriba: number; fondo: number; bajoNpt: number | null } {
  const de = propio?.de ?? "arriba";
  if (propio && propio.enPlanta !== null) {
    const arriba = de === "fondo" ? propio.enPlanta + espesor : propio.enPlanta;
    return { arriba, fondo: arriba - espesor, bajoNpt: pisoAPiso !== null ? pisoAPiso - arriba : null };
  }
  if (bajoNpt !== null && pisoAPiso !== null) {
    const cara = pisoAPiso - bajoNpt;
    const arriba = de === "fondo" ? cara + espesor : cara;
    return { arriba, fondo: arriba - espesor, bajoNpt };
  }
  const arriba = alturaDePlanta + espesor;
  return {
    arriba,
    fondo: alturaDePlanta,
    bajoNpt: pisoAPiso !== null ? pisoAPiso - arriba : null,
  };
}

/**
 * Lo que una losa dice de su propio nivel, para `nivelesDeLosa`. Nada si va
 * con lo de toda la planta: ése es siempre la cara de arriba, desde el piso
 * que sostiene.
 */
export function nivelPropioDeLosa(
  losa: Pick<Losa, "bajoNpt" | "nivelDesde" | "nivelDe" | "nivel">
): { de: "arriba" | "fondo"; enPlanta: number | null } | undefined {
  if (losa.nivelDesde === "planta") {
    return losa.nivel !== null ? { de: losa.nivelDe, enPlanta: losa.nivel } : undefined;
  }
  return losa.bajoNpt !== null ? { de: losa.nivelDe, enPlanta: null } : undefined;
}

/**
 * A qué altura queda la cara de arriba de una viga con el nivel puesto a
 * mano, en metros sobre el piso terminado de la planta. El nivel es el de la
 * cara que la viga diga (`nivelDe`): si es el del fondo, la de arriba queda
 * un alto más arriba. Null si va con su losa.
 */
export function caraDeArribaDeViga(viga: Pick<Viga, "nivel" | "nivelDe" | "alto">): number | null {
  if (viga.nivel === null) return null;
  return viga.nivelDe === "fondo" ? viga.nivel + viga.alto : viga.nivel;
}

/**
 * Cuánto hormigón lleva la estructura de una planta.
 *
 * **Los cruces se descuentan**, y quién se queda con el nudo está fijo:
 * primero la columna, después la losa, después la viga. Es la regla de un
 * cómputo métrico de hormigón: la columna va de corrido, la losa se mide
 * entera y la viga, por lo que asoma debajo de la losa y entre las caras de
 * las columnas. Entre dos vigas que se cruzan, el nudo es de la que se dibujó
 * primero.
 *
 * Las alturas, salvo que la pieza diga otra cosa:
 *
 *   losa      **referida al piso terminado que sostiene** —el del piso de
 *             arriba, a `pisoAPiso` del de la planta—: su cara de arriba queda
 *             `bajoNpt` por debajo de él (`nivelesDeLosa`). Si no se dijo
 *             cuánto, o la planta no es de ningún piso, su fondo va a la
 *             altura de piso a techo de la planta.
 *   viga      su cara de arriba, en la cara de arriba de la losa que tiene
 *             encima: **la altura de una viga incluye la losa**. Una de 12×45
 *             bajo una losa de 12 asoma 33.
 *   columna   desde la cara de arriba de la losa de abajo —`bajoNpt` por
 *             debajo del piso terminado de la planta— hasta el fondo de la
 *             losa que tiene encima.
 *
 * Las piezas **metálicas** —columnas y vigas— no entran en el hormigón: llevan
 * cero m³, no se quedan con ningún nudo, y lo suyo es el largo
 * (`ColumnaMedida.alto`, `VigaMedida.largo`). La viga metálica, además, va
 * **debajo** de su losa: su cara de arriba es el fondo de la losa.
 *
 * Es de **un** piso. Null sin escala: no hay con qué medir las huellas.
 */
export function medirEstructura(
  estructura: Estructura,
  mpp: number | null,
  alturaDePlanta: number,
  pisoAPiso: number | null = null
): MedidaDeEstructura | null {
  if (mpp === null) return null;

  const techo = alturaDePlanta > 0 ? alturaDePlanta : 0;
  const pixel2 = mpp * mpp;
  // Hasta dónde llega lo que no tiene una losa dibujada encima: la cara de
  // arriba de la estructura si se la refirió al piso que sostiene, y si no el
  // techo de la planta.
  const sinLosa =
    estructura.bajoNpt !== null && pisoAPiso !== null ? pisoAPiso - estructura.bajoNpt : techo;

  const losas = estructura.losas.map((losa) => {
    const niveles = nivelesDeLosa(
      losa.espesor,
      losa.bajoNpt ?? estructura.bajoNpt,
      techo,
      pisoAPiso,
      nivelPropioDeLosa(losa)
    );
    const prisma: Prisma = {
      huella: losa.puntos,
      convexa: false,
      desde: niveles.fondo,
      hasta: niveles.arriba,
    };
    const superficie = areaDe(losa.puntos) * pixel2;
    return { losa, prisma, superficie, bruto: superficie * losa.espesor };
  });

  // Las columnas arrancan en la cara de arriba de la losa de abajo, que está
  // lo mismo por debajo del piso terminado.
  const arranque = estructura.bajoNpt !== null ? -estructura.bajoNpt : 0;
  const columnas = estructura.columnas.map((columna) => {
    const huella = huellaDeColumna(columna, mpp);
    const desde = columna.desde ?? arranque;
    // Y llegan hasta el fondo de la losa que tienen encima: la más alta de
    // las que las cubren.
    let fondoDeSuLosa: number | null = null;
    for (const { prisma } of losas) {
      if (!(areaDe(recortar(prisma.huella, huella)) * pixel2 > 1e-6)) continue;
      fondoDeSuLosa = Math.max(fondoDeSuLosa ?? prisma.desde, prisma.desde);
    }
    // Salvo que diga cuánto sube, o —lo de antes— dónde termina medido desde
    // el piso terminado de arriba.
    const hasta =
      columna.altura !== null
        ? desde + columna.altura
        : columna.arriba !== null && pisoAPiso !== null
          ? pisoAPiso + columna.arriba
          : fondoDeSuLosa ?? sinLosa;
    const altura = Math.max(0, hasta - desde);
    const prisma: Prisma = { huella, convexa: true, desde, hasta: desde + altura };
    // Una metálica no lleva hormigón: es un perfil, y se mide por su largo.
    const bruto =
      columna.material === "metalica" ? 0 : columna.ancho * columna.profundidad * altura;
    return { columna, prisma, altura, bruto };
  });

  const vigas = estructura.vigas.map((viga) => {
    const huella = huellaDeVigaUnida(viga, estructura.vigas, mpp);
    const metalica = viga.material === "metalica";
    // El largo es el de la huella ya unida a sus vecinas: el que tiene de
    // hormigón, rincón incluido.
    const largoUnido = viga.ancho > 0 ? (areaDe(huella) * pixel2) / viga.ancho : distancia(viga.a, viga.b) * mpp;
    if (viga.tabique) {
      // Un tabique va como una columna: de la cara de arriba de la losa de
      // abajo al fondo de la losa más alta que tiene encima. Salvo que diga de
      // dónde arranca —sobre el piso terminado— o cuánto sube.
      let fondoDeSuLosa: number | null = null;
      for (const { prisma } of losas) {
        if (!(areaDe(recortar(prisma.huella, huella)) * pixel2 > 1e-6)) continue;
        fondoDeSuLosa = Math.max(fondoDeSuLosa ?? prisma.desde, prisma.desde);
      }
      const desde = viga.desde ?? arranque;
      const hasta = viga.altura !== null ? desde + viga.altura : fondoDeSuLosa ?? sinLosa;
      const prisma: Prisma = { huella, convexa: true, desde, hasta: Math.max(desde, hasta) };
      const largo = largoUnido;
      return {
        viga,
        prisma,
        largo,
        bajoLosa: null,
        bruto: metalica ? 0 : viga.ancho * (prisma.hasta - prisma.desde) * largo,
      };
    }
    // Su cara de arriba: la de la losa más alta que tenga encima si es de
    // hormigón —se cuela con ella—, o el fondo de esa losa si es metálica
    // —la sostiene desde abajo—. Con el nivel puesto a mano, su losa es la que
    // la toca en altura.
    const propio = caraDeArribaDeViga(viga);
    let arriba = propio;
    let fondoDeSuLosa: number | null = null;
    for (const { prisma } of losas) {
      if (!(areaDe(recortar(prisma.huella, huella)) * pixel2 > 1e-6)) continue;
      if (propio === null) {
        if (fondoDeSuLosa === null || prisma.desde > fondoDeSuLosa) {
          arriba = metalica ? prisma.desde : prisma.hasta;
          fondoDeSuLosa = prisma.desde;
        }
      } else if (
        prisma.hasta > propio - viga.alto + HOLGURA &&
        prisma.desde < propio - HOLGURA
      ) {
        fondoDeSuLosa = Math.min(fondoDeSuLosa ?? prisma.desde, prisma.desde);
      }
    }
    // Sin losa encima, su cara de arriba va adonde iría la de la estructura.
    const tope = arriba ?? sinLosa;
    const prisma: Prisma = { huella, convexa: true, desde: tope - viga.alto, hasta: tope };
    const largo = largoUnido;
    return {
      viga,
      prisma,
      largo,
      bajoLosa: fondoDeSuLosa === null ? null : Math.max(0, fondoDeSuLosa - prisma.desde),
      // Una metálica no lleva hormigón: lo suyo es el largo del perfil.
      bruto: metalica ? 0 : viga.ancho * viga.alto * largo,
    };
  });

  // Sólo las de hormigón se quedan con el nudo. Un perfil metálico que llega
  // a una viga o atraviesa una losa no les saca hormigón: su sección es el
  // rectángulo que lo envuelve, no lo que ocupa.
  // Los tabiques van con las columnas: se quedan con el nudo.
  const deHormigon = (v: (typeof vigas)[number]) => v.viga.material === "hormigon";
  const prismasDeColumnasSolas = columnas
    .filter((c) => c.columna.material === "hormigon")
    .map((c) => c.prisma);
  const prismasDeColumnas = [
    ...prismasDeColumnasSolas,
    ...vigas.filter((v) => v.viga.tabique && deHormigon(v)).map((v) => v.prisma),
  ];
  const prismasDeLosas = losas.map((l) => l.prisma);

  const columnasMedidas: ColumnaMedida[] = columnas.map(({ columna, prisma, altura, bruto }) => ({
    id: columna.id,
    nombre: columna.nombre,
    material: columna.material,
    desde: prisma.desde,
    hasta: prisma.hasta,
    alto: altura,
    bruto,
    neto: bruto,
  }));

  const losasMedidas: LosaMedida[] = losas.map(({ losa, prisma, superficie, bruto }) => ({
    id: losa.id,
    nombre: losa.nombre,
    desde: prisma.desde,
    hasta: prisma.hasta,
    superficie,
    bruto,
    neto: Math.max(0, bruto - tapado(prisma, prismasDeColumnas) * pixel2),
  }));

  const vigasMedidas: VigaMedida[] = vigas.map(({ viga, prisma, largo, bajoLosa, bruto }, i) => ({
    id: viga.id,
    nombre: viga.nombre,
    material: viga.material,
    desde: prisma.desde,
    hasta: prisma.hasta,
    largo,
    bajoLosa,
    bruto,
    neto:
      viga.material === "metalica"
        ? 0
        : viga.tabique
          ? // Un tabique cede sólo ante las columnas y los tabiques de antes.
            Math.max(
              0,
              bruto -
                tapado(prisma, [
                  ...prismasDeColumnasSolas,
                  ...vigas
                    .slice(0, i)
                    .filter((otra) => otra.viga.tabique && deHormigon(otra))
                    .map((otra) => otra.prisma),
                ]) *
                  pixel2
            )
          : Math.max(
              0,
              bruto -
                tapado(prisma, [
                  ...prismasDeColumnas,
                  ...prismasDeLosas,
                  // Las vigas de hormigón de antes: el nudo es de la que se
                  // dibujó primero. Un perfil que la cruza no le saca nada.
                  ...vigas
                    .slice(0, i)
                    .filter((otra) => !otra.viga.tabique && deHormigon(otra))
                    .map((otra) => otra.prisma),
                ]) *
                  pixel2
            ),
  }));

  const suma = (piezas: PiezaMedida[], cual: "bruto" | "neto") =>
    piezas.reduce((t, p) => t + p[cual], 0);
  const totalColumnas = suma(columnasMedidas, "neto");
  const totalVigas = suma(vigasMedidas, "neto");
  const totalLosas = suma(losasMedidas, "neto");
  const bruto =
    suma(columnasMedidas, "bruto") + suma(vigasMedidas, "bruto") + suma(losasMedidas, "bruto");
  const total = totalColumnas + totalVigas + totalLosas;

  return {
    columnas: columnasMedidas,
    vigas: vigasMedidas,
    losas: losasMedidas,
    totalColumnas,
    totalVigas,
    totalLosas,
    total,
    descontado: bruto - total,
  };
}

/**
 * Las piezas de hormigón de la planta como volúmenes: la huella de cada una,
 * en píxeles, y entre qué alturas está, en metros sobre el piso terminado.
 *
 * Es lo que le saca lugar a lo demás: **donde hay hormigón no hay ladrillo**,
 * así que con esto se le descuenta a cada muro la columna que tiene adentro y
 * la viga que lo corona. Las metálicas no van: un perfil no ocupa el
 * rectángulo que lo envuelve, y el muro lo rodea.
 */
export function prismasDeHormigon(
  estructura: Estructura,
  mpp: number | null,
  alturaDePlanta: number,
  pisoAPiso: number | null = null
): { huella: Punto[]; desde: number; hasta: number }[] {
  const medida = medirEstructura(estructura, mpp, alturaDePlanta, pisoAPiso);
  if (!medida || mpp === null) return [];

  const niveles = new Map(
    [...medida.columnas, ...medida.vigas, ...medida.losas].map((m) => [m.id, m] as const)
  );
  const prismas: { huella: Punto[]; desde: number; hasta: number }[] = [];
  const sumar = (id: string, huella: Punto[]) => {
    const n = niveles.get(id);
    if (n && huella.length >= 3 && n.hasta > n.desde) {
      prismas.push({ huella, desde: n.desde, hasta: n.hasta });
    }
  };
  for (const c of estructura.columnas) {
    if (c.material === "hormigon") sumar(c.id, huellaDeColumna(c, mpp));
  }
  for (const v of estructura.vigas) {
    if (v.material === "hormigon") sumar(v.id, huellaDeVigaUnida(v, estructura.vigas, mpp));
  }
  for (const l of estructura.losas) sumar(l.id, l.puntos);
  return prismas;
}

/**
 * Hasta dónde sube el tronco de cada base, en metros sobre el nivel de
 * fundación —el piso terminado de su planta—: **hasta el fondo de la viga de
 * fundación que pasa por encima** (elegido con el usuario, 29/12/2026). Si lo
 * cruzan dos, el de la más baja.
 *
 * Sin viga encima, hasta donde arranca la columna de la planta de arriba: la
 * cara de arriba de la estructura, `bajoNpt` por debajo del piso que sostiene
 * —o el techo de la planta, si eso no se dijo—, como lo que no tiene una losa
 * dibujada encima (`medirEstructura`).
 *
 * También dice, de cada base, qué columna de hormigón tiene encima, para el
 * C1/C2 de su rótulo.
 */
export function troncosHasta(
  bases: Base[],
  estructura: Estructura,
  mpp: number | null,
  alturaDePlanta: number,
  pisoAPiso: number | null = null,
  medida: MedidaDeEstructura | null = medirEstructura(estructura, mpp, alturaDePlanta, pisoAPiso),
  /** Las vigas de la planta de arriba, ya en este plano (`vigasSobre`). */
  deArriba: VigaDeArriba[] = []
): Map<string, { hasta: number; columna: Columna | null }> {
  const resultado = new Map<string, { hasta: number; columna: Columna | null }>();
  if (mpp === null || bases.length === 0) return resultado;
  const techo = alturaDePlanta > 0 ? alturaDePlanta : 0;
  const sinViga =
    estructura.bajoNpt !== null && pisoAPiso !== null ? pisoAPiso - estructura.bajoNpt : techo;
  const pixel2 = mpp * mpp;
  const vigas = estructura.vigas
    .filter((v) => !v.tabique)
    .map((v) => ({
      huella: huellaDeVigaUnida(v, estructura.vigas, mpp),
      fondo: medida?.vigas.find((m) => m.id === v.id)?.desde ?? null,
    }))
    .concat(deArriba);
  const columnas = estructura.columnas
    .filter((c) => c.material === "hormigon")
    .map((c) => ({ columna: c, huella: huellaDeColumna(c, mpp) }));
  for (const base of bases) {
    const tronco = huellaDeTronco(base, mpp);
    let hasta: number | null = null;
    for (const v of vigas) {
      if (v.fondo === null || !(areaDe(recortar(v.huella, tronco)) * pixel2 > 1e-6)) continue;
      hasta = hasta === null ? v.fondo : Math.min(hasta, v.fondo);
    }
    const columna =
      columnas.find((c) => areaDe(recortar(c.huella, tronco)) * pixel2 > 1e-6)?.columna ?? null;
    // Salvo que la base lo diga (`Base.troncoNivel`): entonces, hasta ahí.
    resultado.set(base.id, { hasta: base.troncoNivel ?? hasta ?? sinViga, columna });
  }
  return resultado;
}

/**
 * Una viga de otra planta: su huella y a qué altura está su fondo.
 *
 * Las vigas de fundación suelen dibujarse en su propia planta, arriba de la
 * de bases (pedido del usuario, 30/12/2026: "esas intersecciones entre viga
 * de fundación y base se computan una sola"): el tronco tiene que cortar en
 * su fondo igual, o el nudo se cuenta en la viga y en el tronco.
 *
 * `VigaEnObra` va en metros del edificio —alrededor del punto guía, girada a
 * como está el edificio, como en el 3D— y con el fondo en el nivel de la obra:
 * no depende de ninguna planta. `VigaDeArriba` es la misma ya llevada a un
 * plano: en sus píxeles, y con el fondo sobre su piso terminado.
 */
export type VigaEnObra = { huella: Punto[]; fondo: number };
export type VigaDeArriba = { huella: Punto[]; fondo: number };

type PlantaConEstructura = {
  dibujo: Pick<Dibujo, "estructura" | "guia" | "giro">;
  escala: Escala | null;
  altura: number;
};

/**
 * Las vigas de una planta, en el edificio. `piso` es el suyo: su nivel y lo
 * que tiene de piso a piso. Sin escala o sin punto guía no hay cómo
 * ubicarlas respecto de otra planta: ninguna.
 */
export function vigasEnObra(planta: PlantaConEstructura, piso: { cota: number; altura: number }): VigaEnObra[] {
  const mpp = metrosPorPixel(planta.escala);
  const { guia, giro, estructura } = planta.dibujo;
  if (mpp === null || guia === null) return [];
  const medida = medirEstructura(estructura, mpp, planta.altura, piso.altura);
  const vigas: VigaEnObra[] = [];
  for (const v of estructura.vigas) {
    const m = v.tabique ? undefined : medida?.vigas.find((x) => x.id === v.id);
    if (!m) continue;
    vigas.push({
      huella: huellaDeVigaUnida(v, estructura.vigas, mpp).map((p) =>
        girarLibre({ x: (p.x - guia.x) * mpp, y: (p.y - guia.y) * mpp }, giro)
      ),
      fondo: piso.cota + m.desde,
    });
  }
  return vigas;
}

/** Las vigas del edificio, en el plano de una planta que está a `cota`. */
export function alPlanoDe(
  vigas: VigaEnObra[],
  planta: { guia: Punto | null; giro: number; mpp: number | null; cota: number | null }
): VigaDeArriba[] {
  const { guia, giro, mpp, cota } = planta;
  if (guia === null || mpp === null || cota === null) return [];
  return vigas.map((v) => ({
    huella: v.huella.map((p) => {
      const q = girarLibre(p, -giro);
      return { x: guia.x + q.x / mpp, y: guia.y + q.y / mpp };
    }),
    fondo: v.fondo - cota,
  }));
}

/**
 * Las vigas del piso que está justo encima de una planta, en el edificio: las
 * que pueden pisar los troncos de sus bases. Ninguna si la planta no es de
 * ningún piso, o si el de arriba no tiene planta, escala o punto guía.
 */
export function vigasDelPisoDeArriba(
  plantaId: string,
  plantas: (PlantaConEstructura & { id: string })[],
  pisos: { plantaId: string | null; cota: number; altura: number }[]
): VigaEnObra[] {
  const suPiso = pisos.find((p) => p.plantaId === plantaId);
  if (!suPiso) return [];
  const arriba = pisos
    .filter((p) => p.cota > suPiso.cota && p.plantaId !== null && p.plantaId !== plantaId)
    .sort((a, b) => a.cota - b.cota)[0];
  const planta = arriba ? plantas.find((p) => p.id === arriba.plantaId) : undefined;
  return planta && arriba ? vigasEnObra(planta, arriba) : [];
}

/**
 * Lo mismo, ya en el plano de la planta: lo que `troncosHasta` recibe. Sólo
 * si tiene bases, que es para lo único que sirve.
 */
export function vigasSobre(
  planta: { id: string; dibujo: Pick<Dibujo, "guia" | "giro" | "bases">; escala: Escala | null },
  plantas: (PlantaConEstructura & { id: string })[],
  pisos: { plantaId: string | null; cota: number; altura: number }[]
): VigaDeArriba[] {
  if (planta.dibujo.bases.length === 0) return [];
  return alPlanoDe(vigasDelPisoDeArriba(planta.id, plantas, pisos), {
    guia: planta.dibujo.guia,
    giro: planta.dibujo.giro,
    mpp: metrosPorPixel(planta.escala),
    cota: pisos.find((p) => p.plantaId === planta.id)?.cota ?? null,
  });
}

/**
 * Una columna llevada de su plano al edificio y del edificio a otro plano,
 * para pasarla de piso (pedido del usuario, 30/12/2026: "una columna la
 * dibujo en vigas de fundación y la tengo que cambiar a planta baja").
 *
 * En el edificio su punto va en metros alrededor del punto guía, y todo
 * girado a como está el edificio (`Dibujo.giro`), igual que `vigasEnObra`.
 * Cae en el mismo lugar del edificio, con su ancla y su giro. **Sus niveles
 * no se tocan**: `desde` y `altura` pasan a medirse desde el NPT del piso
 * nuevo, que es lo que se quiere al corregir en qué piso está.
 *
 * Null sin punto guía o sin escala: no hay cómo ubicarla.
 */
export function columnaAlEdificio(
  columna: Columna,
  planta: { guia: Punto | null; giro: number; mpp: number | null }
): Columna | null {
  const { guia, giro, mpp } = planta;
  if (guia === null || mpp === null) return null;
  return {
    ...columna,
    p: girarLibre({ x: (columna.p.x - guia.x) * mpp, y: (columna.p.y - guia.y) * mpp }, giro),
    giro: normalizarGiro(columna.giro + giro),
  };
}

export function columnaDelEdificio(
  columna: Columna,
  planta: { guia: Punto | null; giro: number; mpp: number | null }
): Columna | null {
  const { guia, giro, mpp } = planta;
  if (guia === null || mpp === null) return null;
  const q = girarLibre(columna.p, -giro);
  return {
    ...columna,
    p: { x: guia.x + q.x / mpp, y: guia.y + q.y / mpp },
    giro: normalizarGiro(columna.giro - giro),
  };
}

/** El rectángulo de arriba del tronco de una base en el plano, en píxeles:
 *  donde apoya la viga y arranca la columna (en cuña, el más chico). */
export function huellaDeTronco(base: Base, mpp: number): Punto[] {
  const t = troncoDeArriba(base);
  const angulo = (base.giro * Math.PI) / 180;
  const cos = Math.cos(angulo);
  const sen = Math.sin(angulo);
  return [
    [t.u0, t.v0],
    [t.u1, t.v0],
    [t.u1, t.v1],
    [t.u0, t.v1],
  ].map(([u, v]) => ({ x: base.p.x + (u * cos - v * sen) / mpp, y: base.p.y + (u * sen + v * cos) / mpp }));
}

/**
 * El nombre que le toca a una pieza nueva: el prefijo y el número que sigue
 * al más alto que ya está. V01, V02; si se borró la V02, la próxima es V03 y
 * no otra V02, que es como se numera un plano.
 */
export function siguienteNombre(prefijo: string, usados: string[]): string {
  let mayor = 0;
  // Con cuántas cifras se viene numerando: después de C1 va C2, no C02.
  let cifras = 2;
  for (const nombre of usados) {
    // Sólo los de esta serie: la CM03 no hace que la próxima C sea la C04.
    const partes = nombre.trim().match(/^(.*?)(\d+)$/);
    if (!partes || partes[1] !== prefijo) continue;
    if (Number(partes[2]) >= mayor) {
      mayor = Number(partes[2]);
      cifras = partes[2].length;
    }
  }
  return `${prefijo}${String(mayor + 1).padStart(cifras, "0")}`;
}

/**
 * El nombre que se le ofrece a la próxima pieza: **sigue la serie de la
 * última** que se puso. Si a una columna se la llamó CM01, la que viene es
 * CM02 sin tener que escribirlo; sin ninguna antes, o si la última no termina
 * en número, arranca la serie de siempre (`porDefecto`: C, V, L).
 *
 * `piezas` son las de la misma clase, en el orden en que se dibujaron.
 */
export function nombreQueSigue(porDefecto: string, piezas: { nombre: string }[]): string {
  const ultima = piezas[piezas.length - 1]?.nombre.trim().match(/^(.*?)(\d+)$/);
  return siguienteNombre(
    ultima ? ultima[1] : porDefecto,
    piezas.map((p) => p.nombre)
  );
}

/** Los tipos se reexportan para quien sólo necesita la estructura. */
export type { Columna, Estructura, Losa, Viga };
