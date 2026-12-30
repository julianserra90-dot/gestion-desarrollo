/**
 * Las bases de hormigón de la planta de fundación (pedido del usuario,
 * 29/12/2026: "me gustaría sumar a estructura en el 2D y 3D como herramienta
 * las bases… la base debería configurar sus lados, su talón, su tronco, qué
 * tipo de base es si es excéntrica o aislada").
 *
 * Una base, de abajo hacia arriba:
 *
 *   limpieza   el hormigón pobre de abajo, con su espesor y su propia tarea.
 *              Va **debajo** del nivel de fundación.
 *   talón (T)  el prisma recto de A1 × A2, apoyado en el nivel de fundación,
 *              que es el piso terminado (0,00) de la planta de bases.
 *   pirámide   de A1 × A2 se angosta hasta el tronco, en lo que va de T a D.
 *   tronco     B1 × B2, de la punta de la pirámide **hasta el fondo de la viga
 *              de fundación** que pasa por encima (elegido con el usuario). Su
 *              altura no se carga: sale de la viga (`troncosHasta`, en
 *              `planta-estructura.ts`). Puede ir **en cuña** (pedido del
 *              usuario, 29/12/2026: "el tronco puede tener una medida
 *              inferior y otra superior"): arriba, más angosto.
 *
 * **El corrimiento se carga como en el plano**: del eje de la columna a cada
 * borde, dos cotas por dirección. A1 es izquierda + derecha y A2 arriba +
 * abajo. Centrada, las dos iguales; excéntrica —la de medianera—, de un lado
 * la cota es la mitad del tronco: el tronco queda al ras del borde y esa cara
 * de la pirámide va a plomo, sola, en el 2D, en el 3D y en el cómputo. El
 * tipo (aislada, medianera, esquina) es un atajo que acomoda las cotas, y el
 * que se muestra se deduce de cómo quedaron (`tipoDeBase`).
 *
 * Sin base de datos: vive en el dibujo de la planta (`Dibujo.bases`).
 */

// Sólo tipos: `planta-dibujo` importa este archivo.
import type { Punto } from "@/lib/planta-dibujo";

/** Un lado de la base sin girar, como se ve en el plano. */
export type LadoDeBase = "izquierda" | "derecha" | "arriba" | "abajo";

export const LADOS_DE_BASE: { valor: LadoDeBase; nombre: string }[] = [
  { valor: "izquierda", nombre: "Izquierda" },
  { valor: "derecha", nombre: "Derecha" },
  { valor: "arriba", nombre: "Arriba" },
  { valor: "abajo", nombre: "Abajo" },
];

/** Una esquina de la base sin girar: superior izquierda, etc. */
export type EsquinaDeBase = "si" | "sd" | "ii" | "id";

export const ESQUINAS_DE_BASE: { valor: EsquinaDeBase; nombre: string }[] = [
  { valor: "si", nombre: "Superior izquierda" },
  { valor: "sd", nombre: "Superior derecha" },
  { valor: "ii", nombre: "Inferior izquierda" },
  { valor: "id", nombre: "Inferior derecha" },
];

export type TipoDeBase = "aislada" | "medianera" | "esquina";

export const TIPOS_DE_BASE: { valor: TipoDeBase; nombre: string }[] = [
  { valor: "aislada", nombre: "Aislada" },
  { valor: "medianera", nombre: "Excéntrica de medianera" },
  { valor: "esquina", nombre: "Excéntrica de esquina" },
];

export type Base = {
  id: string;
  /** B1, B2: como se la nombra en la planilla de bases. */
  nombre: string;
  /** El eje de la columna, en píxeles del plano. */
  p: Punto;
  /** Cuánto está girada alrededor del eje, en grados y en el sentido de las
   *  agujas del reloj como se ve en el plano. Sin girar, "izquierda" es la
   *  izquierda del plano. */
  giro: number;
  /** Del eje a cada borde, en metros. A1 = izquierda + derecha; A2 = arriba
   *  + abajo. */
  izquierda: number;
  derecha: number;
  arriba: number;
  abajo: number;
  /** El tronco, centrado en el eje: B1 en el sentido de A1, B2 en el de A2. */
  troncoAncho: number;
  troncoProfundidad: number;
  /** El tronco arriba, donde apoya la viga, si es en cuña: null, igual que
   *  abajo. Nunca más ancho que abajo (se angosta hacia la columna). Del lado
   *  al ras de la medianera la cara sigue a plomo; de los otros, se angosta
   *  hacia el eje. */
  troncoAnchoArriba: number | null;
  troncoProfundidadArriba: number | null;
  /**
   * Hasta dónde llega el tronco, en metros sobre el piso terminado de la
   * planta —el nivel de fundación, el fondo de la base—. Null: solo, hasta el
   * fondo de la viga que pasa por encima (`troncosHasta`). Con número, hasta
   * ahí aunque no haya viga dibujada en esta planta (pedido del usuario,
   * 30/12/2026: "no tengo hasta dónde llega el tronco con respecto al nivel
   * de piso terminado").
   */
  troncoNivel: number | null;
  /** D: del fondo a la punta de la pirámide, en metros. */
  altura: number;
  /** T: el talón, la parte recta de abajo. */
  talon: number;
  /** El espesor del hormigón de limpieza, en metros. 0: sin limpieza. */
  limpieza: number;
  /** La tarea del hormigón de la base y su tronco (m³). */
  tarea: string | null;
  /** La tarea del hormigón de limpieza (m³, o m² de superficie). */
  tareaLimpieza: string | null;
};

/** Lo de una base que no es dónde va: con esto sale la próxima. */
export type MoldeDeBase = Omit<Base, "id" | "p">;

/** Con qué arranca una base: una de 1,20 × 1,20 para una columna de 20 × 20,
 *  con el tronco 2,5 cm más ancho por lado, como en el plano del usuario. */
export const BASE_INICIAL = {
  giro: 0,
  izquierda: 0.6,
  derecha: 0.6,
  arriba: 0.6,
  abajo: 0.6,
  troncoAncho: 0.25,
  troncoProfundidad: 0.25,
  troncoAnchoArriba: null as number | null,
  troncoProfundidadArriba: null as number | null,
  troncoNivel: null as number | null,
  altura: 0.6,
  talon: 0.3,
  limpieza: 0.05,
};

/** Una base nueva con el nombre que sigue: B1, B2… */
export function baseNueva(bases: Base[], p: Punto, molde: Partial<MoldeDeBase> = {}): Base {
  return {
    ...BASE_INICIAL,
    tarea: null,
    tareaLimpieza: null,
    ...molde,
    id: crypto.randomUUID(),
    nombre: molde.nombre?.trim() || proximoNombre(bases),
    p,
  };
}

/** El que sigue al número más alto: si se borró la B2, la próxima es la B4
 *  y no otra B2, que es como se numera un plano. */
export function proximoNombre(bases: { nombre: string }[]): string {
  let mayor = 0;
  for (const b of bases) {
    const n = b.nombre.trim().match(/^B(\d+)$/i);
    if (n) mayor = Math.max(mayor, Number(n[1]));
  }
  return `B${mayor + 1}`;
}

// ---- Las cotas y el tipo ----------------------------------------------------

/** Por debajo de esto, dos medidas son la misma: un milímetro. */
const RAS = 0.001;

/** Lo que le queda a cada lado: nunca menos que medio tronco, que el tronco
 *  no se sale de la base. */
export function cotasDe(base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">) {
  const b1 = base.troncoAncho / 2;
  const b2 = base.troncoProfundidad / 2;
  return {
    izquierda: Math.max(base.izquierda, b1),
    derecha: Math.max(base.derecha, b1),
    arriba: Math.max(base.arriba, b2),
    abajo: Math.max(base.abajo, b2),
  };
}

/** Qué lados quedan al ras del tronco: los de la medianera. */
export function ladosAlRas(base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">): LadoDeBase[] {
  const c = cotasDe(base);
  const b1 = base.troncoAncho / 2;
  const b2 = base.troncoProfundidad / 2;
  return (
    [
      ["izquierda", c.izquierda - b1],
      ["derecha", c.derecha - b1],
      ["arriba", c.arriba - b2],
      ["abajo", c.abajo - b2],
    ] as const
  )
    .filter(([, sobra]) => sobra < RAS)
    .map(([lado]) => lado);
}

/**
 * El tipo, deducido de las cotas: sin ningún lado al ras es aislada —centrada
 * o corrida—; con uno, de medianera; con dos que se tocan, de esquina. Así
 * nunca dice "aislada" una base que quedó pegada a un borde.
 */
export function tipoDeBase(
  base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">
): { tipo: TipoDeBase; lado: LadoDeBase | null; esquina: EsquinaDeBase | null; centrada: boolean } {
  const ras = ladosAlRas(base);
  const c = cotasDe(base);
  const centrada = Math.abs(c.izquierda - c.derecha) < RAS && Math.abs(c.arriba - c.abajo) < RAS;
  const horizontal = ras.find((l) => l === "izquierda" || l === "derecha") ?? null;
  const vertical = ras.find((l) => l === "arriba" || l === "abajo") ?? null;
  if (horizontal && vertical) {
    const esquina = `${vertical === "arriba" ? "s" : "i"}${horizontal === "izquierda" ? "i" : "d"}` as EsquinaDeBase;
    return { tipo: "esquina", lado: null, esquina, centrada: false };
  }
  if (ras.length > 0) return { tipo: "medianera", lado: ras[0], esquina: null, centrada: false };
  return { tipo: "aislada", lado: null, esquina: null, centrada };
}

/**
 * Las cotas que deja un tipo, sin cambiar A1 ni A2: aislada, la columna al
 * centro; de medianera, el tronco al ras del lado elegido y centrada en el
 * otro sentido; de esquina, al ras de los dos lados de esa esquina.
 */
export function cotasPorTipo(
  base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">,
  tipo: TipoDeBase,
  lado: LadoDeBase = "abajo",
  esquina: EsquinaDeBase = "ii"
): Pick<Base, LadoDeBase> {
  const c = cotasDe(base);
  const a1 = c.izquierda + c.derecha;
  const a2 = c.arriba + c.abajo;
  const b1 = base.troncoAncho / 2;
  const b2 = base.troncoProfundidad / 2;
  const centradas = { izquierda: a1 / 2, derecha: a1 / 2, arriba: a2 / 2, abajo: a2 / 2 };
  const pegada = (l: LadoDeBase) =>
    l === "izquierda"
      ? { izquierda: b1, derecha: a1 - b1 }
      : l === "derecha"
        ? { izquierda: a1 - b1, derecha: b1 }
        : l === "arriba"
          ? { arriba: b2, abajo: a2 - b2 }
          : { arriba: a2 - b2, abajo: b2 };
  if (tipo === "medianera") return redondear({ ...centradas, ...pegada(lado) });
  if (tipo === "esquina") {
    return redondear({
      ...centradas,
      ...pegada(esquina[0] === "s" ? "arriba" : "abajo"),
      ...pegada(esquina[1] === "i" ? "izquierda" : "derecha"),
    });
  }
  return redondear(centradas);
}

/** Al décimo de milímetro: lo que se tipea en metros no deja colas. */
const alDecimo = (n: number) => Math.round(n * 10000) / 10000;
const redondear = (c: Pick<Base, LadoDeBase>): Pick<Base, LadoDeBase> => ({
  izquierda: alDecimo(c.izquierda),
  derecha: alDecimo(c.derecha),
  arriba: alDecimo(c.arriba),
  abajo: alDecimo(c.abajo),
});

/**
 * Cambiar A1 o A2 sin perder el tipo: la que estaba centrada sigue centrada,
 * la de medianera sigue al ras de su lado. La corrida reparte la diferencia
 * por mitades.
 */
export function conLados(
  base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">,
  a1: number,
  a2: number
): Pick<Base, LadoDeBase> {
  const c = cotasDe(base);
  const da1 = (a1 - (c.izquierda + c.derecha)) / 2;
  const da2 = (a2 - (c.arriba + c.abajo)) / 2;
  const estirada = {
    izquierda: c.izquierda + da1,
    derecha: c.derecha + da1,
    arriba: c.arriba + da2,
    abajo: c.abajo + da2,
  };
  return alRas(estirada, ladosAlRas(base), base.troncoAncho / 2, base.troncoProfundidad / 2);
}

/**
 * Cambiar una cota del eje a un borde sin cambiar A1 ni A2 (pedido del
 * usuario, 29/12/2026: "A1 y A2 son números que cuando se cargan quedan
 * fijos"): la cota opuesta toma lo que falta. Así se corre la columna dentro
 * de la base —arriba 1,00 con A2 2,40 deja abajo 1,40—. Ninguna de las dos
 * queda por debajo de medio tronco: a lo sumo, al ras.
 */
export function conCota(
  base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">,
  lado: LadoDeBase,
  valor: number
): Pick<Base, LadoDeBase> {
  const c = cotasDe(base);
  const horizontal = lado === "izquierda" || lado === "derecha";
  const opuesto: LadoDeBase = horizontal
    ? lado === "izquierda" ? "derecha" : "izquierda"
    : lado === "arriba" ? "abajo" : "arriba";
  const total = horizontal ? c.izquierda + c.derecha : c.arriba + c.abajo;
  const medio = (horizontal ? base.troncoAncho : base.troncoProfundidad) / 2;
  const cota = Math.min(Math.max(valor, medio), total - medio);
  return redondear({ ...c, [lado]: cota, [opuesto]: total - cota });
}

/**
 * Iguala las dos cotas de un sentido —izquierda y derecha (A1) o arriba y
 * abajo (A2)—: la columna queda al centro en ese sentido, sin cambiar la
 * medida de la base (pedido del usuario, 29/12/2026: "un botón central entre
 * los formularios que permita igualar las medidas").
 */
export function igualarCotas(
  base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">,
  sentido: "a1" | "a2"
): Pick<Base, LadoDeBase> {
  const c = cotasDe(base);
  if (sentido === "a1") {
    const mitad = (c.izquierda + c.derecha) / 2;
    return redondear({ ...c, izquierda: mitad, derecha: mitad });
  }
  const mitad = (c.arriba + c.abajo) / 2;
  return redondear({ ...c, arriba: mitad, abajo: mitad });
}

/**
 * El tronco arriba, en metros alrededor del eje y sin girar: de `u0` a `u1`
 * en el sentido de A1 y de `v0` a `v1` en el de A2. Sin cuña es el mismo de
 * abajo. En cuña se angosta hacia el eje, salvo del lado al ras de la
 * medianera, que sigue a plomo: ahí la cara del tronco es la medianera.
 */
export function troncoDeArriba(
  base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad" | "troncoAnchoArriba" | "troncoProfundidadArriba">
) {
  const b1 = base.troncoAncho / 2;
  const b2 = base.troncoProfundidad / 2;
  const ancho = Math.min(base.troncoAnchoArriba ?? base.troncoAncho, base.troncoAncho);
  const profundidad = Math.min(base.troncoProfundidadArriba ?? base.troncoProfundidad, base.troncoProfundidad);
  const ras = ladosAlRas(base);
  const [u0, u1] = ras.includes("izquierda")
    ? [-b1, -b1 + ancho]
    : ras.includes("derecha")
      ? [b1 - ancho, b1]
      : [-ancho / 2, ancho / 2];
  const [v0, v1] = ras.includes("arriba")
    ? [-b2, -b2 + profundidad]
    : ras.includes("abajo")
      ? [b2 - profundidad, b2]
      : [-profundidad / 2, profundidad / 2];
  return { u0, u1, v0, v1, ancho, profundidad, enCuna: ancho < base.troncoAncho - RAS || profundidad < base.troncoProfundidad - RAS };
}

// ---- Las cuentas ------------------------------------------------------------

/** Un pedazo de la base como prisma, para el 3D: su huella en el plano, en
 *  píxeles, y entre qué alturas va, en metros sobre el nivel de fundación.
 *  `techo`, cuando está, es la altura de arriba en cada punto de la huella:
 *  la de una cara de la pirámide, inclinada; `hasta` es la más alta. */
export type PiezaDeBase = {
  huella: Punto[];
  desde: number;
  hasta: number;
  techo?: number[];
};

export type CalculoDeBase = {
  /** A1 × A2, en metros. */
  a1: number;
  a2: number;
  /** Las esquinas de la base en el plano: superior izquierda, superior
   *  derecha, inferior derecha, inferior izquierda (sin girar). */
  contorno: Punto[];
  /** Las del tronco abajo, en la punta de la pirámide, en el mismo orden. */
  tronco: Punto[];
  /** Las del tronco arriba, donde apoya la viga: las mismas si no es en cuña. */
  troncoArriba: Punto[];
  /** En cuña, las aristas del tronco en planta: de cada esquina de abajo a la
   *  de arriba. Las que quedan a plomo no van. */
  aristasDelTronco: [Punto, Punto][];
  /** El tronco arriba, en metros. */
  troncoAnchoArriba: number;
  troncoProfundidadArriba: number;
  /** Las aristas de la pirámide en planta: de cada esquina de la base a la
   *  del tronco. Las que quedan a plomo, del lado de la medianera, no van. */
  aristas: [Punto, Punto][];
  /** Del eje a cada borde, ya con el mínimo del tronco. */
  cotas: Record<LadoDeBase, number>;
  ras: LadoDeBase[];
  /** Hasta dónde sube el tronco, en metros sobre el nivel de fundación. */
  troncoHasta: number;
  /** Cuánto mide el tronco de alto: de D al fondo de la viga. */
  alturaDeTronco: number;
  /** Los m³ del talón y la pirámide. */
  hormigonBase: number;
  hormigonTronco: number;
  /** Base y tronco: lo que va a la tarea de la base. */
  hormigon: number;
  /** A1 × A2: la superficie de la limpieza. */
  superficie: number;
  hormigonLimpieza: number;
  piezas: PiezaDeBase[];
  /** La limpieza, aparte: va de otro color y con su tarea. */
  limpieza: PiezaDeBase | null;
  avisos: string[];
};

/**
 * Las cuentas de una base: dónde va cada cosa y cuánto hormigón lleva.
 *
 * El hormigón de la pirámide es el de un **prismatoide** —dos rectángulos de
 * lados paralelos, uno arriba del otro—, que es exacto con la fórmula de
 * siempre: h/6 · (abajo + arriba + 4 · el del medio). Que el tronco esté
 * corrido no cambia nada: el rectángulo del medio mide lo mismo.
 *
 * `troncoHasta` es hasta dónde llega el tronco, en metros sobre el nivel de
 * fundación: el fondo de la viga que tiene encima (`troncosHasta`).
 */
export function calcularBase(base: Base, mpp: number, troncoHasta: number): CalculoDeBase {
  const cotas = cotasDe(base);
  const b1 = base.troncoAncho / 2;
  const b2 = base.troncoProfundidad / 2;
  const a1 = cotas.izquierda + cotas.derecha;
  const a2 = cotas.arriba + cotas.abajo;
  const D = Math.max(0, base.altura);
  const T = Math.min(Math.max(0, base.talon), D);
  const h = D - T;

  const angulo = (base.giro * Math.PI) / 180;
  const cos = Math.cos(angulo);
  const sen = Math.sin(angulo);
  /** De metros alrededor del eje, sin girar, al plano. */
  const aPlano = (u: number, v: number): Punto => ({
    x: base.p.x + (u * cos - v * sen) / mpp,
    y: base.p.y + (u * sen + v * cos) / mpp,
  });

  const si = aPlano(-cotas.izquierda, -cotas.arriba);
  const sd = aPlano(cotas.derecha, -cotas.arriba);
  const id = aPlano(cotas.derecha, cotas.abajo);
  const ii = aPlano(-cotas.izquierda, cotas.abajo);
  const tsi = aPlano(-b1, -b2);
  const tsd = aPlano(b1, -b2);
  const tid = aPlano(b1, b2);
  const tii = aPlano(-b1, b2);
  const contorno = [si, sd, id, ii];
  const tronco = [tsi, tsd, tid, tii];
  const sup = troncoDeArriba(base);
  const troncoArriba = [aPlano(sup.u0, sup.v0), aPlano(sup.u1, sup.v0), aPlano(sup.u1, sup.v1), aPlano(sup.u0, sup.v1)];

  const cerca = (p: Punto, q: Punto) => Math.hypot(p.x - q.x, p.y - q.y) * mpp < RAS;
  const aristas = ([
    [si, tsi],
    [sd, tsd],
    [id, tid],
    [ii, tii],
  ] as [Punto, Punto][]).filter(([p, q]) => !cerca(p, q));
  const aristasDelTronco = tronco
    .map((p, i) => [p, troncoArriba[i]] as [Punto, Punto])
    .filter(([p, q]) => !cerca(p, q));

  const piezas: PiezaDeBase[] = [];
  /**
   * Las caras inclinadas entre un rectángulo de abajo, a la altura `z0`, y
   * uno más chico de arriba, a la `z1`: cada una es el trapecio entre los dos
   * bordes, en planta, con la tapa inclinada; las cuatro esquinas están en un
   * plano. Del lado a plomo el trapecio no tiene ancho y no va. Lo del medio
   * —el rectángulo de arriba, de `z0` a `z1`— lo pone quien llama.
   */
  const caras = (abajo: Punto[], arriba: Punto[], z0: number, z1: number) => {
    const [a0, a1_, a2_, a3] = abajo;
    const [b0, b1_, b2_, b3] = arriba;
    const lista: [Punto, Punto, Punto, Punto][] = [
      [a0, a1_, b1_, b0],
      [a1_, a2_, b2_, b1_],
      [a2_, a3, b3, b2_],
      [a3, a0, b0, b3],
    ];
    for (const cara of lista) {
      const huella: Punto[] = [];
      const techo: number[] = [];
      cara.forEach((q, i) => {
        if (huella.some((r) => cerca(r, q))) return;
        huella.push(q);
        techo.push(i < 2 ? z0 : z1);
      });
      if (huella.length < 3 || areaDe(huella) * mpp * mpp < 1e-6) continue;
      piezas.push({ huella, desde: z0, hasta: z1, techo });
    }
  };

  if (T > RAS) piezas.push({ huella: contorno, desde: 0, hasta: T });
  if (h > RAS) {
    // La pirámide: lo de encima del tronco y las caras del borde de la base,
    // a la altura del talón, al del tronco, a la de la punta. Del lado al
    // ras, esa cara va a plomo.
    piezas.push({ huella: tronco, desde: T, hasta: D });
    caras(contorno, tronco, T, D);
  }
  const tope = Math.max(D, troncoHasta);
  const alturaDeTronco = tope - D;
  if (alturaDeTronco > RAS) {
    // El tronco: en cuña, lo mismo que la pirámide, de D al fondo de la viga.
    piezas.push({ huella: troncoArriba, desde: D, hasta: tope });
    caras(tronco, troncoArriba, D, tope);
  }

  const abajo = a1 * a2;
  const arriba = base.troncoAncho * base.troncoProfundidad;
  const medio = ((a1 + base.troncoAncho) / 2) * ((a2 + base.troncoProfundidad) / 2);
  const hormigonBase = abajo * T + (h / 6) * (abajo + arriba + 4 * medio);
  // El tronco en cuña también es un prismatoide; sin cuña da B1 · B2 · alto.
  const arribaDelTronco = sup.ancho * sup.profundidad;
  const medioDelTronco = ((base.troncoAncho + sup.ancho) / 2) * ((base.troncoProfundidad + sup.profundidad) / 2);
  const hormigonTronco = (alturaDeTronco / 6) * (arriba + arribaDelTronco + 4 * medioDelTronco);
  const espesor = Math.max(0, base.limpieza);

  const avisos: string[] = [];
  if (base.talon > base.altura) avisos.push("El talón es más alto que la base: se toma la base entera como talón.");
  if (
    (base.troncoAnchoArriba ?? 0) > base.troncoAncho + RAS ||
    (base.troncoProfundidadArriba ?? 0) > base.troncoProfundidad + RAS
  ) {
    avisos.push("El tronco no puede ser más ancho arriba que abajo: se toma el de abajo.");
  }
  if (troncoHasta < D - RAS) {
    avisos.push("El tronco termina más abajo que la punta de la base: no tiene alto.");
  }

  return {
    a1,
    a2,
    contorno,
    tronco,
    troncoArriba,
    aristasDelTronco,
    troncoAnchoArriba: sup.ancho,
    troncoProfundidadArriba: sup.profundidad,
    aristas,
    cotas,
    ras: ladosAlRas(base),
    troncoHasta: tope,
    alturaDeTronco,
    hormigonBase,
    hormigonTronco,
    hormigon: hormigonBase + hormigonTronco,
    superficie: abajo,
    hormigonLimpieza: abajo * espesor,
    piezas,
    limpieza: espesor > RAS ? { huella: contorno, desde: -espesor, hasta: 0 } : null,
    avisos,
  };
}

const areaDe = (puntos: Punto[]) => {
  let s = 0;
  for (let i = 0; i < puntos.length; i++) {
    const p = puntos[i];
    const q = puntos[(i + 1) % puntos.length];
    s += p.x * q.y - q.x * p.y;
  }
  return Math.abs(s) / 2;
};

/**
 * Cambiar el tronco sin despegar la base de su medianera: si un lado estaba
 * al ras, sigue al ras del tronco nuevo; A1 y A2 no cambian.
 */
export function conTronco(
  base: Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad">,
  troncoAncho: number,
  troncoProfundidad: number
): Pick<Base, LadoDeBase | "troncoAncho" | "troncoProfundidad"> {
  const c = cotasDe(base);
  return {
    ...base,
    troncoAncho,
    troncoProfundidad,
    ...alRas(c, ladosAlRas(base), troncoAncho / 2, troncoProfundidad / 2),
  };
}

/** Las cotas con los lados `ras` pegados al tronco —medio tronco del eje— y
 *  el de enfrente con lo que sobra, sin cambiar A1 ni A2. */
function alRas(
  c: Pick<Base, LadoDeBase>,
  ras: LadoDeBase[],
  b1: number,
  b2: number
): Pick<Base, LadoDeBase> {
  const a1 = c.izquierda + c.derecha;
  const a2 = c.arriba + c.abajo;
  const r = { ...c };
  if (ras.includes("izquierda")) Object.assign(r, { izquierda: b1, derecha: a1 - b1 });
  else if (ras.includes("derecha")) Object.assign(r, { izquierda: a1 - b1, derecha: b1 });
  if (ras.includes("arriba")) Object.assign(r, { arriba: b2, abajo: a2 - b2 });
  else if (ras.includes("abajo")) Object.assign(r, { arriba: a2 - b2, abajo: b2 });
  return redondear(r);
}

/** Un largo en centímetros, sin decimales si no hacen falta: 117,5. */
export const enCentimetros = (m: number) =>
  (Math.round(m * 1000) / 10).toLocaleString("es-AR", { maximumFractionDigits: 1 });

/**
 * El rótulo de la base, como en la planilla del plano:
 *
 *   B1
 *   A1/A2: 190/100
 *   D: 70 / T: 30
 *   B1/B2: 25/45
 *   B1/B2 sup.: 20/40  sólo si el tronco es en cuña: arriba
 *   C1/C2: 20/40     sólo si tiene una columna encima
 */
export function rotuloDeBase(base: Base, calculo: CalculoDeBase, columna: { ancho: number; profundidad: number } | null): string[] {
  const c = enCentimetros;
  return [
    base.nombre,
    `A1/A2: ${c(calculo.a1)}/${c(calculo.a2)}`,
    `D: ${c(base.altura)} / T: ${c(Math.min(base.talon, base.altura))}`,
    `B1/B2: ${c(base.troncoAncho)}/${c(base.troncoProfundidad)}`,
    ...(calculo.troncoAnchoArriba < base.troncoAncho - RAS || calculo.troncoProfundidadArriba < base.troncoProfundidad - RAS
      ? [`B1/B2 sup.: ${c(calculo.troncoAnchoArriba)}/${c(calculo.troncoProfundidadArriba)}`]
      : []),
    ...(columna ? [`C1/C2: ${c(columna.ancho)}/${c(columna.profundidad)}`] : []),
  ];
}

// ---- Leer lo guardado -------------------------------------------------------

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const positivo = (v: unknown, siNo: number) => {
  const n = numero(v);
  return n !== null && n > 0 ? n : siNo;
};

export function leerBases(valor: unknown): Base[] {
  if (!Array.isArray(valor)) return [];
  const bases: Base[] = [];
  for (const b of valor) {
    if (typeof b !== "object" || b === null) continue;
    const r = b as Record<string, unknown>;
    const p = r.p as Record<string, unknown> | null;
    const x = numero(p?.x);
    const y = numero(p?.y);
    if (typeof r.id !== "string" || x === null || y === null) continue;
    const talon = numero(r.talon);
    const limpieza = numero(r.limpieza);
    const anchoArriba = numero(r.troncoAnchoArriba);
    const profundidadArriba = numero(r.troncoProfundidadArriba);
    bases.push({
      id: r.id,
      nombre: typeof r.nombre === "string" ? r.nombre : "",
      p: { x, y },
      giro: numero(r.giro) ?? 0,
      izquierda: positivo(r.izquierda, BASE_INICIAL.izquierda),
      derecha: positivo(r.derecha, BASE_INICIAL.derecha),
      arriba: positivo(r.arriba, BASE_INICIAL.arriba),
      abajo: positivo(r.abajo, BASE_INICIAL.abajo),
      troncoAncho: positivo(r.troncoAncho, BASE_INICIAL.troncoAncho),
      troncoProfundidad: positivo(r.troncoProfundidad, BASE_INICIAL.troncoProfundidad),
      troncoAnchoArriba: anchoArriba !== null && anchoArriba > 0 ? anchoArriba : null,
      troncoProfundidadArriba: profundidadArriba !== null && profundidadArriba > 0 ? profundidadArriba : null,
      troncoNivel: numero(r.troncoNivel),
      altura: positivo(r.altura, BASE_INICIAL.altura),
      talon: talon !== null && talon >= 0 ? talon : BASE_INICIAL.talon,
      limpieza: limpieza !== null && limpieza >= 0 ? limpieza : BASE_INICIAL.limpieza,
      tarea: typeof r.tarea === "string" && r.tarea !== "" ? r.tarea : null,
      tareaLimpieza: typeof r.tareaLimpieza === "string" && r.tareaLimpieza !== "" ? r.tareaLimpieza : null,
    });
  }
  return bases;
}
