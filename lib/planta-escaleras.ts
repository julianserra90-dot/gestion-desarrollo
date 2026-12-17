/**
 * Las escaleras de hormigón de una planta (pedido del usuario, 17/12/2026:
 * "la parte de la escalera para armarla me gustaría detallar altura de
 * alzada y altura de pedada, descanso y ver si en los bordes de los escalones
 * agregar ángulos L de nariz para que no se rompa").
 *
 * Elegido con el usuario: recta, en L y en U; **la app calcula los
 * escalones**: se pone la pedada y la alzada máxima, y con la altura a salvar
 * —la de piso a piso— sale cuántas alzadas hacen falta y cuánto mide cada
 * una. Al cómputo pasan el hormigón (m³) y el ángulo de nariz (ml).
 *
 * Como el resto de la estructura, es la escalera **de arriba** de la planta:
 * arranca en su piso terminado (0,00) y llega al del piso de arriba.
 *
 * La losa rampa se dibuja y se computa escalón por escalón: cada uno es un
 * prisma de su pedada, de la cara de arriba del escalón hasta el fondo de la
 * losa inclinada, que corre a la garganta (medida en perpendicular) por
 * debajo de los rincones de los escalones. Es exactamente el hormigón de la
 * losa inclinada más el triángulo del escalón —la cuenta de siempre,
 * pedada × (alzada / 2 + garganta / cos α)— y el 3D lo muestra con el fondo
 * liso. El descanso es una losa de su propio espesor; donde la rampa que
 * llega lo encuentra, el fondo de la rampa sigue de largo por debajo hasta
 * cruzarse con el del descanso, como se hormigona.
 *
 * Sin base de datos: vive en el dibujo de la planta (`Dibujo.escaleras`).
 */

// Sólo tipos: `planta-dibujo` importa este archivo.
import type { Punto } from "@/lib/planta-dibujo";

export type FormaDeEscalera = "recta" | "L" | "U";

export const FORMAS_DE_ESCALERA: { valor: FormaDeEscalera; nombre: string }[] = [
  { valor: "recta", nombre: "Recta" },
  { valor: "L", nombre: "En L" },
  { valor: "U", nombre: "En U" },
];

/** Para qué lado dobla el segundo tramo, mirando hacia donde se sube. */
export type Vuelta = "derecha" | "izquierda";

export type Escalera = {
  id: string;
  /** E1, E2: como se la nombra en la planilla. */
  nombre: string;
  forma: FormaDeEscalera;
  /** El medio del borde del primer escalón, donde se arranca a subir. En
   *  píxeles del plano, como todo lo dibujado. */
  p: Punto;
  /** Hacia dónde sube el primer tramo, en grados: 0 hacia la derecha del
   *  plano y, con la y hacia abajo, en el sentido del reloj. */
  giro: number;
  vuelta: Vuelta;
  /** El ancho de cada tramo, en metros. */
  ancho: number;
  /** La pedada (huella) de cada escalón, en metros. */
  pedada: number;
  /** La alzada (contrahuella) más alta que se acepta: las que salen son
   *  iguales y no la pasan. */
  alzadaMaxima: number;
  /** Lo que sube, en metros. Null: de piso terminado a piso terminado, lo
   *  del piso de la obra. */
  altura: number | null;
  /** Cuántas alzadas tiene el primer tramo, hasta el descanso. Null: la
   *  mitad, redondeada para arriba. */
  primerTramo: number | null;
  /** El largo del descanso en el sentido en que se sube, en metros. En la
   *  recta, 0 es sin descanso; en la L el descanso es un cuadrado del ancho
   *  del tramo y esto no se usa. */
  descanso: number;
  /** En la U, lo que queda entre los dos tramos, en metros. */
  ojo: number;
  /** La garganta: el espesor de la losa rampa, medido en perpendicular. */
  espesor: number;
  /** El espesor de la losa del descanso, que puede no ser el de la rampa. */
  espesorDescanso: number;
  /** Si lleva un ángulo L en el borde de cada escalón. */
  nariz: boolean;
  /** El perfil del ángulo, como lo pide el herrero. */
  perfilNariz: string;
  /** La tarea del hormigón (m³; también puede ser m² de proyección). */
  tarea: string | null;
  /** La tarea del ángulo de nariz (ml, o por unidad). */
  tareaNariz: string | null;
};

/** Con qué arranca una escalera: el mínimo del Código de Edificación de la
 *  Ciudad (lib/parametros-edificacion.ts) y lo de todos los días. */
export const ESCALERA_INICIAL = {
  forma: "U" as FormaDeEscalera,
  vuelta: "derecha" as Vuelta,
  ancho: 1.2,
  pedada: 0.28,
  alzadaMaxima: 0.18,
  descanso: 1.2,
  ojo: 0.1,
  espesor: 0.12,
  espesorDescanso: 0.12,
  nariz: true,
  perfilNariz: 'L 1 1/4" × 1/8"',
};

/** Lo que pide el Código de Edificación para una escalera principal. */
export const CODIGO = { anchoMinimo: 1.2, pedadaMinima: 0.26, alzadaMaxima: 0.18 };

/** El paso cómodo: dos alzadas y una pedada entre 60 y 65 cm (Blondel). */
export const BLONDEL = { desde: 0.6, hasta: 0.65 };

/** Una escalera nueva con el nombre que sigue: E1, E2… */
export function escaleraNueva(
  escaleras: Escalera[],
  p: Punto,
  giro: number,
  molde: Partial<Escalera> = {}
): Escalera {
  return {
    ...ESCALERA_INICIAL,
    altura: null,
    primerTramo: null,
    tarea: null,
    tareaNariz: null,
    ...molde,
    id: crypto.randomUUID(),
    nombre: molde.nombre?.trim() || proximoNombre(escaleras),
    p,
    giro,
  };
}

export function proximoNombre(escaleras: Escalera[]): string {
  const usados = new Set(escaleras.map((e) => e.nombre.trim().toUpperCase()));
  let n = 1;
  while (usados.has(`E${n}`)) n += 1;
  return `E${n}`;
}

// ---- Las cuentas ------------------------------------------------------------

/** Un escalón —o un descanso— como prisma: su huella en el plano, en
 *  píxeles, y entre qué alturas va, en metros sobre el piso terminado.
 *  `fondo`, cuando está, es la altura del fondo en cada punto de la huella:
 *  el de un escalón sigue la losa rampa, inclinado; `desde` es el más bajo. */
export type PiezaDeEscalera = {
  huella: Punto[];
  desde: number;
  hasta: number;
  fondo?: number[];
  descanso: boolean;
};

/** El borde de un escalón, donde va el ángulo de nariz. */
/** `adentro`: hacia dónde queda el escalón, en el plano (un vector de largo 1). */
export type Nariz = { a: Punto; b: Punto; nivel: number; adentro: Punto };

export type CalculoDeEscalera = {
  /** Lo que sube, y de dónde salió. */
  altura: number;
  deDonde: "escalera" | "piso" | "planta";
  /** Cuántas alzadas, y lo que mide cada una. */
  alzadas: number;
  alzada: number;
  /** Las alzadas de cada tramo, y sus pedadas (una menos: la última llega
   *  al descanso o al piso). */
  tramos: { alzadas: number; pedadas: number; largo: number }[];
  /** 2 alzadas + 1 pedada. */
  paso: number;
  avisos: string[];
  /** Las piezas: los escalones de cada tramo y los descansos. */
  piezas: PiezaDeEscalera[];
  /** Los contornos de cada tramo y cada descanso, para dibujar. */
  contornos: { puntos: Punto[]; descanso: boolean }[];
  /** La pedada entera de cada escalón, para dibujar: una pieza puede ser
   *  sólo un pedazo, donde el fondo de la rampa se quiebra. */
  escalones: Punto[][];
  /** Las esquinas del perímetro de toda la escalera: de ahí se la agarra
   *  para llevarla contra un muro o una columna. */
  vertices: Punto[];
  /** La línea de huella, del arranque a la llegada: por donde se sube. */
  huella: Punto[];
  narices: Nariz[];
  /** Metros de ángulo: los bordes de todos los escalones y del descanso. */
  metrosDeNariz: number;
  /** m² en planta: tramos y descansos. */
  proyeccion: number;
  /** m³ de hormigón. */
  hormigon: number;
};

/**
 * Las esquinas del contorno que forman unos rectángulos a escuadra puestos
 * uno al lado del otro. Alrededor de cada esquina de un rectángulo se suma lo
 * que ocupan todos: un cuarto o tres cuartos de vuelta es una esquina del
 * conjunto; media vuelta, un lado que sigue derecho, y la vuelta entera, un
 * punto de adentro.
 */
function esquinasDelPerimetro(rectangulos: { u: number; v: number }[][]): { u: number; v: number }[] {
  const CERCA = 1e-6;
  const cajas = rectangulos
    .map((r) => ({
      u0: Math.min(...r.map((q) => q.u)),
      u1: Math.max(...r.map((q) => q.u)),
      v0: Math.min(...r.map((q) => q.v)),
      v1: Math.max(...r.map((q) => q.v)),
    }))
    .filter((c) => c.u1 - c.u0 > CERCA && c.v1 - c.v0 > CERCA);
  const esquinas: { u: number; v: number }[] = [];
  for (const q of cajas.flatMap((c) => [
    { u: c.u0, v: c.v0 },
    { u: c.u1, v: c.v0 },
    { u: c.u1, v: c.v1 },
    { u: c.u0, v: c.v1 },
  ])) {
    if (esquinas.some((e) => Math.abs(e.u - q.u) < CERCA && Math.abs(e.v - q.v) < CERCA)) continue;
    let cuartos = 0;
    for (const du of [-2 * CERCA, 2 * CERCA]) {
      for (const dv of [-2 * CERCA, 2 * CERCA]) {
        const u = q.u + du;
        const v = q.v + dv;
        if (cajas.some((c) => u > c.u0 && u < c.u1 && v > c.v0 && v < c.v1)) cuartos++;
      }
    }
    if (cuartos % 2 === 1) esquinas.push(q);
  }
  return esquinas;
}

const area = (puntos: Punto[]) => {
  let s = 0;
  for (let i = 0; i < puntos.length; i++) {
    const p = puntos[i];
    const q = puntos[(i + 1) % puntos.length];
    s += p.x * q.y - q.x * p.y;
  }
  return Math.abs(s) / 2;
};

/**
 * Lo que sube la escalera: la suya, la de piso a piso del piso de la obra o,
 * si la planta no es de ningún piso, la de la planta (de piso a techo, que se
 * queda corta: se avisa).
 */
export function alturaDeEscalera(
  escalera: Pick<Escalera, "altura">,
  pisoAPiso: number | null,
  alturaDePlanta: number
): { altura: number; deDonde: CalculoDeEscalera["deDonde"] } {
  if (escalera.altura !== null && escalera.altura > 0) return { altura: escalera.altura, deDonde: "escalera" };
  if (pisoAPiso !== null && pisoAPiso > 0) return { altura: pisoAPiso, deDonde: "piso" };
  return { altura: Math.max(0, alturaDePlanta), deDonde: "planta" };
}

/**
 * Todo lo de una escalera: cuántos escalones, cómo quedan, cuánto hormigón y
 * cuánto ángulo. `mpp` son los metros por píxel del plano. Null si no se
 * puede armar (sin escala, sin altura o con medidas en cero).
 */
export function calcularEscalera(
  escalera: Escalera,
  mpp: number | null,
  pisoAPiso: number | null,
  alturaDePlanta: number
): CalculoDeEscalera | null {
  if (mpp === null || !(mpp > 0)) return null;
  const { ancho: w, pedada: p, alzadaMaxima, espesor, espesorDescanso: eD, forma, ojo } = escalera;
  if (!(w > 0) || !(p > 0) || !(alzadaMaxima > 0)) return null;
  const { altura: H, deDonde } = alturaDeEscalera(escalera, pisoAPiso, alturaDePlanta);
  if (!(H > 0)) return null;

  const n = Math.max(1, Math.ceil(H / alzadaMaxima - 1e-9));
  const a = H / n;
  const avisos: string[] = [];

  // El reparto entre los tramos. La recta sin descanso es uno solo.
  const conDescanso = n >= 2 && (forma !== "recta" || escalera.descanso > 0);
  const n1 = conDescanso
    ? Math.min(n - 1, Math.max(1, Math.round(escalera.primerTramo ?? Math.ceil(n / 2))))
    : n;
  const n2 = n - n1;
  const L1 = (n1 - 1) * p;
  const L2 = Math.max(0, n2 - 1) * p;
  const H1 = n1 * a;

  // La garganta en vertical: la losa inclinada medida a plomo.
  const enVertical = espesor * Math.sqrt(1 + (a / p) ** 2);

  // Todo se arma en metros, en un sistema propio: u hacia donde sube el
  // primer tramo, v a su derecha. Después se lleva al plano.
  type Local = { u: number; v: number };
  const piezasL: { huella: Local[]; desde: number; hasta: number; fondo?: number[]; descanso: boolean }[] = [];
  /** Cuánto sube el fondo de la rampa por cada metro que avanza. */
  const pendiente = a / p;
  const contornosL: { puntos: Local[]; descanso: boolean }[] = [];
  const escalonesL: Local[][] = [];
  const naricesL: { a: Local; b: Local; nivel: number; adentro: Local }[] = [];

  const rect = (u0: number, u1: number, v0: number, v1: number): Local[] => [
    { u: u0, v: v0 },
    { u: u1, v: v0 },
    { u: u1, v: v1 },
    { u: u0, v: v1 },
  ];

  /**
   * Un tramo: arranca en `o` —una esquina de su primer escalón—, sube hacia
   * `e` y tiene el ancho hacia `q`. `z0` es el nivel de donde arranca y
   * `base` lo más bajo que llega su fondo: el piso, o el fondo del descanso.
   */
  const tramo = (o: Local, e: Local, q: Local, alzadas: number, z0: number, base: number) => {
    const pedadas = alzadas - 1;
    const en = (s: number, t: number): Local => ({ u: o.u + e.u * s + q.u * t, v: o.v + e.v * s + q.v * t });
    if (pedadas > 0) {
      contornosL.push({ puntos: [en(0, 0), en(pedadas * p, 0), en(pedadas * p, w), en(0, w)], descanso: false });
    }
    // El fondo de la losa rampa: la garganta por debajo de la línea de los
    // rincones, que pasa por (0, z0) y sube una alzada por pedada.
    const fondoEn = (s: number) => z0 + s * pendiente - enVertical;
    for (let k = 0; k < pedadas; k++) {
      const hasta = z0 + (k + 1) * a;
      escalonesL.push([en(k * p, 0), en((k + 1) * p, 0), en((k + 1) * p, w), en(k * p, w)]);
      rebanada(en, k * p, (k + 1) * p, hasta, fondoEn, base);
      naricesL.push({ a: en(k * p, 0), b: en(k * p, w), nivel: hasta, adentro: e });
    }
    return { en, fondoEn };
  };

  /**
   * Un pedazo del tramo, de `s0` a `s1` a lo largo: de `hasta` para abajo
   * hasta el fondo inclinado, cortado en `base` —el piso, o el fondo del
   * descanso—. Donde el fondo cruza la base se parte en dos: un pedazo
   * plano y uno inclinado.
   */
  const rebanada = (
    en: (s: number, t: number) => Local,
    s0: number,
    s1: number,
    hasta: number,
    fondoEn: (s: number) => number,
    base: number
  ) => {
    const pedazo = (desdeS: number, hastaS: number) => {
      if (!(hastaS - desdeS > 1e-9)) return;
      const f0 = Math.max(base, fondoEn(desdeS));
      const f1 = Math.max(base, fondoEn(hastaS));
      if (!(hasta - Math.min(f0, f1) > 1e-9)) return;
      const huella = [en(desdeS, 0), en(hastaS, 0), en(hastaS, w), en(desdeS, w)];
      const plano = Math.abs(f1 - f0) < 1e-9;
      piezasL.push({
        huella,
        desde: Math.min(f0, f1),
        hasta,
        ...(plano ? {} : { fondo: [f0, f1, f1, f0] }),
        descanso: false,
      });
    };
    const b0 = fondoEn(s0);
    const b1 = fondoEn(s1);
    if ((b0 - base) * (b1 - base) < 0) {
      const corte = s0 + ((base - b0) / (b1 - b0)) * (s1 - s0);
      pedazo(s0, corte);
      pedazo(corte, s1);
    } else {
      pedazo(s0, s1);
    }
  };

  const izquierda = escalera.vuelta === "izquierda";
  let huellaL: Local[] = [];

  const primero = tramo({ u: 0, v: -w / 2 }, { u: 1, v: 0 }, { u: 0, v: 1 }, n1, 0, 0);

  if (!conDescanso) {
    huellaL = [
      { u: 0, v: 0 },
      { u: L1, v: 0 },
    ];
  } else {
    // El descanso, una losa de su espesor, y el borde por donde se llega a
    // él, con su nariz. Donde la rampa del primer tramo lo encuentra, su
    // fondo sigue de largo por debajo del descanso hasta cruzarse con el de
    // él: la cuña que queda colgada, de `fondo` metros de profundidad como
    // mucho —lo que el descanso tiene en el sentido en que se sube—.
    const fondoDelDescanso = H1 - eD;
    const descanso = (puntos: Local[], fondo: number) => {
      contornosL.push({ puntos, descanso: true });
      piezasL.push({ huella: puntos, desde: fondoDelDescanso, hasta: H1, descanso: true });
      const cruce = (fondoDelDescanso + enVertical) / pendiente;
      const hastaS = Math.min(cruce, L1 + fondo);
      if (hastaS > L1 + 1e-9) rebanada(primero.en, L1, hastaS, fondoDelDescanso, primero.fondoEn, 0);
    };
    naricesL.push({ a: { u: L1, v: -w / 2 }, b: { u: L1, v: w / 2 }, nivel: H1, adentro: { u: 1, v: 0 } });

    if (forma === "recta") {
      const D = escalera.descanso;
      descanso(rect(L1, L1 + D, -w / 2, w / 2), D);
      tramo({ u: L1 + D, v: -w / 2 }, { u: 1, v: 0 }, { u: 0, v: 1 }, n2, H1, fondoDelDescanso);
      huellaL = [
        { u: 0, v: 0 },
        { u: L1 + D + L2, v: 0 },
      ];
    } else if (forma === "L") {
      // El descanso es un cuadrado del ancho del tramo, y el segundo tramo
      // sale de su costado.
      descanso(rect(L1, L1 + w, -w / 2, w / 2), w);
      tramo({ u: L1 + w, v: w / 2 }, { u: 0, v: 1 }, { u: -1, v: 0 }, n2, H1, fondoDelDescanso);
      huellaL = [
        { u: 0, v: 0 },
        { u: L1 + w / 2, v: 0 },
        { u: L1 + w / 2, v: w / 2 + L2 },
      ];
    } else {
      // En U: el descanso cubre los dos tramos y el ojo, y el segundo baja
      // al lado del primero, en sentido contrario.
      const D = escalera.descanso;
      const o = Math.max(0, ojo);
      descanso(rect(L1, L1 + D, -w / 2, w / 2 + o + w), D);
      tramo({ u: L1, v: w / 2 + o }, { u: -1, v: 0 }, { u: 0, v: 1 }, n2, H1, fondoDelDescanso);
      huellaL = [
        { u: 0, v: 0 },
        { u: L1 + D / 2, v: 0 },
        { u: L1 + D / 2, v: w + o },
        { u: L1 - L2, v: w + o },
      ];
      if (D < w) avisos.push(`El descanso (${cm(D)}) es más corto que el ancho del tramo (${cm(w)}).`);
    }
  }

  // Al plano: girado y, si dobla a la izquierda, espejado de costado.
  const g = (escalera.giro * Math.PI) / 180;
  const d = { x: Math.cos(g), y: Math.sin(g) };
  const r = { x: -d.y, y: d.x };
  const signo = izquierda ? -1 : 1;
  const aPlano = (l: Local): Punto => ({
    x: escalera.p.x + (d.x * l.u + r.x * l.v * signo) / mpp,
    y: escalera.p.y + (d.y * l.u + r.y * l.v * signo) / mpp,
  });
  /** Una dirección, sin correrla ni escalarla. */
  const girar = (l: Local): Punto => ({ x: d.x * l.u + r.x * l.v * signo, y: d.y * l.u + r.y * l.v * signo });

  const piezas = piezasL.map((x) => ({ ...x, huella: x.huella.map(aPlano) }));
  const contornos = contornosL.map((x) => ({ ...x, puntos: x.puntos.map(aPlano) }));
  const narices = escalera.nariz
    ? naricesL.map((x) => ({ a: aPlano(x.a), b: aPlano(x.b), nivel: x.nivel, adentro: girar(x.adentro) }))
    : [];

  const proyeccion = contornosL.reduce((t, c) => t + area(c.puntos.map(({ u, v }) => ({ x: u, y: v }))), 0);
  // Con el fondo inclinado, el alto medio: las huellas son rectángulos y el
  // fondo un plano, así que el promedio de las esquinas es exacto.
  const hormigon = piezasL.reduce((t, x) => {
    const fondo = x.fondo ? x.fondo.reduce((s, z) => s + z, 0) / x.fondo.length : x.desde;
    return t + area(x.huella.map(({ u, v }) => ({ x: u, y: v }))) * Math.max(0, x.hasta - fondo);
  }, 0);

  const paso = 2 * a + p;
  if (paso < BLONDEL.desde - 1e-9 || paso > BLONDEL.hasta + 1e-9) {
    avisos.push(`2 alzadas + 1 pedada da ${cm(paso)}: lo cómodo es entre 60 y 65 cm.`);
  }
  if (p < CODIGO.pedadaMinima - 1e-9) avisos.push(`La pedada es menor que la mínima del Código (${cm(CODIGO.pedadaMinima)}).`);
  if (w < CODIGO.anchoMinimo - 1e-9) avisos.push(`El ancho es menor que el mínimo del Código para una escalera principal (${cm(CODIGO.anchoMinimo)}).`);
  if (deDonde === "planta") {
    avisos.push("La planta no es de ningún piso: se toma su altura de piso a techo. Cargá la altura de la escalera.");
  }

  return {
    altura: H,
    deDonde,
    alzadas: n,
    alzada: a,
    tramos: conDescanso
      ? [
          { alzadas: n1, pedadas: n1 - 1, largo: L1 },
          { alzadas: n2, pedadas: n2 - 1, largo: L2 },
        ]
      : [{ alzadas: n1, pedadas: n1 - 1, largo: L1 }],
    paso,
    avisos,
    piezas,
    contornos,
    escalones: escalonesL.map((x) => x.map(aPlano)),
    vertices: esquinasDelPerimetro(contornosL.map((c) => c.puntos)).map(aPlano),
    huella: huellaL.map(aPlano),
    narices,
    metrosDeNariz: escalera.nariz ? naricesL.length * w : 0,
    proyeccion,
    hormigon,
  };
}

const cm = (m: number) => `${(m * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })} cm`;

// ---- Leer lo guardado -------------------------------------------------------

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const positivo = (v: unknown, siNo: number) => {
  const n = numero(v);
  return n !== null && n > 0 ? n : siNo;
};

export function leerEscaleras(valor: unknown): Escalera[] {
  if (!Array.isArray(valor)) return [];
  const escaleras: Escalera[] = [];
  for (const e of valor) {
    if (typeof e !== "object" || e === null) continue;
    const r = e as Record<string, unknown>;
    const p = r.p as Record<string, unknown> | null;
    const x = numero(p?.x);
    const y = numero(p?.y);
    if (typeof r.id !== "string" || x === null || y === null) continue;
    const altura = numero(r.altura);
    const primerTramo = numero(r.primerTramo);
    const descanso = numero(r.descanso);
    const ojo = numero(r.ojo);
    escaleras.push({
      id: r.id,
      nombre: typeof r.nombre === "string" ? r.nombre : "",
      forma: FORMAS_DE_ESCALERA.find((f) => f.valor === r.forma)?.valor ?? ESCALERA_INICIAL.forma,
      p: { x, y },
      giro: numero(r.giro) ?? 0,
      vuelta: r.vuelta === "izquierda" ? "izquierda" : "derecha",
      ancho: positivo(r.ancho, ESCALERA_INICIAL.ancho),
      pedada: positivo(r.pedada, ESCALERA_INICIAL.pedada),
      alzadaMaxima: positivo(r.alzadaMaxima, ESCALERA_INICIAL.alzadaMaxima),
      altura: altura !== null && altura > 0 ? altura : null,
      primerTramo: primerTramo !== null && primerTramo >= 1 ? Math.round(primerTramo) : null,
      descanso: descanso !== null && descanso >= 0 ? descanso : ESCALERA_INICIAL.descanso,
      ojo: ojo !== null && ojo >= 0 ? ojo : ESCALERA_INICIAL.ojo,
      espesor: positivo(r.espesor, ESCALERA_INICIAL.espesor),
      // Las guardadas antes del 17/12/2026 tenían un solo espesor para todo.
      espesorDescanso: positivo(r.espesorDescanso, positivo(r.espesor, ESCALERA_INICIAL.espesorDescanso)),
      nariz: typeof r.nariz === "boolean" ? r.nariz : ESCALERA_INICIAL.nariz,
      perfilNariz: typeof r.perfilNariz === "string" ? r.perfilNariz : ESCALERA_INICIAL.perfilNariz,
      tarea: typeof r.tarea === "string" && r.tarea !== "" ? r.tarea : null,
      tareaNariz: typeof r.tareaNariz === "string" && r.tareaNariz !== "" ? r.tareaNariz : null,
    });
  }
  return escaleras;
}
