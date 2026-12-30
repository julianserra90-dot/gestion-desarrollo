/**
 * Una planta levantada: lo que se dibujó, como sólidos en metros.
 *
 * El dibujo de una planta es plano y está en píxeles; el 3D necesita cajas.
 * Acá cada cosa se vuelve un **prisma**: una huella en planta —un polígono,
 * en metros— y entre qué alturas está, medidas desde el piso terminado de la
 * planta, que es su 0,00. Con eso alcanza para todo lo que se dibuja: un muro
 * es un rectángulo levantado, una losa un polígono con espesor.
 *
 * Además de los prismas salen dos cosas que el visor no sabría sacar solo:
 *
 *   las **aristas**   Un muro con una puerta son varias cajas —los paños, el
 *                     dintel—, y dos muros que se encuentran se pisan en la
 *                     esquina. Dibujando el borde de cada caja queda una
 *                     línea en cada junta. Las aristas de acá son las del
 *                     **conjunto**: lo que es del mismo material se lee como
 *                     una sola pieza (`aristasDe`).
 *
 *   las **fichas**    Qué es cada cosa y sus datos, para mostrarlos al
 *                     tocarla.
 *
 * Es un modelo **general**, para ver el edificio armado y encontrar lo que no
 * cierra —un piso que pisa al de arriba, una columna que no llega—. No es un
 * modelo de detalle.
 *
 * Sin React, sin three y sin base: son cuentas. Las hace el servidor y le
 * pasa el resultado al visor, que sólo sabe dibujar.
 */

import { formatM2, formatM3, formatMetros, formatNivel } from "@/lib/format";
import {
  type Capa,
  type Dibujo,
  type Escala,
  type Punto,
  areaDe,
  centroDe as centroDeArea,
  distancia,
  girar,
  metrosPorPixel,
  nombreDeApertura,
} from "@/lib/planta-dibujo";
import {
  huellaDeColumna,
  huellaDeVigaUnida,
  medirEstructura,
  prismasDeHormigon,
  recortar,
  sinLoQueLeGanan,
  troncosHasta,
  type VigaDeArriba,
  type Tramo,
} from "@/lib/planta-estructura";
import { medirEncofrado } from "@/lib/planta-encofrado";
import { anilloDeBuna, contornoDeCielorraso, ladosDeBuna, largoDeBuna } from "@/lib/planta-bunas";
import { cajaDe, LADO_DE_CENTRO, puntoDeBoca, SALIENTE_DE_TAPA, simboloDe } from "@/lib/planta-electricidad";
import { piezasDeCapas } from "@/lib/planta-capas";
import { carasPintables } from "@/lib/planta-pintura";
import {
  areaDeSuperficie,
  PORCENTAJES_INICIALES,
  porcentajeDe,
  TIPOS_DE_SUPERFICIE,
  type PorcentajesDeVenta,
  type TipoDeSuperficie,
} from "@/lib/planta-superficies";
import type { Composicion } from "@/lib/tipos-de-muro";
import {
  type Cara,
  type Pano,
  adentro as dentro,
  arranqueDe,
  carasVisibles,
  cuantoDeBanquina,
  cuantoDelRevestimiento,
  cuerpoDeMuro,
  franjasEnPlanta,
  mamposteriaDeMuro,
  medirCaras,
  panosDeMuro,
  sombraEnMuro,
  vanosDeMuro,
} from "@/lib/planta-trazo";
import { CLASES_DE_HERRERIA, enTramo, intervaloDeModulo, medirHerreria } from "@/lib/planta-herreria";
import { calcularEscalera, FORMAS_DE_ESCALERA } from "@/lib/planta-escaleras";
import { calcularBase, tipoDeBase, TIPOS_DE_BASE } from "@/lib/planta-bases";

/** Qué es cada sólido: decide de qué color va y con qué se prende o apaga. */
export type ClaseDeSolido =
  | "muro"
  /** Lo que va sobre el ladrillo: revoques, revestimientos. */
  | "capa"
  /** Una pintura sobre una cara: no tiene espesor, se la ve como una piel de
   *  color sobre lo que pinta. */
  | "pintura"
  | "vidrio"
  | "puerta"
  | "piso"
  | "cielorraso"
  /** Un cajón de cielorraso: con su capa de vista, como en la planta, para
   *  poder apagar el cielorraso y seguir viéndolo. */
  | "cajon"
  /** La pintura de una cara de un cajón: va con los cajones, no con las capas. */
  | "pinturaDeCajon"
  /** Una banquina: la base de albañilería de un mueble, del piso para arriba,
   *  con su capa de vista. */
  | "banquina"
  /** El revestimiento de un lado de una banquina: una piel de 1 cm, que va
   *  con las banquinas. */
  | "revestimientoDeBanquina"
  /** La herrería: postes, pasamanos y las hojas de puertas y portones. */
  | "herreria"
  /** La buña del cielorraso: un perfil chico en su borde, por los lados que
   *  la llevan. */
  | "buna"
  | "losa"
  | "viga"
  | "columna"
  | "metal"
  /** Una escalera de hormigón: sus escalones y sus descansos. */
  | "escalera"
  /** El ángulo L del borde de cada escalón. */
  | "nariz"
  /** Una base de fundación: talón, pirámide y tronco. */
  | "base"
  /** El hormigón de limpieza debajo de una base. */
  | "limpieza"
  /** Una boca de electricidad: la tapa de su caja, o el centro en el techo. */
  | "boca"
  /** Las superficies de venta: una lámina sobre el piso, del color de su
   *  tipo. Una clase por tipo, que es lo que les da el color. */
  | "ventaCubierta"
  | "ventaSemicubierta"
  | "ventaDescubierta";

/** La clase de sólido de cada tipo de superficie de venta. */
export const CLASE_DE_VENTA: Record<TipoDeSuperficie, ClaseDeSolido> = {
  cubierta: "ventaCubierta",
  semicubierta: "ventaSemicubierta",
  descubierta: "ventaDescubierta",
};

/** De qué alto se ve la lámina de una superficie de venta, sobre el piso
 *  terminado: lo justo para que no se pierda dentro del piso. */
const LAMINA_DE_VENTA = { desde: 0.01, hasta: 0.05 };

export type Solido = {
  clase: ClaseDeSolido;
  /** De qué cosa del dibujo es: la clave de su ficha en `Modelo.objetos`. Un
   *  muro con una puerta son varios sólidos del mismo objeto. */
  objeto: string;
  /** La huella, en metros: x0, y0, x1, y1… La y crece hacia abajo, como en
   *  el plano. */
  puntos: number[];
  /** Entre qué alturas está, en metros sobre el piso terminado de la planta. */
  desde: number;
  hasta: number;
  /** Cuando el fondo no es plano —el de un escalón, que sigue la losa
   *  rampa—, su altura en cada punto de la huella. `desde` es la más baja. */
  fondo?: number[];
  /** Igual con la cara de arriba —la de una cara de la pirámide de una
   *  base—: su altura en cada punto de la huella. `hasta` es la más alta. */
  techo?: number[];
  /**
   * Qué tareas lleva **esta pieza**, cuando las piezas de una cosa no llevan
   * lo mismo: el piso de un ambiente lleva el contrapiso y el porcelanato, su
   * cielorraso la placa de yeso. Mirando el avance del contrapiso se pinta el
   * piso y no el cielorraso. Sin esto, la pieza lleva todo lo de su cosa.
   */
  tareas?: string[];
};

/**
 * Un dato de la ficha: qué es, cuánto, y —cuando el valor es una lista de
 * capas— de qué tarea sale cada pedazo.
 *
 * Eso es lo que deja mirar un rubro y que la ficha hable **sólo de él**: el
 * baño mirando Aislaciones muestra su cementicia y no el durlock del
 * cielorraso ni el porcelanato del piso, que son de otros rubros. Sin
 * `partes`, el renglón no es de ningún rubro en particular —la superficie, un
 * espesor, un nivel— y se muestra siempre.
 */
export type Renglon = [que: string, cuanto: string, partes?: ParteDeRenglon[]];

/** Un pedazo de un renglón y la tarea de la que sale; null, sin definir. */
export type ParteDeRenglon = { texto: string; tarea: string | null };

/** Lo que se muestra de una cosa al tocarla. */
export type Ficha = {
  /** Qué es: "Muro", "Puerta", "Columna". */
  titulo: string;
  /** Su nombre, si tiene: "P1", "C03", "Baño". */
  nombre: string;
  /** Sus datos, de a pares: qué es y cuánto. */
  renglones: Renglon[];
  /** Lo que se le puede cambiar desde acá: sus alturas y sus medidas. */
  campos: Campo[];
  /**
   * Las tareas del cómputo que lleva, con lo que mide de cada una: el muro su
   * ladrillo y las capas de su tipo, una capa dibujada su revoque, una columna
   * su hormigón. Es con lo que se marca el avance en el 3D.
   */
  tareas?: TareaDeObjeto[];
};

/**
 * Una tarea de una cosa del dibujo y cuánto lleva de ella: en m² y en m³, y en
 * una abertura también en metros —su perímetro— y en unidades: es una.
 */
export type TareaDeObjeto = {
  tarea: string;
  superficie: number;
  volumen: number;
  largo: number;
  unidades: number;
};

/**
 * Una medida de una cosa que se puede corregir mirando el 3D, en metros.
 * `clave` es cómo se llama en el dibujo: es lo que viaja al guardar
 * (`lib/planta-edicion.ts`).
 */
export type Campo = {
  clave: string;
  nombre: string;
  valor: number | null;
  /** Lo que se lee con el campo vacío, que es lo que le toca sola. Sin esto,
   *  el campo no se puede vaciar. */
  vacio?: string;
  /** Si puede ser negativo: un nivel. */
  conSigno?: boolean;
  /** Si puede ser cero: un antepecho. */
  desdeCero?: boolean;
  /**
   * Las tareas de las que es este campo, cuando es de una parte de la cosa y
   * no de toda: la altura del cielorraso es del cielorraso. Mirando otro
   * rubro no se muestra. Sin esto, el campo es de la cosa y se muestra
   * siempre.
   */
  tareas?: string[];
};

export type Modelo = {
  solidos: Solido[];
  /** Las aristas a dibujar de cada clase: x, y, z de cada punta, de a dos. */
  aristas: { clase: ClaseDeSolido; lineas: number[] }[];
  objetos: Record<string, Ficha>;
  /** Cuánto ocupa en planta, en metros: su huella arranca en 0,0. */
  ancho: number;
  fondo: number;
  /**
   * Dónde estaba ese 0,0 en el plano de la planta, en metros: lo que se le
   * restó a todo. Con esto un punto tocado en el 3D vuelve a su lugar en el
   * dibujo —el bote de pintura—.
   */
  origen: { x: number; y: number };
  /**
   * Las caras que se pueden pintar (`carasPintables`), en metros y corridas
   * como los sólidos: el bote resalta la que tiene el mouse encima y, al
   * tocarla, manda su tramo.
   */
  caras: CaraEn3D[];
};

/** Una cara pintable, como la ve el 3D. */
export type CaraEn3D = {
  /** Lo que se manda al pintarla. */
  tramo: { muroId: string; cara: 1 | -1 | "a" | "b"; desde: number; hasta: number };
  ambienteId: string | null;
  /** Sus dos puntas sobre el plano, en metros: x, y. */
  a: [number, number];
  b: [number, number];
  /** Hacia dónde mira, sobre el plano: hacia su ambiente. */
  n: [number, number];
  /** Entre qué alturas iría la pintura. `abajo` null: revestida hasta
   *  arriba, no se pinta. */
  abajo: number | null;
  arriba: number;
  /** Cuánto tiene encima: dónde queda la cara terminada, en metros. */
  grosor: number;
};

/** El perfil de la buña en el 3D: un cuadradito de 2 cm, para verla. */
const PERFIL_DE_BUNA = 0.02;

/** Lo que mide de grueso una pintura en el 3D: lo justo para verla. */
const PIEL_DE_PINTURA = 0.004;

/** El espesor con que se dibuja lo que no tiene uno cargado: un piso sin
 *  capas, un cielorraso, un vidrio. Lo justo para que se vea. */
const FINO = 0.02;
/** El de la hoja de una puerta. */
const HOJA = 0.04;
/** El ala del ángulo de nariz de un escalón: 1 1/4", lo más común. */
const ALA_DE_NARIZ = 0.032;
/** Menos que esto no es un tramo de muro: un milímetro. */
const MINIMO = 0.001;

/** Un sólido mientras se arma, con a qué conjunto de aristas pertenece. */
type EnObra = Solido & { grupo: string };

/**
 * El modelo de una planta, o null si no tiene escala: sin ella no hay metros.
 *
 * `pisoAPiso` es lo que hay de su piso terminado al del piso de arriba, si la
 * planta es de algún piso de la obra: de ahí se cuelga la estructura
 * (`medirEstructura`). `nombres` son los de las tareas del catálogo, por su
 * id, para decir de qué es cada cosa.
 *
 * Cada planta se calcó sobre su propio plano, con su propio origen. Con
 * `porGuia` se corre para que el punto guía quede en 0,0, y así las plantas
 * se apilan alineadas por ese lugar común. Si no, la huella se corre para que
 * arranque en 0,0: apiladas por su esquina coinciden si todos los pisos ocupan
 * lo mismo, que es lo de casi todo edificio entre medianeras.
 *
 * Cuando sólo algunas tienen punto guía (`porGuia` con `esquina`), ésas van
 * por él, y la que no lo tiene apoya su esquina en `esquina`: la de las que sí,
 * ya alineadas (`esquinaDeLasGuiadas`), y girada a como está el edificio.
 */
export function modeloDePlanta(
  planta: { dibujo: Dibujo; escala: Escala | null; altura: number },
  pisoAPiso: number | null,
  nombres: Map<string, string> = new Map(),
  tipos: Map<string, Composicion> = new Map(),
  /** Las subtareas de cada tarea del catálogo: el pastinado, del porcelanato. */
  subtareas: Map<string, string[]> = new Map(),
  /** Las tareas que revisten: hasta dónde llegan es desde dónde se pinta. */
  revestimientos: Set<string> = new Set(),
  /**
   * Apilar por el punto guía y no por la esquina: `true` si todas lo tienen;
   * si sólo algunas, dónde va la esquina de las que no, en metros del modelo.
   */
  porGuia: boolean | { esquina: { x: number; y: number } } = false,
  /** A cuánto se vende cada tipo de superficie en la obra. */
  porcentajes: PorcentajesDeVenta = PORCENTAJES_INICIALES,
  /** Las vigas de la planta de arriba, en este plano (`vigasSobre`): donde
   *  cortan los troncos de las bases. */
  vigasDeArriba: VigaDeArriba[] = []
): Modelo | null {
  const mpp = metrosPorPixel(planta.escala);
  if (mpp === null) return null;

  const { dibujo } = planta;
  const techo = planta.altura > 0 ? planta.altura : 0;
  const enObra: EnObra[] = [];
  const objetos: Record<string, Ficha> = {};
  const sumar = (
    clase: ClaseDeSolido,
    objeto: string,
    grupo: string,
    huella: Punto[],
    desde: number,
    hasta: number,
    tareas?: string[],
    fondo?: number[],
    techo?: number[]
  ) => {
    if (huella.length < 3 || !(hasta - desde > MINIMO)) return;
    enObra.push({
      clase,
      objeto,
      grupo,
      puntos: huella.flatMap((p) => [p.x * mpp, p.y * mpp]),
      desde,
      hasta,
      ...(tareas ? { tareas } : {}),
      ...(fondo ? { fondo } : {}),
      ...(techo ? { techo } : {}),
    });
  };
  /** Las tareas de unas capas, con sus subtareas: el pastinado va con el porcelanato. */
  const tareasDe = (lista: Capa[]) => {
    const ids = lista.map((c) => c.tarea).filter((t): t is string => !!t);
    return Array.from(new Set([...ids, ...ids.flatMap((id) => subtareas.get(id) ?? [])]));
  };
  const tarea = (id: string | null) =>
    id === null ? "Sin definir" : nombres.get(id) ?? "Tarea que ya no está en el catálogo";
  /** Las mismas capas, una por una y con su tarea, para que el 3D pueda
   *  quedarse con las del rubro que se está mirando. */
  const partesDe = (lista: Capa[]): ParteDeRenglon[] =>
    lista.map((c) => ({
      texto: `${tarea(c.tarea)}${c.espesor !== null ? ` (${cm(c.espesor)})` : ""}`,
      tarea: c.tarea,
    }));
  /** Las capas en una línea, de la primera a la última, con su espesor. */
  const capas = (lista: Capa[]) =>
    lista.length === 0
      ? "Sin definir"
      : lista
          .map((c) => `${tarea(c.tarea)}${c.espesor !== null ? ` (${cm(c.espesor)})` : ""}`)
          .join(" + ");

  // El hormigón, con las mismas alturas con que se lo computa: es lo que le
  // saca lugar a los muros.
  const hormigon = prismasDeHormigon(dibujo.estructura, mpp, planta.altura, pisoAPiso);

  // ---- Las caras ---------------------------------------------------------
  // Lo que va sobre el ladrillo —revoques, aislaciones, revestimientos— se
  // hace cara por cara: el revoque de adentro un mes, el de afuera otro. Por
  // eso cada lado de un muro, con lo que lleva, es su propia cosa
  // (`cara:<muro>:<lado>`), y cada capa dibujada se parte en sus caras
  // (`capa:<capa>:<muro>:<lado>`). El lado es 1 o -1; una punta, "a" o "b".
  const medidas = medirCaras(dibujo, mpp, planta.altura, pisoAPiso, tipos);
  const nombreDeAmbiente = new Map(dibujo.ambientes.map((a) => [a.id, a.nombre]));
  const claveDeCara = (c: Pick<Cara, "lado" | "punta">) => String(c.punta ?? c.lado);
  /** A qué da una cara: sus ambientes, o afuera. */
  const nombreDeCara = (muroId: string, clave: string) => {
    if (clave === "a" || clave === "b") return "Punta";
    const nombres = new Set<string>();
    for (const c of medidas?.caras ?? []) {
      if (c.muroId !== muroId || claveDeCara(c) !== clave) continue;
      nombres.add(c.ambienteId ? nombreDeAmbiente.get(c.ambienteId) || "Ambiente" : "Afuera");
    }
    return Array.from(nombres).join(" · ") || "Afuera";
  };
  const fichaDeCara = (objeto: string, muroTarea: string | null, muroId: string, clave: string, mas: [string, string][] = []) => {
    objetos[objeto] ??= {
      titulo: "Cara",
      nombre: nombreDeCara(muroId, clave),
      renglones: [["Muro", tarea(muroTarea)], ...mas],
      campos: [],
    };
  };

  /**
   * Una piel sobre una cara —una capa dibujada, o las capas de una cara que
   * no tienen franja en el muro—: su huella entre `s0` y `s1` a lo largo, sin
   * los vanos de su muro que la cruzan a su altura.
   */
  const levantarPiel = (
    cara: Cara,
    puntos: Punto[],
    s0: number,
    s1: number,
    abajo: number,
    arriba: number,
    objeto: string,
    grupo: string,
    clase: ClaseDeSolido = "capa",
    tareas?: string[]
  ) => {
    const muro = dibujo.muros.find((m) => m.id === cara.muroId);
    if (!muro) return;
    const largo = cara.largo > 0 ? cara.largo : 1;
    const d = { x: (cara.b.x - cara.a.x) / largo, y: (cara.b.y - cara.a.y) / largo };
    const lado = cara.punta === null ? cara.lado : 1;
    const o = { x: -d.y * lado, y: d.x * lado };
    const en = (s: number, n: number): Punto => ({
      x: cara.a.x + d.x * (s - cara.desde) + o.x * n,
      y: cara.a.y + d.y * (s - cara.desde) + o.y * n,
    });
    // Los vanos de su muro, a lo largo de la pieza. Un canto no tiene.
    const cuerpo = cuerpoDeMuro(muro, dibujo.muros, mpp, 0);
    const arranque = arranqueDe(cuerpo);
    const vanos =
      cara.punta === null
        ? vanosDeMuro(dibujo.aberturas, muro.id, distancia(cuerpo.ejeA, cuerpo.ejeB), arranque, mpp).map(
            (v): Pano => ({ ...v, desde: v.desde - arranque - s0, hasta: v.hasta - arranque - s0 })
          )
        : [];
    const largoDePieza = s1 - s0;
    for (const pano of panosDeMuro(largoDePieza, arriba, vanos)) {
      const de = Math.max(pano.abajo, abajo);
      const a = Math.min(pano.arriba, arriba);
      if (!(a - de > MINIMO)) continue;
      // El paño, a lo largo; en las puntas de la pieza, sin límite, para no
      // cortarle el inglete de la esquina.
      const p0 = pano.desde <= 1e-9 ? -1e4 : s0 + pano.desde;
      const p1 = pano.hasta >= largoDePieza - 1e-9 ? 1e4 : s0 + pano.hasta;
      const huella = recortar(puntos, [en(p0, -1e4), en(p1, -1e4), en(p1, 1e4), en(p0, 1e4)]);
      if (huella.length < 3) continue;
      sumar(clase, objeto, grupo, huella, de, a, tareas);
    }
    return en;
  };

  // ---- Los muros, con sus vanos y sin el hormigón ------------------------
  for (const muro of dibujo.muros) {
    const cuerpo = cuerpoDeMuro(muro, dibujo.muros, mpp, 0);
    const largo = distancia(cuerpo.a, cuerpo.b);
    if (!(largo > 0)) continue;

    const dx = (cuerpo.b.x - cuerpo.a.x) / largo;
    const dy = (cuerpo.b.y - cuerpo.a.y) / largo;
    const medio = cuerpo.grosor / 2;
    const alto = muro.altura ?? techo;
    /** El rectángulo de un tramo del muro, entre dos distancias de su punta. */
    const tramo = (s0: number, s1: number, grosor = medio): Punto[] => [
      { x: cuerpo.a.x + dx * s0 - dy * grosor, y: cuerpo.a.y + dy * s0 + dx * grosor },
      { x: cuerpo.a.x + dx * s1 - dy * grosor, y: cuerpo.a.y + dy * s1 + dx * grosor },
      { x: cuerpo.a.x + dx * s1 + dy * grosor, y: cuerpo.a.y + dy * s1 - dx * grosor },
      { x: cuerpo.a.x + dx * s0 + dy * grosor, y: cuerpo.a.y + dy * s0 - dx * grosor },
    ];

    /** Un tramo entre dos distancias de la punta y dos de la normal. */
    const tramoEntre = (s0: number, s1: number, n0: number, n1: number): Punto[] => [
      { x: cuerpo.a.x + dx * s0 - dy * n1, y: cuerpo.a.y + dy * s0 + dx * n1 },
      { x: cuerpo.a.x + dx * s1 - dy * n1, y: cuerpo.a.y + dy * s1 + dx * n1 },
      { x: cuerpo.a.x + dx * s1 - dy * n0, y: cuerpo.a.y + dy * s1 + dx * n0 },
      { x: cuerpo.a.x + dx * s0 - dy * n0, y: cuerpo.a.y + dy * s0 + dx * n0 },
    ];
    // Dónde va el núcleo —el ladrillo— dentro del cuerpo, sobre la normal: en
    // un muro con capas no está al medio.
    const corrido =
      (cuerpo.nucleo.ejeA.x - cuerpo.ejeA.x) * -dy + (cuerpo.nucleo.ejeA.y - cuerpo.ejeA.y) * dx;

    // Las aberturas van sobre el eje sin estirar; el cuerpo arranca antes.
    const arranque = arranqueDe(cuerpo);
    const largoDelEje = distancia(cuerpo.ejeA, cuerpo.ejeB);
    const vanos = vanosDeMuro(dibujo.aberturas, muro.id, largoDelEje, arranque, mpp);
    // Y el hormigón le saca lugar al ladrillo: donde hay una columna o una
    // viga no hay ladrillo. Se lo busca en el núcleo, no en el revoque.
    const eje = {
      a: { x: cuerpo.a.x - dy * corrido, y: cuerpo.a.y + dx * corrido },
      b: { x: cuerpo.b.x - dy * corrido, y: cuerpo.b.y + dx * corrido },
    };
    const sombras = hormigon
      .map((prisma) => sombraEnMuro(eje, cuerpo.nucleo.grosor, prisma))
      .filter((s): s is Pano => s !== null);

    const objeto = `muro:${muro.id}`;
    // Los muros de lo mismo son una sola pieza: sin junta entre sus tramos ni
    // en las esquinas. Entre dos materiales distintos, la línea queda.
    const grupo = `muro|${muro.tarea ?? ""}`;
    const mamposteria = mamposteriaDeMuro(muro, dibujo.aberturas, hormigon, mpp, alto, dibujo.muros);
    objetos[objeto] = {
      titulo: "Muro",
      nombre: "",
      renglones: [
        ["Tipo", tarea(muro.tarea)],
        ["Espesor", cm(muro.espesor)],
        ["Largo", formatMetros(distancia(muro.a, muro.b) * mpp)],
        ["Altura", formatMetros(alto)],
        ["Mampostería, sin vanos ni hormigón", formatM2(mamposteria.superficie)],
        ...((mamposteria.hormigon > 0.005
          ? [["Descontado por hormigón", formatM2(mamposteria.hormigon)]]
          : []) as [string, string][]),
        ...((vanos.length > 0
          ? [["Aberturas", vanos.map((v) => v.abertura.nombre || "sin nombre").join(", ")]]
          : []) as [string, string][]),
      ],
      campos: [
        {
          clave: "altura",
          nombre: "Altura (m)",
          valor: muro.altura,
          vacio: `${dosDecimales(techo)} — la de la planta`,
        },
        { clave: "espesor", nombre: "Espesor (m)", valor: Math.round(muro.espesor * 10000) / 10000 },
      ],
    };

    // Cada franja del muro —capa exterior, núcleo, capa interior— con su
    // planta ya cortada en las uniones, como en la planta (`franjasEnPlanta`):
    // en una esquina cada capa forma su L con la del otro muro. Se la levanta
    // en paños: el ladrillo sin los vanos ni el hormigón; las capas, una piel
    // que sólo se corta en los vanos y pasa por delante del hormigón —el
    // revoque tapa la columna igual que al ladrillo—. Todas del mismo grupo
    // que el muro: se leen como una sola pieza.
    for (const franja of franjasEnPlanta(muro, dibujo.muros, mpp)) {
      // A lo largo del muro, desde la punta del cuerpo: una franja cortada en
      // una esquina puede empezar antes o terminar después.
      const aLoLargo = franja.puntos.map(
        (p) => (p.x - cuerpo.a.x) * dx + (p.y - cuerpo.a.y) * dy
      );
      const inicio = Math.min(...aLoLargo);
      const fin = Math.max(...aLoLargo);
      if (!(fin - inicio > 1e-6)) continue;
      const corrida = (h: Pano): Pano => ({ ...h, desde: h.desde - inicio, hasta: h.hasta - inicio });
      const huecos =
        franja.clase === "nucleo" ? [...vanos, ...sombras].map(corrida) : vanos.map(corrida);
      for (const pano of panosDeMuro(fin - inicio, alto, huecos)) {
        // El paño es un tramo a lo largo: se recorta la franja a ese tramo, así
        // conserva el bisel de su punta.
        const tramoDelPano = tramoEntre(inicio + pano.desde, inicio + pano.hasta, -1e4, 1e4);
        const huella = recortar(franja.puntos, tramoDelPano);
        if (huella.length < 3) continue;
        // El ladrillo es muro; las capas del tipo, capa: se prenden y apagan
        // aparte, y sus aristas van con las de las capas.
        if (franja.clase === "nucleo") {
          sumar("muro", objeto, grupo, huella, pano.abajo, pano.arriba);
        } else {
          // Cada lado es su cara: el exterior va hacia −normal.
          const clave = franja.clase === "exterior" ? "-1" : "1";
          const deCara = `cara:${muro.id}:${clave}`;
          fichaDeCara(deCara, muro.tarea, muro.id, clave);
          sumar("capa", deCara, `capa|tipo|${franja.clase}`, huella, pano.abajo, pano.arriba);
        }
      }
    }

    // Lo que llena cada vano: el vidrio de una ventana, la hoja de una puerta.
    for (const vano of vanos) {
      const ab = vano.abertura;
      const desde = Math.max(0, vano.desde);
      const hasta = Math.min(largo, vano.hasta);
      const abajo = Math.min(vano.abajo, alto);
      const arriba = Math.min(vano.arriba, alto);
      const abertura = `abertura:${ab.id}`;
      const esVentana = ab.tipo === "ventana";
      sumar(
        esVentana ? "vidrio" : "puerta",
        abertura,
        abertura,
        tramo(desde, hasta, (esVentana ? FINO : HOJA) / mpp / 2),
        abajo,
        arriba
      );
      objetos[abertura] = {
        titulo: esVentana ? "Ventana" : "Puerta",
        nombre: ab.nombre,
        renglones: [
          ["Medidas", `${dosDecimales(ab.ancho)} × ${dosDecimales(ab.alto)} m`],
          ...((esVentana
            ? [
                ["Antepecho", ab.antepecho === null ? "Sin cargar" : formatMetros(ab.antepecho)],
                [
                  "Apertura",
                  ab.apertura === null
                    ? "Sin cargar"
                    : `${nombreDeApertura(ab.apertura)}${ab.hojas ? `, ${ab.hojas} ${ab.hojas === 1 ? "hoja" : "hojas"}` : ""}`,
                ],
              ]
            : [["Mano", ab.mano === "izquierda" ? "Izquierda" : "Derecha"]]) as [string, string][]),
          ["En un muro de", cm(muro.espesor)],
        ],
        // El ancho y el alto son del tipo: cambian en todas las del mismo
        // nombre, como en el editor.
        campos: [
          { clave: "ancho", nombre: "Ancho (m)", valor: ab.ancho },
          { clave: "alto", nombre: "Alto (m)", valor: ab.alto },
          ...(esVentana
            ? [
                {
                  clave: "antepecho",
                  nombre: "Antepecho (m)",
                  valor: ab.antepecho,
                  vacio: "sin cargar",
                  desdeCero: true,
                },
              ]
            : []),
        ],
      };
    }
  }

  // ---- Las capas dibujadas sobre las caras --------------------------------
  // Cada pieza, como una piel con su espesor entre sus alturas, sin los vanos
  // de su muro. Una pintura no tiene espesor: va como una piel finita sobre lo
  // que pinta, de su color, para ver qué está pintado. Cada una es de su
  // cara: el revoque del baño y el del pasillo se marcan por separado.
  const caras = carasVisibles(dibujo.muros, dibujo.ambientes, mpp);
  for (const pieza of piezasDeCapas(dibujo, caras, mpp, techo)) {
    const { cara } = pieza;
    const clave = claveDeCara(cara);
    const objeto = `capa:${pieza.capa.id}:${cara.muroId}:${clave}`;
    if (!(pieza.capa.espesor > 0)) {
      objetos[objeto] ??= {
        titulo: "Pintura",
        nombre: tarea(pieza.capa.tarea),
        renglones: [
          ["Cara", nombreDeCara(cara.muroId, clave)],
          [
            "Altura",
            `${formatMetros(pieza.capa.desde)} a ${typeof pieza.capa.hasta === "number" ? formatMetros(pieza.capa.hasta) : pieza.capa.hasta}`,
          ],
        ],
        campos: [],
      };
      const largo = cara.largo > 0 ? cara.largo : 1;
      const d = { x: (cara.b.x - cara.a.x) / largo, y: (cara.b.y - cara.a.y) / largo };
      const lado = cara.punta === null ? cara.lado : 1;
      const o = { x: -d.y * lado, y: d.x * lado };
      // Sobre la cara de lo que tiene debajo —el revoque, o el ladrillo—, de
      // punta a punta de la pieza **como quedó a inglete**: en la esquina de
      // un muro con revoque, la pintura de la punta y la del costado llegan
      // hasta el canto de afuera del revoque y se juntan ahí. Armada sobre
      // los puntos de la cara, se quedaba corta lo que mide el revoque y el
      // canto gris asomaba entre las dos (pedido del usuario, 13/12/2026).
      const piel = PIEL_DE_PINTURA / mpp;
      const [p0, p1] = pieza.puntos;
      const afuera = (p: Punto): Punto => ({ x: p.x + o.x * piel, y: p.y + o.y * piel });
      const puntos = [p0, p1, afuera(p1), afuera(p0)];
      // Con su tarea: el 3D la pinta del color de esa pintura.
      levantarPiel(
        cara,
        puntos,
        pieza.s0,
        pieza.s1,
        pieza.abajo,
        pieza.arriba,
        objeto,
        `pintura|${pieza.capa.tarea ?? ""}`,
        "pintura",
        pieza.capa.tarea ? [pieza.capa.tarea] : undefined
      );
      continue;
    }
    objetos[objeto] ??= {
      titulo: "Capa",
      nombre: tarea(pieza.capa.tarea),
      renglones: [
        ["Cara", nombreDeCara(cara.muroId, clave)],
        ["Espesor", cm(pieza.capa.espesor)],
        [
          "Altura",
          `${formatMetros(pieza.capa.desde)} a ${typeof pieza.capa.hasta === "number" ? formatMetros(pieza.capa.hasta) : pieza.capa.hasta}`,
        ],
      ],
      campos: [],
    };
    levantarPiel(cara, pieza.puntos, pieza.s0, pieza.s1, pieza.abajo, pieza.arriba, objeto, `capa|${pieza.capa.tarea ?? ""}`);
  }

  // Las caras con capas que no son franja del muro —las que toma de su
  // ambiente, o las de una punta—: una piel fina, para verlas y tocarlas.
  for (const cara of medidas?.caras ?? []) {
    const deAntes = cara.capas.filter((c) => !c.dibujada);
    if (deAntes.length === 0) continue;
    const muro = dibujo.muros.find((m) => m.id === cara.muroId);
    if (!muro) continue;
    const conFranja =
      cara.punta === null && (cara.lado === -1 ? muro.revestimiento.exterior : muro.revestimiento.interior) > 0;
    if (conFranja) continue;
    const clave = claveDeCara(cara);
    const objeto = `cara:${muro.id}:${clave}`;
    fichaDeCara(objeto, muro.tarea, muro.id, clave, [["Capas", capas(deAntes)]]);
    const grosor = Math.max(deAntes.reduce((s, c) => s + (c.espesor ?? 0), 0), FINO / 2) / mpp;
    const largo = cara.largo > 0 ? cara.largo : 1;
    const d = { x: (cara.b.x - cara.a.x) / largo, y: (cara.b.y - cara.a.y) / largo };
    const lado = cara.punta === null ? cara.lado : 1;
    const o = { x: -d.y * lado, y: d.x * lado };
    const en = (s: number, n: number): Punto => ({
      x: cara.a.x + d.x * (s - cara.desde) + o.x * n,
      y: cara.a.y + d.y * (s - cara.desde) + o.y * n,
    });
    const puntos = [en(cara.desde, 0), en(cara.hasta, 0), en(cara.hasta, grosor), en(cara.desde, grosor)];
    levantarPiel(cara, puntos, cara.desde, cara.hasta, 0, cara.alto, objeto, `capa|cara|${clave}`);
  }

  // ---- Los cajones de cielorraso -----------------------------------------
  // Del fondo al cielorraso del ambiente —o a la losa—: un volumen bajo el
  // techo, como se lo ve.
  for (const cajon of dibujo.cajones) {
    const centro = centroDeArea(cajon.puntos);
    const ambiente = dibujo.ambientes.find((a) => dentro(centro, a.puntos));
    const tope =
      ambiente && ambiente.alturaCielorraso !== null && ambiente.alturaCielorraso > cajon.fondo
        ? ambiente.alturaCielorraso
        : techo;
    const objeto = `cajon:${cajon.id}`;
    // Con sus tareas: pintado, el 3D lo muestra del color de su pintura.
    sumar("cajon", objeto, objeto, cajon.puntos, cajon.fondo, tope, tareasDe(cajon.capas));
    // Sus caras pintadas: una piel finita en cada una, del color de su pintura.
    // Los lados miran hacia afuera del contorno, recorrido en el sentido que
    // tenga.
    let doble = 0;
    for (let i = 0; i < cajon.puntos.length; i++) {
      const p = cajon.puntos[i];
      const q = cajon.puntos[(i + 1) % cajon.puntos.length];
      doble += p.x * q.y - q.x * p.y;
    }
    const sentido = doble >= 0 ? -1 : 1;
    const piel = PIEL_DE_PINTURA / mpp;
    for (const pintura of cajon.pinturas) {
      for (const cara of pintura.caras) {
        if (cara === "fondo") {
          sumar("pinturaDeCajon", objeto, `pintura|${pintura.tarea}`, cajon.puntos, cajon.fondo - PIEL_DE_PINTURA, cajon.fondo, [pintura.tarea]);
          continue;
        }
        const p = cajon.puntos[cara];
        const q = cajon.puntos[(cara + 1) % cajon.puntos.length];
        const largo = distancia(p, q);
        if (!p || !q || !(largo > 0)) continue;
        const n = { x: (-(q.y - p.y) / largo) * sentido * piel, y: ((q.x - p.x) / largo) * sentido * piel };
        sumar(
          "pinturaDeCajon",
          objeto,
          `pintura|${pintura.tarea}`,
          [p, q, { x: q.x + n.x, y: q.y + n.y }, { x: p.x + n.x, y: p.y + n.y }],
          cajon.fondo,
          tope,
          [pintura.tarea]
        );
      }
    }
    objetos[objeto] = {
      titulo: "Cajón",
      nombre: ambiente?.nombre ?? "",
      renglones: [
        ["Fondo a", formatMetros(cajon.fondo)],
        ["Frente", formatMetros(Math.max(0, tope - cajon.fondo))],
        ["Capas", capas(cajon.capas), partesDe(cajon.capas)],
      ],
      campos: [],
    };
  }

  // ---- La herrería --------------------------------------------------------
  // Esquemática, como en la planta: los postes, el pasamanos y el zócalo de
  // cada baranda, y las hojas de las puertas y los portones, cerradas. Una
  // ficha por tipo: tocar cualquier B1 muestra la B1.
  {
    const { herreria } = dibujo;
    const tiposH = new Map(herreria.tipos.map((t) => [t.id, t]));
    /** Una barra recta de `grueso` metros entre dos puntos del plano. */
    const barra = (p: Punto, q: Punto, grueso: number): Punto[] => {
      const largo = distancia(p, q);
      if (!(largo > 0)) return [];
      const m = grueso / 2 / mpp;
      const n = { x: (-(q.y - p.y) / largo) * m, y: ((q.x - p.x) / largo) * m };
      return [
        { x: p.x + n.x, y: p.y + n.y },
        { x: q.x + n.x, y: q.y + n.y },
        { x: q.x - n.x, y: q.y - n.y },
        { x: p.x - n.x, y: p.y - n.y },
      ];
    };
    const POSTE = 0.05;
    for (const tramo of herreria.tramos) {
      const tipo = tiposH.get(tramo.tipo);
      if (!tipo) continue;
      const objeto = `herreria:${tipo.id}`;
      const tareasH = tipo.tarea ? [tipo.tarea] : undefined;
      const largo = distancia(tramo.a, tramo.b);
      const huecos = herreria.modulos
        .filter((m) => m.tramoId === tramo.id)
        .map((m) => intervaloDeModulo(m, tiposH.get(m.tipo)?.ancho ?? 0, largo, mpp))
        .sort((x, y) => x[0] - y[0]);
      let desde = 0;
      const piezas: [number, number][] = [];
      for (const [d, h] of huecos) {
        if (d > desde) piezas.push([desde, d]);
        desde = Math.max(desde, h);
      }
      if (desde < 1) piezas.push([desde, 1]);
      for (const [d, h] of piezas) {
        const p = enTramo(tramo, d);
        const q = enTramo(tramo, h);
        sumar("herreria", objeto, objeto, barra(p, q, POSTE), tipo.alto - POSTE, tipo.alto, tareasH);
        sumar("herreria", objeto, objeto, barra(p, q, POSTE / 2), 0.08, 0.12, tareasH);
      }
      const cuantos = Math.max(1, Math.round((largo * mpp) / 1.2));
      for (let i = 0; i <= cuantos; i++) {
        const t = i / cuantos;
        if (huecos.some(([d, h]) => t > d + 1e-6 && t < h - 1e-6)) continue;
        const c = enTramo(tramo, t);
        const r = POSTE / 2 / mpp;
        const cuadrado = [
          { x: c.x - r, y: c.y - r },
          { x: c.x + r, y: c.y - r },
          { x: c.x + r, y: c.y + r },
          { x: c.x - r, y: c.y + r },
        ];
        sumar("herreria", objeto, objeto, cuadrado, 0, tipo.alto, tareasH);
      }
    }
    for (const modulo of herreria.modulos) {
      const tramo = herreria.tramos.find((t) => t.id === modulo.tramoId);
      const tipo = tiposH.get(modulo.tipo);
      if (!tramo || !tipo || !tipo.ancho) continue;
      const objeto = `herreria:${tipo.id}`;
      const [d, h] = intervaloDeModulo(modulo, tipo.ancho, distancia(tramo.a, tramo.b), mpp);
      // El portón, en dos hojas con una luz en el medio; la puerta, en una.
      const hojas: [number, number][] =
        tipo.clase === "porton"
          ? [
              [d, modulo.t - 0.002],
              [modulo.t + 0.002, h],
            ]
          : [[d, h]];
      for (const [a, b] of hojas) {
        sumar("herreria", objeto, objeto, barra(enTramo(tramo, a), enTramo(tramo, b), HOJA), 0, tipo.alto, tipo.tarea ? [tipo.tarea] : undefined);
      }
    }
    for (const medida of medirHerreria(herreria, mpp)) {
      const { tipo } = medida;
      objetos[`herreria:${tipo.id}`] = {
        titulo: CLASES_DE_HERRERIA.find((c) => c.valor === tipo.clase)?.nombre ?? "Herrería",
        nombre: tipo.nombre,
        renglones: [
          ["Alto", formatMetros(tipo.alto)],
          ...((tipo.ancho ? [["Ancho", formatMetros(tipo.ancho)]] : []) as Renglon[]),
          [tipo.clase === "baranda" ? "Largo" : "Cantidad", tipo.clase === "baranda" ? formatMetros(medida.metros) : `${medida.cuantas} u`],
          ["Tarea", tarea(tipo.tarea), [{ texto: tarea(tipo.tarea), tarea: tipo.tarea }]],
        ],
        campos: [],
      };
    }
  }

  // ---- Las banquinas -----------------------------------------------------
  // Del piso terminado —el 0,00— a lo que sube: el cajón al revés.
  for (const banquina of dibujo.banquinas) {
    const objeto = `banquina:${banquina.id}`;
    const ambiente = dibujo.ambientes.find((a) => dentro(centroDeArea(banquina.puntos), a.puntos));
    const medida = medidas?.banquinas.find((b) => b.id === banquina.id);
    sumar("banquina", objeto, objeto, banquina.puntos, 0, banquina.alto, tareasDe(banquina.capas));
    // Los lados revestidos: una piel de 1 cm hacia afuera del contorno, como
    // la pintura de un cajón, con la tarea del revestimiento para el avance.
    const revestimiento = banquina.revestimiento;
    if (revestimiento && revestimiento.lados.length > 0) {
      let doble = 0;
      for (let i = 0; i < banquina.puntos.length; i++) {
        const p = banquina.puntos[i];
        const q = banquina.puntos[(i + 1) % banquina.puntos.length];
        doble += p.x * q.y - q.x * p.y;
      }
      const sentido = doble >= 0 ? -1 : 1;
      const piel = FINO / 2 / mpp;
      for (const lado of revestimiento.lados) {
        const p = banquina.puntos[lado];
        const q = banquina.puntos[(lado + 1) % banquina.puntos.length];
        if (!p || !q) continue;
        const largo = distancia(p, q);
        if (!(largo > 0)) continue;
        const n = { x: (-(q.y - p.y) / largo) * sentido * piel, y: ((q.x - p.x) / largo) * sentido * piel };
        sumar(
          "revestimientoDeBanquina",
          objeto,
          `revestimiento|${revestimiento.tarea}`,
          [p, q, { x: q.x + n.x, y: q.y + n.y }, { x: p.x + n.x, y: p.y + n.y }],
          0,
          banquina.alto,
          revestimiento.tarea ? [revestimiento.tarea] : undefined
        );
      }
    }
    objetos[objeto] = {
      titulo: "Banquina",
      nombre: ambiente?.nombre ?? "",
      renglones: [
        ["Alto", formatMetros(banquina.alto)],
        ["Frentes", formatMetros(medida?.frentes ?? 0)],
        ["Capas", capas(banquina.capas), partesDe(banquina.capas)],
        ...((revestimiento
          ? [
              [
                "Revestimiento",
                `${tarea(revestimiento.tarea || null)} · ${formatM2(medida?.revestido ?? 0)}`,
                [{ texto: tarea(revestimiento.tarea || null), tarea: revestimiento.tarea || null }],
              ],
            ]
          : []) as Renglon[]),
      ],
      campos: [],
    };
  }

  // ---- Los ambientes: su piso y su cielorraso ----------------------------
  for (const ambiente of dibujo.ambientes) {
    const objeto = `ambiente:${ambiente.id}`;
    // El piso termina en el 0,00 y baja lo que suman sus capas: es el
    // paquete que va sobre la losa. **Cada capa es su losa**, apiladas de la
    // losa hacia arriba en el orden en que se cargaron —contrapiso, carpeta,
    // porcelanato—, cada una con su espesor y su tarea: mirando la carpeta se
    // ve la carpeta, no el paquete entero. Una capa sin espesor se ve finita
    // donde le toca. Sin capas, una placa fina para verlo y tocarlo.
    const paquete = ambiente.piso.reduce((t, capa) => t + (capa.espesor ?? 0), 0);
    if (ambiente.piso.length === 0) {
      sumar("piso", objeto, `piso|${ambiente.id}`, ambiente.puntos, -FINO, 0, []);
    } else {
      let abajo = -paquete;
      ambiente.piso.forEach((capa, i) => {
        const grueso = capa.espesor ?? 0;
        const arriba = abajo + grueso;
        sumar(
          "piso",
          objeto,
          `piso|${ambiente.id}|${i}`,
          ambiente.puntos,
          grueso > 0 ? abajo : Math.min(arriba, 0) - FINO / 2,
          grueso > 0 ? arriba : Math.min(arriba, 0),
          tareasDe([capa])
        );
        abajo = arriba;
      });
    }

    const espesor = ambiente.cielorraso.reduce((t, capa) => t + (capa.espesor ?? 0), 0);
    // Hasta donde llega: su borde, si se le dibujó uno.
    const bordeDelCielorraso = contornoDeCielorraso(ambiente);
    if (ambiente.alturaCielorraso !== null) {
      sumar(
        "cielorraso",
        objeto,
        `cielorraso|${ambiente.id}`,
        bordeDelCielorraso,
        ambiente.alturaCielorraso,
        ambiente.alturaCielorraso + (espesor > 0 ? espesor : FINO),
        tareasDe(ambiente.cielorraso)
      );
    } else if (ambiente.cielorraso.length > 0 && techo > 0) {
      // Aplicado contra la losa: una placa fina debajo de ella, para verlo y
      // tocarlo aparte del piso.
      sumar(
        "cielorraso",
        objeto,
        `cielorraso|${ambiente.id}`,
        bordeDelCielorraso,
        techo - (espesor > 0 ? espesor : FINO),
        techo,
        tareasDe(ambiente.cielorraso)
      );
    }

    // La buña: un perfil de 2 cm en el borde del cielorraso, hacia adentro,
    // pegado a su altura, por los lados que la llevan. Es su propia cosa: se
    // la ve, se la toca y se le marca el avance.
    if (ambiente.buna?.tarea) {
      const anillo = anilloDeBuna(ambiente);
      const deBuna = `buna:${ambiente.id}`;
      let doble = 0;
      for (let i = 0; i < anillo.length; i++) {
        const p = anillo[i];
        const q = anillo[(i + 1) % anillo.length];
        doble += p.x * q.y - q.x * p.y;
      }
      // Hacia adentro del anillo, recorrido en el sentido que tenga.
      const sentido = doble >= 0 ? 1 : -1;
      const ancho = PERFIL_DE_BUNA / mpp;
      const alto = ambiente.alturaCielorraso ?? techo;
      for (const lado of ladosDeBuna(anillo)) {
        if (!lado.lleva) continue;
        const largo = distancia(lado.a, lado.b);
        if (!(largo > 0)) continue;
        const n = {
          x: (-(lado.b.y - lado.a.y) / largo) * sentido * ancho,
          y: ((lado.b.x - lado.a.x) / largo) * sentido * ancho,
        };
        sumar(
          "buna",
          deBuna,
          `buna|${ambiente.buna.tarea}`,
          [lado.a, lado.b, { x: lado.b.x + n.x, y: lado.b.y + n.y }, { x: lado.a.x + n.x, y: lado.a.y + n.y }],
          alto - PERFIL_DE_BUNA,
          alto,
          [ambiente.buna.tarea]
        );
      }
      objetos[deBuna] = {
        titulo: "Buña",
        nombre: ambiente.nombre,
        renglones: [
          ["Tarea", tarea(ambiente.buna.tarea)],
          ["Largo", formatMetros(largoDeBuna(anillo, mpp))],
          ["A", formatMetros(alto)],
        ],
        campos: [],
      };
    }

    objetos[objeto] = {
      titulo: "Ambiente",
      nombre: ambiente.nombre,
      renglones: [
        ["Superficie", formatM2(areaDe(ambiente.puntos) * mpp * mpp)],
        ["Piso", capas(ambiente.piso), partesDe(ambiente.piso)],
        // Sin partes: es cuánto mide el paquete, no de qué está hecho. Como la
        // superficie, es del ambiente y no de un rubro.
        ...((paquete > 0 ? [["Paquete de piso", cm(paquete)]] : []) as Renglon[]),
        [
          "Cielorraso",
          ambiente.alturaCielorraso === null
            ? `Aplicado · ${capas(ambiente.cielorraso)}`
            : `Suspendido a ${formatMetros(ambiente.alturaCielorraso)} · ${capas(ambiente.cielorraso)}`,
          partesDe(ambiente.cielorraso),
        ],
        ["Paredes", capas(ambiente.capas), partesDe(ambiente.capas)],
      ],
      campos: [
        {
          clave: "alturaCielorraso",
          nombre: "Altura del cielorraso (m)",
          valor: ambiente.alturaCielorraso,
          vacio: "aplicado, contra la losa",
          // Es del cielorraso: mirando otro rubro no viene al caso.
          tareas: tareasDe(ambiente.cielorraso),
        },
      ],
    };
  }

  // ---- La estructura -----------------------------------------------------
  // Las alturas son las mismas con que se computa el hormigón.
  const medida = medirEstructura(dibujo.estructura, mpp, planta.altura, pisoAPiso);
  if (medida) {
    const niveles = (desde: number, hasta: number): [string, string] => [
      "Nivel",
      `${formatNivel(desde)} a ${formatNivel(hasta)}`,
    ];

    // Quién le gana el lugar a quién, como en el hormigón: la columna (y el
    // tabique, que va con ellas) a la losa y a la viga; la losa a la viga.
    // Las metálicas no se quedan con nada.
    const columnasSolas: Tramo[] = dibujo.estructura.columnas.flatMap((c) => {
      const mc = medida.columnas.find((x) => x.id === c.id);
      return mc && c.material === "hormigon" ? [{ huella: huellaDeColumna(c, mpp), desde: mc.desde, hasta: mc.hasta }] : [];
    });
    const columnasYTabiques: Tramo[] = [
      ...columnasSolas,
      ...dibujo.estructura.vigas.flatMap((v) => {
        const mv = medida.vigas.find((x) => x.id === v.id);
        return mv && v.tabique && v.material === "hormigon"
          ? [{ huella: huellaDeVigaUnida(v, dibujo.estructura.vigas, mpp), desde: mv.desde, hasta: mv.hasta }]
          : [];
      }),
    ];
    const losasEnteras: Tramo[] = dibujo.estructura.losas.flatMap((l) => {
      const ml = medida.losas.find((x) => x.id === l.id);
      return ml ? [{ huella: l.puntos, desde: ml.desde, hasta: ml.hasta }] : [];
    });
    /**
     * Las vigas de hormigón dibujadas antes que esta, las comunes o los
     * tabiques: entre dos de la misma clase, el nudo es de la primera.
     */
    const antes = (id: string, tabiques: boolean): Tramo[] => {
      const hasta = dibujo.estructura.vigas.findIndex((v) => v.id === id);
      return dibujo.estructura.vigas.slice(0, Math.max(0, hasta)).flatMap((v) => {
        const mv = medida.vigas.find((x) => x.id === v.id);
        return mv && v.tabique === tabiques && v.material === "hormigon"
          ? [{ huella: huellaDeVigaUnida(v, dibujo.estructura.vigas, mpp), desde: mv.desde, hasta: mv.hasta }]
          : [];
      });
    };

    for (const losa of dibujo.estructura.losas) {
      const m = medida.losas.find((l) => l.id === losa.id);
      if (!m) continue;
      const objeto = `losa:${losa.id}`;
      for (const t of sinLoQueLeGanan(losa.puntos, m.desde, m.hasta, columnasYTabiques)) {
        sumar("losa", objeto, "losa", t.huella, t.desde, t.hasta);
      }
      objetos[objeto] = {
        titulo: "Losa",
        nombre: losa.nombre,
        renglones: [
          ["Material", "Hormigón armado"],
          ["Espesor", cm(losa.espesor)],
          ["Superficie", formatM2(m.superficie)],
          niveles(m.desde, m.hasta),
          ["Hormigón", formatM3(m.neto)],
        ],
        campos: [
          { clave: "espesor", nombre: "Espesor (m)", valor: losa.espesor },
          // Como nivel, con su signo, desde donde se lo toma y a la cara que
          // diga la losa: del piso que sostiene (-0,05 es cinco centímetros
          // más abajo; guardado va en positivo) o del NPT de la planta.
          losa.nivelDesde === "planta"
            ? {
                clave: "nivel",
                nombre: `Nivel de su ${losa.nivelDe === "fondo" ? "fondo" : "cara de arriba"}, desde el NPT de la planta (m)`,
                valor: losa.nivel,
                vacio:
                  dibujo.estructura.bajoNpt !== null
                    ? `${formatNivel(-dibujo.estructura.bajoNpt)} — el de la planta`
                    : "sin definir",
                conSigno: true,
              }
            : {
                clave: "bajoNpt",
                nombre: `Nivel de su ${losa.nivelDe === "fondo" ? "fondo" : "cara de arriba"}, desde el piso terminado que sostiene (m)`,
                valor: losa.bajoNpt === null ? null : losa.bajoNpt === 0 ? 0 : -losa.bajoNpt,
                vacio:
                  dibujo.estructura.bajoNpt !== null
                    ? `${formatNivel(-dibujo.estructura.bajoNpt)} — el de la planta`
                    : "sin definir",
                conSigno: true,
              },
        ],
      };
    }

    for (const viga of dibujo.estructura.vigas) {
      const m = medida.vigas.find((v) => v.id === viga.id);
      if (!m) continue;
      const metalica = viga.material === "metalica";
      const objeto = `viga:${viga.id}`;
      const clase = metalica ? "metal" : viga.tabique ? "columna" : "viga";
      const grupo = metalica ? objeto : viga.tabique ? "columna" : "viga";
      const huella = huellaDeVigaUnida(viga, dibujo.estructura.vigas, mpp);
      // Lo que le ganan, en el orden de `medirEstructura`. Una viga de
      // hormigón: las columnas, los tabiques, las losas —la que la tapa al
      // ras, la de un balcón más baja que la viga atraviesa— y el nudo con
      // otra viga dibujada antes. Un tabique: las columnas y los tabiques de
      // antes. La metálica va entera.
      const tramos = metalica
        ? [{ huella, desde: m.desde, hasta: m.hasta }]
        : sinLoQueLeGanan(
            huella,
            m.desde,
            m.hasta,
            viga.tabique
              ? [...columnasSolas, ...antes(viga.id, true)]
              : [...columnasYTabiques, ...losasEnteras, ...antes(viga.id, false)],
            MINIMO
          );
      for (const t of tramos) sumar(clase, objeto, grupo, t.huella, t.desde, t.hasta);
      if (viga.tabique) {
        // Un tabique se ve y se lee como una columna larga.
        objetos[objeto] = {
          titulo: "Tabique",
          nombre: viga.nombre,
          renglones: [
            ["Material", "Hormigón armado"],
            ["Espesor", cm(viga.ancho)],
            ["Largo", formatMetros(m.largo)],
            ["Altura", formatMetros(m.hasta - m.desde)],
            niveles(m.desde, m.hasta),
            ["Hormigón", formatM3(m.neto)],
          ],
          // Como en su ficha del editor: de dónde arranca sobre el piso
          // terminado y cuánto sube. Vacíos, de losa a losa.
          campos: [
            { clave: "ancho", nombre: "Espesor (m)", valor: viga.ancho },
            {
              clave: "desde",
              nombre: "Desde NPT (m)",
              valor: viga.desde,
              vacio: `${formatNivel(m.desde)} — su losa`,
              conSigno: true,
            },
            {
              clave: "altura",
              nombre: "Altura (m)",
              valor: viga.altura,
              vacio: `${formatMetros(m.hasta - m.desde)} — hasta la losa`,
            },
          ],
        };
        continue;
      }
      objetos[objeto] = {
        titulo: "Viga",
        nombre: viga.nombre,
        renglones: [
          ["Material", metalica ? `Metálica${viga.perfil ? ` · ${viga.perfil}` : ""}` : "Hormigón armado"],
          ["Sección", `${cm(viga.ancho)} × ${cm(viga.alto)}`],
          ["Largo", formatMetros(m.largo)],
          niveles(m.desde, m.hasta),
          metalica ? ["Perfil", formatMetros(m.largo)] : ["Hormigón", formatM3(m.neto)],
        ],
        campos: [
          { clave: "ancho", nombre: "Ancho (m)", valor: viga.ancho },
          { clave: "alto", nombre: "Alto (m)", valor: viga.alto },
          {
            clave: "nivel",
            nombre: `Nivel de su ${viga.nivelDe === "fondo" ? "fondo" : "cara de arriba"}, desde el NPT de la planta (m)`,
            valor: viga.nivel,
            vacio: `${formatNivel(viga.nivelDe === "fondo" ? m.desde : m.hasta)} — con su losa`,
            conSigno: true,
          },
        ],
      };
    }

    for (const columna of dibujo.estructura.columnas) {
      const m = medida.columnas.find((c) => c.id === columna.id);
      if (!m) continue;
      const metalica = columna.material === "metalica";
      const objeto = `columna:${columna.id}`;
      sumar(
        metalica ? "metal" : "columna",
        objeto,
        metalica ? objeto : "columna",
        huellaDeColumna(columna, mpp),
        m.desde,
        m.hasta
      );
      objetos[objeto] = {
        titulo: "Columna",
        nombre: columna.nombre,
        renglones: [
          [
            "Material",
            metalica ? `Metálica${columna.perfil ? ` · ${columna.perfil}` : ""}` : "Hormigón armado",
          ],
          ["Sección", `${cm(columna.ancho)} × ${cm(columna.profundidad)}`],
          ["Altura", formatMetros(m.alto)],
          niveles(m.desde, m.hasta),
          metalica ? ["Perfil", formatMetros(m.alto)] : ["Hormigón", formatM3(m.neto)],
        ],
        // Como en su ficha del editor y como el tabique: de dónde arranca
        // desde el NPT y cuánto sube. Una que todavía termina "del piso de
        // arriba" muestra la altura que le da.
        campos: [
          {
            clave: "desde",
            nombre: "Desde NPT (m)",
            valor: columna.desde,
            vacio: formatNivel(m.desde),
            conSigno: true,
          },
          {
            clave: "altura",
            nombre: "Altura (m)",
            valor: columna.altura ?? (columna.arriba !== null ? Math.round(m.alto * 1000) / 1000 : null),
            vacio: `${formatMetros(m.alto)} — hasta la losa`,
          },
          { clave: "ancho", nombre: "Ancho (m)", valor: columna.ancho },
          { clave: "profundidad", nombre: "Profundidad (m)", valor: columna.profundidad },
        ],
      };
    }
  }

  // ---- Las bases ---------------------------------------------------------
  // Con lo mismo que se computa (`calcularBase`): la limpieza debajo del
  // nivel de fundación, el talón, la pirámide —cada cara con su tapa
  // inclinada— y el tronco hasta el fondo de la viga de fundación.
  const alturasDeTroncos = troncosHasta(dibujo.bases, dibujo.estructura, mpp, planta.altura, pisoAPiso, medida, vigasDeArriba);
  const calculosDeBases = new Map(
    dibujo.bases.map((b) => [b.id, calcularBase(b, mpp, alturasDeTroncos.get(b.id)?.hasta ?? b.altura)] as const)
  );
  for (const base of dibujo.bases) {
    const c = calculosDeBases.get(base.id);
    if (!c) continue;
    const objeto = `base:${base.id}`;
    const tareasH = base.tarea ? [base.tarea] : undefined;
    for (const pieza of c.piezas) {
      sumar("base", objeto, objeto, pieza.huella, pieza.desde, pieza.hasta, tareasH, undefined, pieza.techo);
    }
    if (c.limpieza) {
      sumar(
        "limpieza",
        objeto,
        `${objeto}:limpieza`,
        c.limpieza.huella,
        c.limpieza.desde,
        c.limpieza.hasta,
        base.tareaLimpieza ? [base.tareaLimpieza] : undefined
      );
    }
    const { tipo } = tipoDeBase(base);
    const columna = alturasDeTroncos.get(base.id)?.columna ?? null;
    objetos[objeto] = {
      titulo: "Base",
      nombre: base.nombre,
      renglones: [
        ["Tipo", TIPOS_DE_BASE.find((t) => t.valor === tipo)?.nombre ?? ""],
        ["A1 × A2", `${cm(c.a1)} × ${cm(c.a2)}`],
        ["D / T", `${cm(base.altura)} / ${cm(Math.min(base.talon, base.altura))}`],
        [
          "Tronco",
          `${cm(base.troncoAncho)} × ${cm(base.troncoProfundidad)}` +
            (c.aristasDelTronco.length > 0
              ? `, arriba ${cm(c.troncoAnchoArriba)} × ${cm(c.troncoProfundidadArriba)}`
              : "") +
            ` · ${cm(c.alturaDeTronco)} de alto`,
        ],
        ...((columna ? [["Columna", `${cm(columna.ancho)} × ${cm(columna.profundidad)}`]] : []) as Renglon[]),
        ["Nivel", `${formatNivel(0)} a ${formatNivel(c.troncoHasta)}`],
        ["Hormigón", formatM3(c.hormigon), [{ texto: formatM3(c.hormigon), tarea: base.tarea }]],
        ...((c.limpieza
          ? [
              [
                "Limpieza",
                `${cm(base.limpieza)} · ${formatM3(c.hormigonLimpieza)}`,
                [{ texto: `${cm(base.limpieza)} · ${formatM3(c.hormigonLimpieza)}`, tarea: base.tareaLimpieza }],
              ],
            ]
          : []) as Renglon[]),
        ["Tarea", tarea(base.tarea), [{ texto: tarea(base.tarea), tarea: base.tarea }]],
      ],
      campos: [],
    };
  }

  // ---- Las escaleras -----------------------------------------------------
  // Escalón por escalón, con el hormigón que se computa (`calcularEscalera`):
  // cada uno de su cara de arriba hasta la losa rampa, con el fondo inclinado,
  // así que por debajo se ve la losa lisa. El descanso, una losa de su
  // espesor. El ángulo de nariz, un perfil de acero apenas salido del borde.
  const calculosDeEscaleras = new Map(
    dibujo.escaleras.map((e) => [e.id, calcularEscalera(e, mpp, pisoAPiso, planta.altura)] as const)
  );
  for (const escalera of dibujo.escaleras) {
    const c = calculosDeEscaleras.get(escalera.id);
    if (!c) continue;
    const objeto = `escalera:${escalera.id}`;
    const tareasH = escalera.tarea ? [escalera.tarea] : undefined;
    for (const pieza of c.piezas) {
      sumar("escalera", objeto, objeto, pieza.huella, pieza.desde, pieza.hasta, tareasH, pieza.fondo);
    }
    for (const n of c.narices) {
      // El ala de arriba y la de adelante del ángulo, como una barra de su
      // ancho que sobresale 3 mm, para que no se pierda en la cara.
      const hacia = ALA_DE_NARIZ / mpp;
      const fuera = 0.003 / mpp;
      const ax = n.adentro.x;
      const ay = n.adentro.y;
      sumar(
        "nariz",
        objeto,
        `${objeto}:nariz`,
        [
          { x: n.a.x - ax * fuera, y: n.a.y - ay * fuera },
          { x: n.b.x - ax * fuera, y: n.b.y - ay * fuera },
          { x: n.b.x + ax * hacia, y: n.b.y + ay * hacia },
          { x: n.a.x + ax * hacia, y: n.a.y + ay * hacia },
        ],
        n.nivel - ALA_DE_NARIZ,
        n.nivel + 0.003,
        escalera.nariz && escalera.tareaNariz ? [escalera.tareaNariz] : undefined
      );
    }
    const deDonde = c.deDonde === "escalera" ? "la cargada" : c.deDonde === "piso" ? "de piso a piso" : "de la planta";
    objetos[objeto] = {
      titulo: "Escalera",
      nombre: escalera.nombre,
      renglones: [
        ["Forma", FORMAS_DE_ESCALERA.find((f) => f.valor === escalera.forma)?.nombre ?? ""],
        ["Altura", `${formatMetros(c.altura)} (${deDonde})`],
        ["Escalones", `${c.alzadas} alzadas de ${cm(c.alzada)} · pedada ${cm(escalera.pedada)}`],
        ["Tramos", c.tramos.map((t) => `${t.alzadas} alzadas`).join(" + ")],
        ["Ancho", formatMetros(escalera.ancho)],
        ["Losa rampa", `${cm(escalera.espesor)} de garganta`],
        ...((c.tramos.length > 1 ? [["Losa del descanso", cm(escalera.espesorDescanso)]] : []) as Renglon[]),
        ["Proyección", formatM2(c.proyeccion)],
        ["Hormigón", formatM3(c.hormigon), [{ texto: formatM3(c.hormigon), tarea: escalera.tarea }]],
        ...((escalera.nariz
          ? [
              [
                "Nariz",
                `${escalera.perfilNariz || "Ángulo L"} · ${formatMetros(c.metrosDeNariz)}`,
                [{ texto: `${escalera.perfilNariz || "Ángulo L"} · ${formatMetros(c.metrosDeNariz)}`, tarea: escalera.tareaNariz }],
              ],
            ]
          : []) as Renglon[]),
        ["Tarea", tarea(escalera.tarea), [{ texto: tarea(escalera.tarea), tarea: escalera.tarea }]],
      ],
      campos: [],
    };
  }

  // ---- Las bocas de electricidad -----------------------------------------
  // Para ver dónde quedan, no para detallarlas: la caja en muro es su tapa,
  // un rectángulo de 5 × 10 o 5 × 5 apenas salido de la cara, a su altura; el
  // centro, un cuadrado de 10 × 10 pegado al techo.
  for (const boca of dibujo.electricidad.bocas) {
    const objeto = `boca:${boca.id}`;
    const nombreDeTarea = boca.tarea === null ? "A definir" : tarea(boca.tarea);
    if (boca.en === "muro") {
      const muro = dibujo.muros.find((m) => m.id === boca.muroId);
      if (!muro) continue;
      const cuerpo = cuerpoDeMuro(muro, dibujo.muros, mpp, 0);
      const { punto, normal, direccion } = puntoDeBoca(boca, cuerpo.ejeA, cuerpo.ejeB, cuerpo.grosor);
      const caja = cajaDe(boca);
      const medio = caja.ancho / mpp / 2;
      const afuera = SALIENTE_DE_TAPA / mpp;
      const en = (s: number, n: number): Punto => ({
        x: punto.x + direccion.x * s + normal.x * n,
        y: punto.y + direccion.y * s + normal.y * n,
      });
      sumar("boca", objeto, objeto, [en(-medio, 0), en(medio, 0), en(medio, afuera), en(-medio, afuera)], boca.altura - caja.alto / 2, boca.altura + caja.alto / 2);
      objetos[objeto] = {
        titulo: simboloDe(boca.simbolo).nombre,
        nombre: nombreDeTarea,
        renglones: [
          ["Caja", caja.nombre],
          ["Altura al eje", formatMetros(boca.altura)],
        ],
        campos: [],
      };
    } else {
      const ambiente = dibujo.ambientes.find((a) => dentro(boca.p, a.puntos));
      // La de piso, apoyada en el piso terminado; las demás, contra el
      // cielorraso o el techo.
      const enPiso = boca.simbolo === "piso";
      const alto = enPiso ? FINO : ambiente?.alturaCielorraso ?? techo;
      const medio = LADO_DE_CENTRO / mpp / 2;
      const { x, y } = boca.p;
      sumar(
        "boca",
        objeto,
        objeto,
        [
          { x: x - medio, y: y - medio },
          { x: x + medio, y: y - medio },
          { x: x + medio, y: y + medio },
          { x: x - medio, y: y + medio },
        ],
        alto - FINO,
        alto
      );
      objetos[objeto] = {
        titulo: simboloDe(boca.simbolo).nombre,
        nombre: nombreDeTarea,
        renglones: [
          ["Caja", "Octogonal"],
          [
            "Altura",
            enPiso
              ? "Piso terminado"
              : ambiente?.alturaCielorraso != null
              ? `${formatMetros(alto)} · cielorraso suspendido`
              : `${formatMetros(alto)} · techo`,
          ],
        ],
        campos: [],
      };
    }
  }

  // ---- Las tareas de cada cosa, con lo que mide ---------------------------
  // Con las mismas cuentas que el pase al cómputo: la mampostería sin vanos ni
  // hormigón, cada capa por sus caras, el piso por la superficie del ambiente
  // y el hormigón ya descontado de los nudos.
  type Cuanto = { superficie: number; volumen: number; largo: number; unidades: number };
  const porObjeto = new Map<string, Map<string, Cuanto>>();
  const anotar = (
    objeto: string,
    tarea: string | null,
    superficie: number,
    volumen: number,
    largo = 0,
    unidades = 0
  ) => {
    // Lo que se mide por metro —una buña— sólo tiene largo.
    if (!tarea || !objetos[objeto] || !(superficie > 0 || volumen > 0 || largo > 0 || unidades > 0)) return;
    const de = porObjeto.get(objeto) ?? new Map<string, Cuanto>();
    const ya = de.get(tarea) ?? { superficie: 0, volumen: 0, largo: 0, unidades: 0 };
    de.set(tarea, {
      superficie: ya.superficie + superficie,
      volumen: ya.volumen + volumen,
      largo: ya.largo + largo,
      unidades: ya.unidades + unidades,
    });
    porObjeto.set(objeto, de);
  };
  for (const muro of dibujo.muros) {
    const { superficie } = mamposteriaDeMuro(muro, dibujo.aberturas, hormigon, mpp, muro.altura ?? techo, dibujo.muros);
    // El volumen es el del núcleo: el ladrillo, sin sus revoques.
    const delNucleo = muro.tipo ? tipos.get(muro.tipo)?.nucleo.espesor : undefined;
    anotar(`muro:${muro.id}`, muro.tarea, superficie, superficie * (delNucleo ?? muro.espesor));
  }
  for (const cara of medidas?.caras ?? []) {
    const clave = claveDeCara(cara);
    for (const capa of cara.capas) {
      // Cara por cara: la dibujada, en su pedazo de esa cara; la del tipo o la
      // del ambiente, en la cara del muro.
      const objeto =
        capa.dibujada && capa.capaId
          ? `capa:${capa.capaId}:${cara.muroId}:${clave}`
          : `cara:${cara.muroId}:${clave}`;
      anotar(objeto, capa.tarea, capa.superficie, capa.superficie * (capa.espesor ?? 0));
    }
  }
  for (const ambiente of dibujo.ambientes) {
    const superficie = areaDe(ambiente.puntos) * mpp * mpp;
    for (const capa of ambiente.piso) {
      anotar(`ambiente:${ambiente.id}`, capa.tarea, superficie, superficie * (capa.espesor ?? 0));
    }
    // El cielorraso, como en el cómputo (`medirCaras`): su propio borde si se
    // lo dibujó —el durlock que muere contra un placard—, sin el fondo de los
    // cajones, que se cuentan aparte.
    const bajoCajones = (medidas?.cajones ?? [])
      .filter((c) => c.ambienteId === ambiente.id)
      .reduce((t, c) => t + c.area, 0);
    const delCielorraso = Math.max(0, areaDe(contornoDeCielorraso(ambiente)) * mpp * mpp - bajoCajones);
    for (const capa of ambiente.cielorraso) {
      anotar(`ambiente:${ambiente.id}`, capa.tarea, delCielorraso, delCielorraso * (capa.espesor ?? 0));
    }
    // La buña, por su largo: lo mismo que pasa al cómputo.
    if (ambiente.buna?.tarea) {
      anotar(`buna:${ambiente.id}`, ambiente.buna.tarea, 0, 0, largoDeBuna(anilloDeBuna(ambiente), mpp));
    }
  }
  // Cada banquina, con todo lo que mide: la unidad de cada tarea elige al
  // marcarla (`cantidadEnUnidad`), igual que en el pase al cómputo.
  for (const m of medidas?.banquinas ?? []) {
    const banquina = dibujo.banquinas.find((b) => b.id === m.id);
    const cuanto = cuantoDeBanquina(m);
    for (const tarea of new Set((banquina?.capas ?? []).map((c) => c.tarea))) {
      anotar(`banquina:${m.id}`, tarea, cuanto.superficie, cuanto.volumen, cuanto.largo, cuanto.unidades);
    }
    // El revestimiento, con lo suyo y sin volumen, como en el cómputo
    // (`cuantoDelRevestimiento`). Si es la misma tarea que una capa, se suma.
    const revestimiento = banquina?.revestimiento;
    if (revestimiento && revestimiento.lados.length > 0) {
      anotar(
        `banquina:${m.id}`,
        revestimiento.tarea,
        cuantoDelRevestimiento(m, "superficie") ?? 0,
        0,
        cuantoDelRevestimiento(m, "largo") ?? 0,
        cuantoDelRevestimiento(m, "unidades") ?? 0
      );
    }
  }
  if (medida) {
    for (const losa of dibujo.estructura.losas) {
      const m = medida.losas.find((l) => l.id === losa.id);
      if (m) anotar(`losa:${losa.id}`, losa.tarea, m.superficie, m.neto);
    }
    for (const viga of dibujo.estructura.vigas) {
      const m = medida.vigas.find((v) => v.id === viga.id);
      if (m && viga.material !== "metalica") {
        // El tabique, también por su cara —su volumen sobre el espesor, sin
        // las esquinas dos veces—, como en el cómputo.
        const cara = viga.tabique && viga.ancho > 0 ? m.neto / viga.ancho : 0;
        anotar(`viga:${viga.id}`, viga.tarea, cara, m.neto);
      }
    }
    for (const columna of dibujo.estructura.columnas) {
      const m = medida.columnas.find((c) => c.id === columna.id);
      if (m && columna.material !== "metalica") anotar(`columna:${columna.id}`, columna.tarea, 0, m.neto);
    }
    // El encofrado de cada pieza, común y visto, como en el cómputo: se marca
    // hecho con la pieza.
    const { encofrado, encofradoVisto } = dibujo.estructura;
    if (encofrado !== null || encofradoVisto !== null) {
      for (const p of medirEncofrado(dibujo.estructura, mpp, planta.altura, pisoAPiso, medida)?.piezas ?? []) {
        const objeto = p.clase === "columna" ? `columna:${p.id}` : p.clase === "losa" ? `losa:${p.id}` : `viga:${p.id}`;
        anotar(objeto, encofrado, p.comun, 0);
        anotar(objeto, encofradoVisto, p.visto, 0);
      }
    }
  }
  // Cada base, con lo mismo que pasa al cómputo: el hormigón de la base y el
  // tronco para su tarea, y la limpieza para la suya.
  for (const base of dibujo.bases) {
    const c = calculosDeBases.get(base.id);
    if (!c) continue;
    anotar(`base:${base.id}`, base.tarea, c.superficie, c.hormigon);
    if (c.limpieza) anotar(`base:${base.id}`, base.tareaLimpieza, c.superficie, c.hormigonLimpieza);
  }
  // Cada escalera, con lo mismo que pasa al cómputo: la proyección y el
  // hormigón para su tarea, y el ángulo por metro y por escalón.
  for (const escalera of dibujo.escaleras) {
    const c = calculosDeEscaleras.get(escalera.id);
    if (!c) continue;
    anotar(`escalera:${escalera.id}`, escalera.tarea, c.proyeccion, c.hormigon);
    if (escalera.nariz) {
      anotar(`escalera:${escalera.id}`, escalera.tareaNariz, 0, 0, c.metrosDeNariz, c.narices.length);
    }
  }
  // Cada abertura, una por tarea: su vano en m², su perímetro en metros.
  for (const ab of dibujo.aberturas) {
    for (const tarea of ab.tareas) {
      anotar(`abertura:${ab.id}`, tarea, ab.ancho * ab.alto, 0, 2 * (ab.ancho + ab.alto), 1);
    }
  }
  // Cada boca, una de su tarea: el avance de las bocas se marca de a una.
  for (const boca of dibujo.electricidad.bocas) anotar(`boca:${boca.id}`, boca.tarea, 0, 0, 0, 1);
  // Las subtareas no se dibujan: van donde va su madre, con lo mismo que
  // ella mide, y se marcan aparte.
  for (const de of porObjeto.values()) {
    for (const [tarea, cuanto] of Array.from(de)) {
      for (const hija of subtareas.get(tarea) ?? []) if (!de.has(hija)) de.set(hija, { ...cuanto });
    }
  }
  const alDecimoDeMilimetro = (n: number) => Math.round(n * 1e6) / 1e6;
  for (const [objeto, de] of porObjeto) {
    objetos[objeto].tareas = Array.from(de, ([tarea, v]) => ({
      tarea,
      superficie: alDecimoDeMilimetro(v.superficie),
      volumen: alDecimoDeMilimetro(v.volumen),
      largo: alDecimoDeMilimetro(v.largo),
      unidades: v.unidades,
    }));
  }

  // ---- Las superficies de venta -------------------------------------------
  // No son nada que se construya: no llevan tareas ni avance. Están para ver
  // en el edificio qué se vende y cómo.
  // Sólo las de venta: las de construcción y el lote se marcan en la planta
  // para medir, y en el edificio taparían a las de venta.
  for (const s of dibujo.superficies) {
    if (s.clase !== "venta") continue;
    const objeto = `superficie:${s.id}`;
    sumar(CLASE_DE_VENTA[s.tipo], objeto, objeto, s.puntos, LAMINA_DE_VENTA.desde, LAMINA_DE_VENTA.hasta);
    const area = areaDeSuperficie(s, mpp);
    const porcentaje = porcentajeDe(s, porcentajes);
    objetos[objeto] = {
      titulo: `Superficie ${TIPOS_DE_SUPERFICIE.find((t) => t.valor === s.tipo)?.nombre.toLowerCase() ?? ""}`,
      nombre: s.nombre,
      renglones: [
        ["Entera", formatM2(area)],
        ["Se vende", `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(porcentaje)} %`],
        ["De venta", formatM2((area * porcentaje) / 100)],
      ],
      campos: [],
    };
  }

  if (enObra.length === 0)
    return { solidos: [], aristas: [], objetos, ancho: 0, fondo: 0, origen: { x: 0, y: 0 }, caras: [] };

  // ---- A su esquina ------------------------------------------------------
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const solido of enObra) {
    for (let i = 0; i < solido.puntos.length; i += 2) {
      minX = Math.min(minX, solido.puntos[i]);
      maxX = Math.max(maxX, solido.puntos[i]);
      minY = Math.min(minY, solido.puntos[i + 1]);
      maxY = Math.max(maxY, solido.puntos[i + 1]);
    }
  }
  // Lo que se le resta a todo: el punto guía, si se apila por ahí; si no, la
  // esquina de la huella.
  const entreGuiadas = typeof porGuia === "object" ? porGuia.esquina : null;
  const conGuia = porGuia !== false && dibujo.guia !== null;
  // Por el punto guía, además, la planta se gira a como está el edificio
  // (`Dibujo.giro`): una lámina puede tener el lote acostado. Y también la
  // que va por su esquina entre las que van por el punto guía.
  const giro = conGuia || entreGuiadas ? dibujo.giro : 0;
  let x0 = minX;
  let y0 = minY;
  let corrida = { x: 0, y: 0 };
  if (conGuia && dibujo.guia) {
    x0 = dibujo.guia.x * mpp;
    y0 = dibujo.guia.y * mpp;
  } else if (entreGuiadas) {
    // Su esquina, ya girada, a la de las que van por el punto guía.
    x0 = 0;
    y0 = 0;
    let rx = Infinity;
    let ry = Infinity;
    for (const solido of enObra) {
      for (let i = 0; i < solido.puntos.length; i += 2) {
        const p = girar({ x: solido.puntos[i], y: solido.puntos[i + 1] }, giro);
        rx = Math.min(rx, p.x);
        ry = Math.min(ry, p.y);
      }
    }
    corrida = { x: entreGuiadas.x - rx, y: entreGuiadas.y - ry };
  }
  /** Un punto del plano, en metros, a donde va en el modelo. */
  const alModelo = (x: number, y: number) => {
    const p = girar({ x: x - x0, y: y - y0 }, giro);
    return { x: p.x + corrida.x, y: p.y + corrida.y };
  };
  // Al milímetro: el modelo viaja al navegador, y no hace falta más.
  const corridos = enObra.map((s) => ({
    ...s,
    puntos: s.puntos.flatMap((v, i) => {
      if (i % 2 === 1) return [];
      const p = alModelo(v, s.puntos[i + 1]);
      return [alMm(p.x), alMm(p.y)];
    }),
    desde: alMm(s.desde),
    hasta: alMm(s.hasta),
    ...(s.fondo ? { fondo: s.fondo.map(alMm) } : {}),
    ...(s.techo ? { techo: s.techo.map(alMm) } : {}),
  }));

  // ---- Las aristas, de cada conjunto -------------------------------------
  const porGrupo = new Map<string, EnObra[]>();
  for (const solido of corridos) {
    const lista = porGrupo.get(solido.grupo) ?? [];
    lista.push(solido);
    porGrupo.set(solido.grupo, lista);
  }
  const porClase = new Map<ClaseDeSolido, number[]>();
  for (const grupo of porGrupo.values()) {
    const lineas = porClase.get(grupo[0].clase) ?? [];
    lineas.push(...aristasDe(grupo));
    porClase.set(grupo[0].clase, lineas);
  }

  return {
    solidos: corridos.map(({ clase, objeto, puntos, desde, hasta, tareas, fondo, techo }) => ({
      clase,
      objeto,
      puntos,
      desde,
      hasta,
      ...(tareas ? { tareas } : {}),
      ...(fondo ? { fondo } : {}),
      ...(techo ? { techo } : {}),
    })),
    aristas: Array.from(porClase, ([clase, lineas]) => ({ clase, lineas })),
    objetos,
    // Girada un cuarto, lo ancho pasa a ser lo profundo.
    ancho: alMm(giro % 180 === 0 ? maxX - minX : maxY - minY),
    fondo: alMm(giro % 180 === 0 ? maxY - minY : maxX - minX),
    origen: { x: x0, y: y0 },
    caras: carasPintables(dibujo, mpp, planta.altura, revestimientos).map(({ cara, tramo, abajo, arriba, grosor }) => {
      const largo = cara.largo > 0 ? cara.largo : 1;
      const d = { x: (cara.b.x - cara.a.x) / largo, y: (cara.b.y - cara.a.y) / largo };
      const a = alModelo(cara.a.x * mpp, cara.a.y * mpp);
      const b = alModelo(cara.b.x * mpp, cara.b.y * mpp);
      // Hacia dónde mira: un canto, hacia afuera de su punta, como lo levanta
      // `levantarPiel`. Se gira con la planta: es una dirección, sin correr.
      const s = cara.punta === null ? cara.lado : 1;
      const n = girar({ x: -d.y * s, y: d.x * s }, giro);
      return {
        tramo,
        ambienteId: cara.ambienteId,
        a: [alMm(a.x), alMm(a.y)] as [number, number],
        b: [alMm(b.x), alMm(b.y)] as [number, number],
        n: [n.x, n.y] as [number, number],
        abajo: abajo === null ? null : alMm(abajo),
        arriba: alMm(arriba),
        grosor: alMm(grosor),
      };
    }),
  };
}

// ---- Las aristas de un conjunto de prismas ---------------------------------

type Prisma = {
  /** La huella, de a puntos. */
  huella: Punto[];
  desde: number;
  hasta: number;
  /** La altura del fondo en cada punto de la huella (null: plano, en
   *  `desde`), y en cualquier punto de adentro. */
  fondo: number[] | null;
  abajo: (x: number, y: number) => number;
  /** Igual con la cara de arriba (null: plana, en `hasta`). */
  techo: number[] | null;
  arriba: (x: number, y: number) => number;
  /** Lo que ocupa en planta, para descartar rápido. */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

type P3 = { x: number; y: number; z: number };

/** A cuánto de una arista se mira si hay sólido: 3 mm. Menos que el espesor
 *  de lo más fino que se dibuja, y bastante más que el redondeo. */
const CERCA = 0.003;
/** En cuántas direcciones se mira alrededor de una arista. */
const VUELTAS = 24;

/** El plano que pasa por las esquinas de una huella a las alturas dadas: la
 *  altura en cualquier punto. Se toman tres esquinas que no estén en fila. */
function planoPor(huella: Punto[], alturas: number[]): (x: number, y: number) => number {
  const a = huella[0];
  for (let i = 1; i < huella.length; i++) {
    for (let j = i + 1; j < huella.length; j++) {
      const b = huella[i];
      const c = huella[j];
      const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      if (Math.abs(det) < 1e-12) continue;
      const dzb = alturas[i] - alturas[0];
      const dzc = alturas[j] - alturas[0];
      const gx = (dzb * (c.y - a.y) - dzc * (b.y - a.y)) / det;
      const gy = ((b.x - a.x) * dzc - (c.x - a.x) * dzb) / det;
      return (x, y) => alturas[0] + gx * (x - a.x) + gy * (y - a.y);
    }
  }
  return () => alturas[0];
}

function puntoEnHuella(x: number, y: number, huella: Punto[]): boolean {
  let adentro = false;
  for (let i = 0, j = huella.length - 1; i < huella.length; j = i++) {
    const a = huella[i];
    const b = huella[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      adentro = !adentro;
    }
  }
  return adentro;
}

/**
 * Las aristas que se ven de un conjunto de prismas tomado como **una sola
 * pieza**, como x, y, z de cada punta.
 *
 * El borde de cada prisma es una candidata, pero no todas son una arista del
 * conjunto: donde dos prismas se tocan de cara —el paño de un muro y el
 * dintel que le sigue— el borde queda en medio de una pared lisa, y donde se
 * pisan —dos muros en una esquina— queda adentro del sólido. Dibujarlas es
 * la línea en cada junta que no dice nada.
 *
 * Para saber cuál es cuál se mira **alrededor** de cada tramo de arista, en
 * un círculo chico: dónde hay sólido y dónde no.
 *
 *   todo lleno o todo vacío   está adentro, o no toca nada: no se dibuja.
 *   justo la mitad, de corrido   es una cara lisa que sigue de largo: una
 *                             junta. No se dibuja.
 *   cualquier otra cosa       es un quiebre de verdad —una esquina, un
 *                             rincón, el filo de un vano—: se dibuja.
 *
 * Una misma arista puede ser junta en un tramo y quiebre en otro —la jamba
 * de una puerta es un filo hasta el dintel y una junta de ahí para arriba—,
 * así que antes cada una se parte donde otro prisma del conjunto la cruza.
 */
export function aristasDe(solidos: Pick<Solido, "puntos" | "desde" | "hasta" | "fondo" | "techo">[]): number[] {
  const prismas: Prisma[] = solidos.map((s) => {
    const huella: Punto[] = [];
    for (let i = 0; i < s.puntos.length; i += 2) huella.push({ x: s.puntos[i], y: s.puntos[i + 1] });
    const fondo = s.fondo && s.fondo.length === huella.length ? s.fondo : null;
    const techo = s.techo && s.techo.length === huella.length ? s.techo : null;
    return {
      huella,
      desde: s.desde,
      hasta: s.hasta,
      fondo,
      abajo: fondo ? planoPor(huella, fondo) : () => s.desde,
      techo,
      arriba: techo ? planoPor(huella, techo) : () => s.hasta,
      minX: Math.min(...huella.map((p) => p.x)),
      maxX: Math.max(...huella.map((p) => p.x)),
      minY: Math.min(...huella.map((p) => p.y)),
      maxY: Math.max(...huella.map((p) => p.y)),
    };
  });

  const hay = (p: P3): boolean => {
    for (const s of prismas) {
      if (p.z <= s.desde || p.z >= s.hasta) continue;
      if (p.x < s.minX || p.x > s.maxX || p.y < s.minY || p.y > s.maxY) continue;
      if (s.fondo && p.z <= s.abajo(p.x, p.y)) continue;
      if (s.techo && p.z >= s.arriba(p.x, p.y)) continue;
      if (puntoEnHuella(p.x, p.y, s.huella)) return true;
    }
    return false;
  };

  /** Si en el medio de un tramo hay un quiebre del conjunto. */
  const seVe = (a: P3, b: P3): boolean => {
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
    const vertical = Math.abs(b.z - a.z) > MINIMO;
    // Las dos direcciones de costado a la arista.
    let u: P3;
    let v: P3;
    if (vertical) {
      u = { x: 1, y: 0, z: 0 };
      v = { x: 0, y: 1, z: 0 };
    } else {
      const largo = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      u = { x: -(b.y - a.y) / largo, y: (b.x - a.x) / largo, z: 0 };
      v = { x: 0, y: 0, z: 1 };
    }

    const lleno: boolean[] = [];
    for (let i = 0; i < VUELTAS; i++) {
      // Corrido media vuelta de paso: así ninguna dirección cae justo sobre
      // una cara a escuadra, que no estaría ni adentro ni afuera.
      const angulo = ((i + 0.5) / VUELTAS) * Math.PI * 2;
      const c = Math.cos(angulo) * CERCA;
      const s = Math.sin(angulo) * CERCA;
      lleno.push(hay({ x: m.x + u.x * c + v.x * s, y: m.y + u.y * c + v.y * s, z: m.z + u.z * c + v.z * s }));
    }
    const cuantos = lleno.filter(Boolean).length;
    if (cuantos === 0 || cuantos === VUELTAS) return false;
    let cambios = 0;
    for (let i = 0; i < VUELTAS; i++) if (lleno[i] !== lleno[(i + 1) % VUELTAS]) cambios++;
    return !(cuantos === VUELTAS / 2 && cambios === 2);
  };

  const todasLasAlturas = Array.from(new Set(prismas.flatMap((s) => [s.desde, s.hasta])));
  const vistas = new Set<string>();
  const lineas: number[] = [];
  const dibujar = (a: P3, b: P3) => {
    // La misma arista la traen los dos prismas que la comparten.
    const ka = `${alMm(a.x)},${alMm(a.y)},${alMm(a.z)}`;
    const kb = `${alMm(b.x)},${alMm(b.y)},${alMm(b.z)}`;
    const clave = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    if (vistas.has(clave)) return;
    vistas.add(clave);
    lineas.push(alMm(a.x), alMm(a.y), alMm(a.z), alMm(b.x), alMm(b.y), alMm(b.z));
  };
  /** Dibuja de una arista los tramos que se ven, partida en `cortes` (de 0 a
   *  1 a lo largo). */
  const recorrer = (a: P3, b: P3, cortes: number[]) => {
    const orden = Array.from(new Set([0, 1, ...cortes])).sort((p, q) => p - q);
    const en = (t: number): P3 => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    });
    const largo = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    // Los tramos seguidos que se ven se juntan en una sola línea.
    let desde: number | null = null;
    for (let i = 0; i + 1 < orden.length; i++) {
      const t0 = orden[i];
      const t1 = orden[i + 1];
      const visible = (t1 - t0) * largo > MINIMO && seVe(en(t0), en(t1));
      if (visible && desde === null) desde = t0;
      if (!visible && desde !== null) {
        dibujar(en(desde), en(t0));
        desde = null;
      }
    }
    if (desde !== null) dibujar(en(desde), b);
  };

  for (const prisma of prismas) {
    const { huella, desde, hasta, fondo, techo } = prisma;
    /** El fondo en la esquina `i`: con el fondo inclinado, cada una el suyo. */
    const piso = (i: number) => (fondo ? fondo[i % huella.length] : desde);
    /** Y la tapa, igual. */
    const tapa = (i: number) => (techo ? techo[i % huella.length] : hasta);

    for (let i = 0; i < huella.length; i++) {
      const p = huella[i];
      const q = huella[(i + 1) % huella.length];

      // La arista parada en cada esquina de la huella: se parte en cada
      // altura donde algún prisma empieza o termina.
      const abajo = piso(i);
      const tope = tapa(i);
      const alto = tope - abajo;
      if (alto > MINIMO) {
        recorrer(
          { x: p.x, y: p.y, z: abajo },
          { x: p.x, y: p.y, z: tope },
          todasLasAlturas.filter((z) => z > abajo && z < tope).map((z) => (z - abajo) / alto)
        );
      }

      // Y las dos acostadas de cada lado, abajo y arriba: se parten donde el
      // lado cruza el borde de otro prisma o pasa por una de sus esquinas.
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const largo2 = dx * dx + dy * dy;
      if (!(largo2 > MINIMO * MINIMO)) continue;
      const cortes: number[] = [];
      for (const otro of prismas) {
        if (otro === prisma) continue;
        if (
          otro.maxX < Math.min(p.x, q.x) - CERCA ||
          otro.minX > Math.max(p.x, q.x) + CERCA ||
          otro.maxY < Math.min(p.y, q.y) - CERCA ||
          otro.minY > Math.max(p.y, q.y) + CERCA
        ) {
          continue;
        }
        for (let k = 0; k < otro.huella.length; k++) {
          const c = otro.huella[k];
          const d = otro.huella[(k + 1) % otro.huella.length];
          // Una esquina del otro que cae sobre este lado.
          const t = ((c.x - p.x) * dx + (c.y - p.y) * dy) / largo2;
          const lejos = Math.abs((c.x - p.x) * dy - (c.y - p.y) * dx) / Math.sqrt(largo2);
          if (lejos < MINIMO && t > 0 && t < 1) cortes.push(t);
          // Un lado del otro que lo cruza.
          const ex = d.x - c.x;
          const ey = d.y - c.y;
          const det = dx * ey - dy * ex;
          if (Math.abs(det) < 1e-12) continue;
          const cruce = ((c.x - p.x) * ey - (c.y - p.y) * ex) / det;
          const enElOtro = ((c.x - p.x) * dy - (c.y - p.y) * dx) / det;
          if (cruce > 0 && cruce < 1 && enElOtro >= 0 && enElOtro <= 1) cortes.push(cruce);
        }
      }
      recorrer({ x: p.x, y: p.y, z: piso(i) }, { x: q.x, y: q.y, z: piso(i + 1) }, cortes);
      recorrer({ x: p.x, y: p.y, z: tapa(i) }, { x: q.x, y: q.y, z: tapa(i + 1) }, cortes);
    }
  }

  // Los rincones: donde el lado de un prisma cruza al de otro hay un quiebre
  // que no es esquina de ninguno de los dos —el de adentro de una L, donde la
  // cara de un muro se encuentra con la del otro—. Ahí va una arista parada,
  // en la altura que comparten.
  for (let i = 0; i < prismas.length; i++) {
    const uno = prismas[i];
    for (let j = i + 1; j < prismas.length; j++) {
      const otro = prismas[j];
      if (
        otro.maxX < uno.minX ||
        otro.minX > uno.maxX ||
        otro.maxY < uno.minY ||
        otro.minY > uno.maxY
      ) {
        continue;
      }
      const abajo = Math.max(uno.desde, otro.desde);
      const arriba = Math.min(uno.hasta, otro.hasta);
      if (!(arriba - abajo > MINIMO)) continue;

      for (let a = 0; a < uno.huella.length; a++) {
        const p = uno.huella[a];
        const q = uno.huella[(a + 1) % uno.huella.length];
        for (let b = 0; b < otro.huella.length; b++) {
          const c = otro.huella[b];
          const d = otro.huella[(b + 1) % otro.huella.length];
          const det = (q.x - p.x) * (d.y - c.y) - (q.y - p.y) * (d.x - c.x);
          if (Math.abs(det) < 1e-12) continue;
          const t = ((c.x - p.x) * (d.y - c.y) - (c.y - p.y) * (d.x - c.x)) / det;
          const s = ((c.x - p.x) * (q.y - p.y) - (c.y - p.y) * (q.x - p.x)) / det;
          // Sólo los cruces de verdad: las esquinas ya están como candidatas.
          if (!(t > 1e-9 && t < 1 - 1e-9 && s > 1e-9 && s < 1 - 1e-9)) continue;
          const x = p.x + (q.x - p.x) * t;
          const y = p.y + (q.y - p.y) * t;
          recorrer(
            { x, y, z: abajo },
            { x, y, z: arriba },
            todasLasAlturas
              .filter((z) => z > abajo && z < arriba)
              .map((z) => (z - abajo) / (arriba - abajo))
          );
        }
      }
    }
  }

  return lineas;
}

// ---- Formatos --------------------------------------------------------------

const alMm = (n: number) => Math.round(n * 1000) / 1000;

/** Un espesor o una sección, en centímetros: "15 cm". */
function cm(metros: number) {
  return `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(metros * 100)} cm`;
}

function dosDecimales(n: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/**
 * La esquina de las plantas que van por el punto guía, ya alineadas, en
 * metros del modelo: donde apoya la suya la que no lo tiene. Null si ninguna.
 */
export function esquinaDeLasGuiadas(modelos: (Modelo | null)[]): { x: number; y: number } | null {
  let x = Infinity;
  let y = Infinity;
  for (const modelo of modelos) {
    for (const solido of modelo?.solidos ?? []) {
      for (let i = 0; i < solido.puntos.length; i += 2) {
        x = Math.min(x, solido.puntos[i]);
        y = Math.min(y, solido.puntos[i + 1]);
      }
    }
  }
  return Number.isFinite(x) ? { x, y } : null;
}
