"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState, useTransition } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import ElegirFechas from "@/components/ElegirFechas";
import * as ui from "@/components/ui";
import { type CapaDeVista, useCapasDeVista } from "@/lib/capas-de-vista";
import * as mesa from "@/lib/mesa-tecnica";
import { cantidadEnUnidad } from "@/lib/avance-del-plano";
import { formatMetros, formatNivel } from "@/lib/format";
import type { Campo, CaraEn3D, ClaseDeSolido, Modelo, Solido } from "@/lib/planta-3d";

/** Un piso del edificio, con la planta que le toca. */
export type PisoEn3D = {
  numero: number;
  nombre: string;
  /** El nivel de piso terminado, sobre el ±0,00 de la obra. */
  cota: number;
  /** El id de su planta, o null si no tiene. */
  planta: string | null;
};

/** Una tarea que el dibujo lleva, para marcar su avance. */
export type TareaDeAvance = {
  id: string;
  nombre: string;
  rubro: string;
  /** En qué se cotiza: dice si lo que se suma son m² o m³. */
  unidad: string;
  /** Si está en el cómputo: sin eso no hay con qué pesarla en el avance. */
  enComputo: boolean;
  /** Si es subtarea, el id de su madre: el pastinado va debajo del porcelanato. */
  madre: string | null;
};

/** Una cosa marcada como hecha, en un piso, de una tarea. */
export type MarcaDeAvance = {
  planta: string;
  piso: number;
  objeto: string;
  tarea: string;
  cantidad: number;
  fecha: string;
};

/** Qué se tocó: una cosa del dibujo de una planta, en uno de sus pisos. */
type Elegido = { piso: number; planta: string; objeto: string };

/** Para qué se mira: el edificio, o el avance de una tarea. */
type Vista = "ver" | "avance" | "pintar";

/**
 * Dónde caería un punto de la regla: pegado a una esquina, a un borde, o
 * donde el rayo da en una cara. En metros del modelo: x, y (altura), z.
 */
type Apunte = {
  punto: THREE.Vector3;
  donde: "esquina" | "cruce" | "nivel" | "borde" | "encuentro" | "perpendicular" | "cara";
};

/** Una medida tomada con la regla: queda dibujada hasta borrarla. */
type Medida = { a: THREE.Vector3; b: THREE.Vector3 };

/** Lo que se tocó con el bote de pintura (`lib/planta-pintura.ts`). */
export type PinceladaEn3D =
  | { donde: "cara"; tramo: CaraEn3D["tramo"] }
  | { donde: "cielorraso"; ambienteId: string }
  | { donde: "cajon"; cajonId: string; cara: "fondo" | number };

/**
 * Lo que el bote tiene debajo: qué se pintaría, cómo se lo resalta y, si no se
 * puede, por qué.
 */
type Objetivo = {
  clave: string;
  planta: string;
  pincelada: PinceladaEn3D;
  /** Lo que se resalta, a la altura de un piso. */
  malla: (cota: number) => THREE.Mesh | null;
  bloqueo?: string;
};

/**
 * El edificio levantado, para recorrerlo con el mouse.
 *
 * Cada piso es el modelo de su planta (`lib/planta-3d.ts`) puesto a su cota.
 * La planta se arma una vez y se repite: cuatro pisos tipo son cuatro copias
 * de la misma geometría, cada una a su altura.
 *
 * El visor no decide nada del edificio: los sólidos, las aristas que se ven y
 * los datos de cada cosa vienen hechos del servidor. Acá se dibuja, se gira y
 * se dice qué se tocó.
 *
 * El plano del dibujo (x, y hacia abajo) queda acostado: en three, la x es la
 * misma, la y del plano es la z, y la altura es la y.
 */
export default function Edificio3D({
  modelos,
  pisos,
  rutaDePlantas,
  editar,
  tareasDeAvance = [],
  marcas: marcasDelServidor = SIN_MARCAS,
  marcar,
  inicial,
  cabecera,
  acciones,
  plantaDeOrigen,
  pinturas = SIN_PINTURAS,
  pintar,
  aMano = SIN_CARGAS,
}: {
  /**
   * Lo cargado a mano de cada tarea en la solapa de Avances, en su unidad, por
   * piso ("" sin piso). En cada piso, lo hecho es el mayor de eso y lo marcado
   * acá; lo de a mano que falta ubicar se pinta en amarillo —en verde si completa el piso—.
   */
  aMano?: Record<string, Record<string, number>>;
  /** La planta de la que se vino: el botón 2D vuelve a ella. */
  plantaDeOrigen?: { href: string; nombre: string };
  /** Lo que la pantalla pone a la izquierda de la barra: volver y el título. */
  cabecera?: ReactNode;
  /** Lo que la pantalla suma a la barra, a la derecha: definir los pisos. */
  acciones?: ReactNode;
  /**
   * Con qué abre: una tarea —se la ve como en Avance, sólo lo que la lleva—,
   * un piso por su nombre y una pieza por el suyo. Es lo que manda el cómputo
   * para mostrar de dónde sale un número del plano.
   */
  inicial?: { tarea: string | null; nivel: string | null; cosa: string | null; pintar?: boolean };
  /** Las pinturas que ofrece el bote: las del rubro Pintura y, debajo de cada
   *  una, sus subtareas (`madre`), que también se pintan solas. */
  pinturas?: { id: string; nombre: string; madre: string | null }[];
  /** Pinta —o despinta— lo tocado de una planta, y guarda. */
  pintar?: (planta: string, tarea: string, pincelada: PinceladaEn3D) => Promise<{ error?: string }>;
  /** El modelo de cada planta, por su id. */
  modelos: Record<string, Modelo>;
  pisos: PisoEn3D[];
  /** Adónde se va a editar una planta: `/obras/<obra>/plantas`. */
  rutaDePlantas: string;
  /** Cambia una medida de una cosa de una planta y la guarda. */
  editar: (
    planta: string,
    objeto: string,
    clave: string,
    valor: number | null
  ) => Promise<{ error?: string }>;
  tareasDeAvance?: TareaDeAvance[];
  marcas?: MarcaDeAvance[];
  /** Marca o desmarca una cosa como hecha, y rehace el avance de su rubro. */
  marcar?: (marca: {
    planta: string;
    piso: number;
    objeto: string;
    tarea: string;
    hecho: boolean;
    fecha: string;
    fechaInicio?: string | null;
  }) => Promise<{ error?: string }>;
}) {
  const router = useRouter();
  const caja = useRef<HTMLDivElement>(null);
  /** Lo que arma el visor una vez: la escena y cómo manejarla. */
  const visor = useRef<{
    edificio: THREE.Group;
    resaltado: THREE.Group;
    /** Lo que el bote resalta: la cara que se pintaría. */
    apuntado: THREE.Group;
    /** Las medidas tomadas con la regla: sus puntos, la línea y el número. */
    regla: THREE.Group;
    /** Lo que sigue al mouse con la regla: dónde se pega y la medida en curso. */
    guia: THREE.Group;
    controles: OrbitControls;
    encuadrar: (caja: THREE.Box3) => void;
    dibujar: () => void;
  } | null>(null);
  /** Para qué pisos se acomodó la cámara la última vez. */
  const ultimoEncuadre = useRef<string | null>(null);
  /** Las mallas que se pueden tocar, con qué es cada triángulo. */
  const tocables = useRef<THREE.Mesh[]>([]);
  /**
   * Las aristas que se ven, en coordenadas del mundo: de a seis números, las
   * dos puntas de cada una. Es a lo que se pega la regla.
   */
  const aristasVistas = useRef<Float32Array>(new Float32Array(0));
  /** Los niveles de piso terminado de los pisos que se miran: la regla se
   *  pega a ellos y dice cuándo se mide desde uno, se vean o no sus planos. */
  const nivelesVistos = useRef<{ cota: number; nombre: string }[]>([]);

  // Las mismas capas de vista que la planta: lo que se oculta allá se oculta acá.
  const { ve, poner } = useCapasDeVista();
  /** Las que se ven, en una cadena: cambia sólo cuando cambia alguna. */
  const prendidas = OPCIONES.filter((o) => ve(o.clave))
    .map((o) => o.clave)
    .join(",");
  /** El piso que se mira solo, por su número; null son todos. */
  /** Los menús que flotan sobre el modelo: cerrados no tapan nada. */
  const [conCapasAbiertas, setConCapasAbiertas] = useState(false);
  const [conPisosAbiertos, setConPisosAbiertos] = useState(false);
  const [soloElPiso, setSoloElPiso] = useState<number | null>(() =>
    inicial?.nivel ? pisos.find((p) => nombreDe(p) === inicial.nivel)?.numero ?? null : null
  );
  const [elegido, setElegido] = useState<Elegido | null>(() => {
    // La pieza que se pidió —"C03", "V07"—, en el piso pedido, si lleva la tarea.
    if (!inicial?.cosa || !inicial.tarea) return null;
    const piso = pisos.find((p) => nombreDe(p) === inicial.nivel && p.planta !== null);
    const modelo = piso?.planta ? modelos[piso.planta] : undefined;
    if (!piso?.planta || !modelo) return null;
    const objeto = Object.keys(modelo.objetos).find(
      (o) =>
        modelo.objetos[o].nombre === inicial.cosa &&
        modelo.objetos[o].tareas?.some((t) => t.tarea === inicial.tarea)
    );
    return objeto ? { piso: piso.numero, planta: piso.planta, objeto } : null;
  });
  const [errorAlEditar, setErrorAlEditar] = useState<string | null>(null);
  const [guardando, iniciarGuardado] = useTransition();
  const [vista, setVista] = useState<Vista>(() =>
    inicial?.pintar && pintar
      ? "pintar"
      : inicial?.tarea && tareasDeAvance.some((t) => t.id === inicial.tarea)
        ? "avance"
        : "ver"
  );
  /** El color de cada pintura: el mismo en la lista, en el resaltado y en el modelo. */
  const colorDe = useMemo(() => coloresDePinturas(pinturas), [pinturas]);
  /** Las subtareas de la lista: el enduido, que va con su látex. */
  const subtareasDePintura = useMemo(() => new Set(pinturas.filter((p) => p.madre).map((p) => p.id)), [pinturas]);
  /** La pintura del bote: la de interiores, que es la de casi todo, hasta que se elija otra. */
  const [pinturaElegida, setPinturaElegida] = useState<string | null>(
    () => (pinturas.find((p) => /interior/i.test(p.nombre)) ?? pinturas[0])?.id ?? null
  );
  const [errorAlPintar, setErrorAlPintar] = useState<string | null>(null);
  const [pintando, iniciarPintado] = useTransition();
  /**
   * Qué hacer con un toque mientras se pinta. El visor se arma una sola vez y
   * su manejo del mouse no ve el estado de cada momento: lo lee de acá.
   */
  const pintor = useRef<((toques: THREE.Intersection[]) => void) | null>(null);
  /** Lo mismo con el mouse encima, sin tocar: resalta lo que se pintaría. */
  const sobrevuelo = useRef<((toques: THREE.Intersection[]) => void) | null>(null);
  /**
   * Con la regla en la mano: qué hacer con un toque, y con el mouse encima.
   * Gana sobre el bote y sobre elegir. Recibe el punto ya pegado.
   */
  const medidor = useRef<{
    tocar: (apunte: Apunte | null) => void;
    sobrevolar: (apunte: Apunte | null) => void;
    /** El primer punto, si ya está puesto: el segundo puede caer a escuadra. */
    desde: THREE.Vector3 | null;
  } | null>(null);
  /** Si se está midiendo. */
  const [midiendo, setMidiendo] = useState(false);
  /** Las medidas tomadas: quedan dibujadas, con la regla puesta o no, hasta
   *  borrarlas. No se guardan. */
  const [medidas, setMedidas] = useState<Medida[]>([]);
  /** El primer punto de la medida que se está tomando. */
  const [empezada, setEmpezada] = useState<THREE.Vector3 | null>(null);
  /** Lo que mide la regla mientras se mueve el mouse: se escribe directo,
   *  sin pasar por React, para no rehacer la pantalla en cada cuadro. */
  const lecturaEnVivo = useRef<HTMLSpanElement>(null);
  /** El plano del nivel de piso terminado de cada piso, translúcido. */
  const [conNiveles, setConNiveles] = useState(false);
  /** La tarea cuyo avance se mira, por su id. */
  const [tareaVista, setTareaVista] = useState<string | null>(() =>
    inicial?.tarea && tareasDeAvance.some((t) => t.id === inicial.tarea) ? inicial.tarea : null
  );
  /**
   * El rubro que se mira, en los dos modos: en Ver deja sólido lo que lo lleva
   * y el resto apenas insinuado; en Avance es de qué rubro son las tareas que
   * se ofrecen. Se queda al cambiar de modo —mirando la mampostería se pasa a
   * Ver y se la sigue viendo—. null son todos.
   */
  const [rubroVisto, setRubroVisto] = useState<string | null>(
    () => tareasDeAvance.find((t) => t.id === inicial?.tarea)?.rubro ?? null
  );
  /**
   * En Ver, las **tareas** apagadas, como las capas: lo que lleva una tarea con
   * el ojo abierto se ve sólido y el resto apenas insinuado. Los rubros son un
   * acordeón: su ojo prende o apaga todas sus tareas juntas, y desplegados
   * dejan mirar de a una —en Pisos, la carpeta sin el porcelanato—. Ninguna
   * apagada es todo el edificio, como siempre.
   */
  const [tareasApagadas, setTareasApagadas] = useState<string[]>(() => {
    const delInicial = tareasDeAvance.find((t) => t.id === inicial?.tarea)?.rubro;
    return delInicial ? tareasDeAvance.filter((t) => t.rubro !== delInicial).map((t) => t.id) : [];
  });
  /** Cuál de las dos secciones del menú de filtros está abierta. */
  const [seccionAbierta, setSeccionAbierta] = useState<"capas" | "rubros" | null>("capas");
  /** Los rubros desplegados en el acordeón. */
  const [rubrosAbiertos, setRubrosAbiertos] = useState<string[]>([]);
  /** El día con que se marca lo hecho, y desde cuándo (null: en el día). */
  const [dia, setDia] = useState(hoy);
  const [desdeDia, setDesdeDia] = useState<string | null>(null);
  const [, iniciarMarcado] = useTransition();
  const [errorAlMarcar, setErrorAlMarcar] = useState<string | null>(null);
  /**
   * Lo que se acaba de tildar o destildar, mientras el servidor lo guarda y
   * rehace el avance: se ve al instante —en la lista y en el edificio— y no
   * cuando vuelve todo (pedido del usuario, 13/12/2026: "demora un tiempo en
   * tildarse"). Cada cambio se olvida cuando las marcas del servidor ya lo
   * dicen, o si guardarlo falla.
   */
  const [alInstante, setAlInstante] = useState<{ clave: string; marca: MarcaDeAvance | null }[]>([]);
  const [marcasVistas, setMarcasVistas] = useState(marcasDelServidor);
  if (marcasVistas !== marcasDelServidor) {
    setMarcasVistas(marcasDelServidor);
    const enElServidor = new Set(marcasDelServidor.map(claveDeMarca));
    setAlInstante((antes) => antes.filter((c) => (c.marca !== null) !== enElServidor.has(c.clave)));
  }
  const marcas = useMemo(() => {
    if (alInstante.length === 0) return marcasDelServidor;
    const cambiadas = new Map(alInstante.map((c) => [c.clave, c.marca]));
    return [
      ...marcasDelServidor.filter((m) => !cambiadas.has(claveDeMarca(m))),
      ...[...cambiadas.values()].filter((m): m is MarcaDeAvance => m !== null),
    ];
  }, [marcasDelServidor, alInstante]);
  const tareaEnAvance = vista === "avance" ? tareaVista : null;
  /** Lo de a mano de la tarea en Avance, piso por piso: "piso:cantidad,…" —"x"
   *  lo cargado sin piso—. Se pinta en amarillo sobre lo pendiente —en verde si completa el piso—. */
  const aManoDeLaTarea = (() => {
    if (!tareaEnAvance) return "";
    const deTarea = aMano[tareaEnAvance] ?? {};
    return Object.entries(deTarea)
      .map(([piso, cantidad]) => `${piso === "" ? "x" : piso}:${cantidad}`)
      .join(",");
  })();
  const unidadEnAvance = tareasDeAvance.find((t) => t.id === tareaEnAvance)?.unidad ?? "m²";
  /** Lo hecho de la tarea que se mira: planta, piso y cosa. */
  const hechasDeLaTarea = marcas
    .filter((m) => m.tarea === tareaEnAvance)
    .map((m) => `${m.planta}|${m.piso}|${m.objeto}`)
    .sort()
    .join(",");
  /**
   * Las cosas donde ya se hizo alguna subtarea de la tarea que se mira y la
   * tarea todavía no —el enduido y fijado, sin el látex—: van en amarillo,
   * porque ahí falta terminar algo (pedido del usuario, 13/12/2026).
   */
  const empezadasDeLaTarea = (() => {
    if (!tareaEnAvance) return "";
    const hijas = new Set(tareasDeAvance.filter((t) => t.madre === tareaEnAvance).map((t) => t.id));
    if (hijas.size === 0) return "";
    return [...new Set(marcas.filter((m) => hijas.has(m.tarea)).map((m) => `${m.planta}|${m.piso}|${m.objeto}`))]
      .sort()
      .join(",");
  })();
  /**
   * Las tareas del rubro mirado, en una cadena: el edificio se rehace sólo
   * cuando cambia el rubro, y no en cada render por venir la lista de afuera.
   * Vacía con una tarea en Avance, que ya se pinta por ella; mientras no haya
   * una elegida, el rubro se ve igual que en Ver.
   */
  // En Ver manda lo prendido de cada rubro; con todos apagados no queda nada
  // sólido —"-" no es ninguna tarea—.
  const tareasDelRubro =
    vista === "ver"
      ? tareasApagadas.length === 0
        ? ""
        : tareasDeAvance
            .filter((t) => !tareasApagadas.includes(t.id))
            .map((t) => t.id)
            .sort()
            .join(",") || "-"
      : vista === "avance" && rubroVisto !== null && tareaEnAvance === null
        ? tareasDeAvance
            .filter((t) => t.rubro === rubroVisto)
            .map((t) => t.id)
            .sort()
            .join(",")
        : "";

  /** La fila de los niveles de piso terminado, al pie de las capas: no es una
   *  capa de la planta, es una referencia del 3D, y no va con las de la planta. */
  const filaDeNiveles = (
    <div style={{ ...seccionFlotante, marginTop: "6px", paddingTop: "6px", borderTop: "1px solid #eeeeee" }}>
      <button
        type="button"
        aria-pressed={conNiveles}
        onClick={() => setConNiveles(!conNiveles)}
        style={conNiveles ? filaDeCapa : filaDeCapaApagada}
        title="Un plano translúcido en el nivel de piso terminado de cada piso"
      >
        <Ojo abierto={conNiveles} />
        Niveles de piso (NPT)
      </button>
    </div>
  );

  /** La última medida de la regla: la que dice la barra de abajo. */
  const ultimaMedida = medidas.length > 0 ? medidas[medidas.length - 1] : null;

  /** Guarda una medida de lo elegido y vuelve a pedir el edificio: el modelo
   *  se rehace en el servidor, con las mismas cuentas de siempre. */
  const guardarCampo = (clave: string, valor: number | null) => {
    if (!elegido) return;
    const { planta, objeto } = elegido;
    iniciarGuardado(async () => {
      const resultado = await editar(planta, objeto, clave, valor);
      setErrorAlEditar(resultado.error ?? null);
      if (!resultado.error) router.refresh();
    });
  };

  // ---- El visor: una vez --------------------------------------------------
  useEffect(() => {
    const contenedor = caja.current;
    if (!contenedor) return;

    const escena = new THREE.Scene();
    escena.background = new THREE.Color(mesa.MESA.mesa);

    const camara = new THREE.PerspectiveCamera(40, 1, 0.1, 2000);
    const render = new THREE.WebGLRenderer({ antialias: true });
    render.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    contenedor.appendChild(render.domElement);
    render.domElement.style.display = "block";

    // Una luz pareja y otra de costado: sin la segunda, las caras de un muro
    // blanco se ven todas iguales y no se entiende el volumen.
    escena.add(new THREE.HemisphereLight("#ffffff", "#c9c9c9", 1.6));
    const sol = new THREE.DirectionalLight("#ffffff", 1.4);
    sol.position.set(30, 60, 20);
    escena.add(sol);

    const edificio = new THREE.Group();
    const resaltado = new THREE.Group();
    const apuntado = new THREE.Group();
    const regla = new THREE.Group();
    const guia = new THREE.Group();
    escena.add(edificio, resaltado, apuntado, regla, guia);
    // Una cámara nueva no está acomodada para nada.
    ultimoEncuadre.current = null;

    const controles = new OrbitControls(camara, render.domElement);
    controles.enableDamping = true;
    controles.dampingFactor = 0.12;
    // Que no se pueda mirar desde abajo del suelo.
    controles.maxPolarAngle = Math.PI / 2 - 0.02;
    // Mover la vista corre el punto que se mira en el plano de la pantalla:
    // es lo que se espera de "arrastrar el modelo".
    controles.screenSpacePanning = true;
    // Como en cualquier programa de 3D: arrastrar con el izquierdo gira, con
    // la rueda apretada (o el derecho) corre la vista, y la rueda acerca.
    controles.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.PAN,
    };
    controles.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

    const dibujar = () => render.render(escena, camara);
    controles.addEventListener("change", dibujar);

    const medir = () => {
      const { clientWidth: ancho, clientHeight: alto } = contenedor;
      if (ancho === 0 || alto === 0) return;
      render.setSize(ancho, alto, false);
      render.domElement.style.width = "100%";
      render.domElement.style.height = "100%";
      camara.aspect = ancho / alto;
      camara.updateProjectionMatrix();
      dibujar();
    };
    const observador = new ResizeObserver(medir);
    observador.observe(contenedor);
    medir();

    // El amortiguado del giro necesita seguir actualizando un rato después de
    // soltar el mouse.
    let cuadro = 0;
    const animar = () => {
      controles.update();
      cuadro = requestAnimationFrame(animar);
    };
    animar();

    // Tocar: un clic que no fue un arrastre. Se compara dónde bajó y dónde
    // subió el botón, porque girar también empieza con un clic.
    const rayo = new THREE.Raycaster();
    /**
     * Dónde caería un punto de la regla con el mouse donde está el rayo: en
     * la esquina o el borde más cerca en pantalla que se vea, o en la cara
     * tocada. Se mide en píxeles, como el imán del 2D: lo mismo de lejos que
     * de cerca.
     */
    const visto = new THREE.Raycaster();
    const apuntar = (toques: THREE.Intersection[]) => {
      const porPixel =
        (2 * Math.tan((camara.fov * Math.PI) / 360)) / Math.max(render.domElement.clientHeight, 1);
      /** Lo primero que hay yendo hacia un punto, y lo lejos que está el punto. */
      const hacia = (punto: THREE.Vector3, hasta: number) => {
        const rumbo = punto.clone().sub(rayo.ray.origin);
        const lejos = rumbo.length();
        visto.set(rayo.ray.origin, rumbo.normalize());
        visto.far = lejos + hasta;
        return { lejos, toque: visto.intersectObjects(tocables.current, false)[0] };
      };
      return pegarLaRegla(
        rayo.ray,
        porPixel,
        aristasVistas.current,
        toques[0],
        (punto) => {
          // Se ve si el rayo hasta el punto no choca con nada antes de llegar.
          const { lejos, toque } = hacia(punto, 0);
          return !toque || toque.distance > lejos - Math.max(0.02, lejos * 0.002);
        },
        (punto) => {
          // Está en una cara si lo primero que se ve en esa dirección está ahí.
          const holgura = Math.max(0.02, punto.distanceTo(rayo.ray.origin) * 0.002);
          const { lejos, toque } = hacia(punto, holgura);
          return !!toque && Math.abs(toque.distance - lejos) < holgura;
        },
        () => {
          // Lo que se ve alrededor del mouse, en un anillo: las otras caras
          // que hay cerca, para encontrar dónde se encuentran con la tocada.
          const d = rayo.ray.direction;
          const lado = new THREE.Vector3().crossVectors(d, camara.up).normalize();
          const arriba = new THREE.Vector3().crossVectors(lado, d);
          const radio = IMAN_DE_LA_REGLA.borde * porPixel;
          const cerca: THREE.Intersection[] = [];
          for (let i = 0; i < 6; i++) {
            const giro = (i * Math.PI) / 3;
            visto.set(
              rayo.ray.origin,
              d
                .clone()
                .addScaledVector(lado, Math.cos(giro) * radio)
                .addScaledVector(arriba, Math.sin(giro) * radio)
                .normalize()
            );
            visto.far = Infinity;
            const toque = visto.intersectObjects(tocables.current, false)[0];
            if (toque) cerca.push(toque);
          }
          return cerca;
        },
        medidor.current?.desde ?? null,
        nivelesVistos.current.map((n) => n.cota)
      );
    };
    let bajo: { x: number; y: number } | null = null;
    const alBajar = (e: PointerEvent) => {
      bajo = e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    };
    const alSubir = (e: PointerEvent) => {
      if (!bajo || Math.hypot(e.clientX - bajo.x, e.clientY - bajo.y) > 4) return;
      const marco = render.domElement.getBoundingClientRect();
      rayo.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - marco.left) / marco.width) * 2 - 1,
          -((e.clientY - marco.top) / marco.height) * 2 + 1
        ),
        camara
      );
      const toques = rayo.intersectObjects(tocables.current, false);
      // Con la regla en la mano, tocar es marcar un punto de la medida.
      if (medidor.current) {
        medidor.current.tocar(apuntar(toques));
        return;
      }
      // Con el bote en la mano, tocar es pintar: el bote elige entre todo lo
      // que hay debajo.
      if (pintor.current) {
        pintor.current(toques);
        return;
      }
      // Una columna va adentro del muro y sus caras coinciden: de lo que
      // está a la misma distancia se elige la estructura, que es lo que se
      // ve ahí.
      const toque =
        toques.find(
          (t) =>
            t.distance - toques[0].distance < 0.02 &&
            ESTRUCTURA.has((t.object.userData as DatosDeMalla).clase)
        ) ?? toques[0];
      if (!toque || toque.faceIndex === undefined || toque.faceIndex === null) {
        setElegido(null);
        return;
      }
      // De qué sólido es el triángulo que se tocó: la malla tiene los de
      // todos fundidos, y guarda dónde termina cada uno.
      const datos = toque.object.userData as DatosDeMalla;
      const cual = datos.hasta.findIndex((fin) => toque.faceIndex! < fin);
      const objeto = datos.objetos[cual];
      setElegido(objeto ? { piso: datos.piso, planta: datos.planta, objeto } : null);
    };
    // La rueda apretada, en Windows, abre el desplazamiento automático del
    // navegador: acá es para correr la vista.
    const sinAutoDesplazar = (e: MouseEvent) => {
      if (e.button === 1) e.preventDefault();
    };
    // Con el bote en la mano, lo que hay debajo del mouse se resalta antes de
    // tocarlo; con la regla, se ve dónde caería el punto. Una vez por cuadro,
    // y no mientras se arrastra.
    let cuadroDeSobrevuelo = 0;
    const alMover = (e: PointerEvent) => {
      if ((!sobrevuelo.current && !medidor.current) || e.buttons !== 0) return;
      cancelAnimationFrame(cuadroDeSobrevuelo);
      const { clientX, clientY } = e;
      cuadroDeSobrevuelo = requestAnimationFrame(() => {
        const marco = render.domElement.getBoundingClientRect();
        rayo.setFromCamera(
          new THREE.Vector2(
            ((clientX - marco.left) / marco.width) * 2 - 1,
            -((clientY - marco.top) / marco.height) * 2 + 1
          ),
          camara
        );
        const toques = rayo.intersectObjects(tocables.current, false);
        if (medidor.current) medidor.current.sobrevolar(apuntar(toques));
        else sobrevuelo.current?.(toques);
      });
    };
    const alSalir = () => {
      cancelAnimationFrame(cuadroDeSobrevuelo);
      medidor.current?.sobrevolar(null);
      sobrevuelo.current?.([]);
    };
    render.domElement.addEventListener("pointerdown", alBajar);
    render.domElement.addEventListener("pointerup", alSubir);
    render.domElement.addEventListener("pointermove", alMover);
    render.domElement.addEventListener("pointerleave", alSalir);
    render.domElement.addEventListener("mousedown", sinAutoDesplazar);

    visor.current = {
      edificio,
      resaltado,
      apuntado,
      regla,
      guia,
      controles,
      dibujar,
      // La cámara, de tres cuartos y desde arriba, a la distancia en que entra
      // todo lo que se está mostrando.
      encuadrar: (limites) => {
        const centro = limites.getCenter(new THREE.Vector3());
        const radio = Math.max(limites.getSize(new THREE.Vector3()).length() / 2, 2);
        const distancia = radio / Math.sin((camara.fov * Math.PI) / 360);
        camara.position.set(
          centro.x + distancia * 0.62,
          centro.y + distancia * 0.55,
          centro.z + distancia * 0.62
        );
        camara.near = distancia / 200;
        camara.far = distancia * 20;
        camara.updateProjectionMatrix();
        controles.target.copy(centro);
        controles.update();
        dibujar();
      },
    };

    return () => {
      cancelAnimationFrame(cuadro);
      observador.disconnect();
      render.domElement.removeEventListener("pointerdown", alBajar);
      render.domElement.removeEventListener("mousedown", sinAutoDesplazar);
      render.domElement.removeEventListener("pointerup", alSubir);
      render.domElement.removeEventListener("pointermove", alMover);
      render.domElement.removeEventListener("pointerleave", alSalir);
      cancelAnimationFrame(cuadroDeSobrevuelo);
      controles.dispose();
      render.dispose();
      render.domElement.remove();
      visor.current = null;
      tocables.current = [];
      aristasVistas.current = new Float32Array(0);
    };
  }, []);

  // ---- La regla -----------------------------------------------------------
  // Dos toques, dos puntos: la distancia entre ellos, y cuánto es en planta y
  // cuánto en altura. Cada punto se pega a la esquina o al borde que se ve
  // cerca del mouse —una esquina de muro, de losa o de vano; el borde de una
  // viga—, a donde un volumen atraviesa a otro, o a escuadra de la cara desde
  // el primer punto, como el imán del 2D (`pegarLaRegla`). Antes de tocar se ve dónde
  // caería, y con el primer punto puesto la medida sigue al mouse. Las
  // medidas quedan dibujadas hasta borrarlas, y no se guardan.
  useEffect(() => {
    const armado = visor.current;
    if (!midiendo || !armado) {
      medidor.current = null;
      return;
    }
    const { guia } = armado;
    const marcas = {
      esquina: marcaDeLaRegla("esquina"),
      cruce: marcaDeLaRegla("esquina"),
      nivel: marcaDeLaRegla("borde"),
      borde: marcaDeLaRegla("borde"),
      encuentro: marcaDeLaRegla("borde"),
      perpendicular: marcaDeLaRegla("perpendicular"),
      cara: marcaDeLaRegla("cara"),
    };
    // La medida en curso, punteada como en el 2D.
    const tramo = new THREE.BufferGeometry();
    tramo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const punteado = new THREE.LineDashedMaterial({ color: VIOLETA, depthTest: false, dashSize: 0.1, gapSize: 0.06 });
    const elastica = new THREE.Line(tramo, punteado);
    elastica.renderOrder = 10;
    elastica.frustumCulled = false;
    let rotulo: ReturnType<typeof rotuloDeNivel> | null = null;
    let textoDelRotulo = "";
    const escribir = (texto: string) => {
      if (lecturaEnVivo.current) lecturaEnVivo.current.textContent = texto;
    };

    /** El piso terminado que hay a una altura, si justo hay uno. */
    const nptEn = (y: number) => {
      const nivel = nivelesVistos.current.find((n) => Math.abs(n.cota - y) < 0.0015);
      return nivel ? `NPT de ${nivel.nombre} ${formatNivel(nivel.cota)}` : null;
    };
    const sobrevolar = (apunte: Apunte | null) => {
      guia.clear();
      if (!apunte) {
        escribir("");
        armado.dibujar();
        return;
      }
      const marca = marcas[apunte.donde].sprite;
      marca.position.copy(apunte.punto);
      guia.add(marca);
      if (!empezada) {
        escribir(
          `${DONDE_CAE[apunte.donde]} · ${nptEn(apunte.punto.y) ?? `nivel ${formatNivel(apunte.punto.y)}`}`
        );
      } else {
        const largo = empezada.distanceTo(apunte.punto);
        const posiciones = tramo.getAttribute("position") as THREE.BufferAttribute;
        posiciones.setXYZ(0, empezada.x, empezada.y, empezada.z);
        posiciones.setXYZ(1, apunte.punto.x, apunte.punto.y, apunte.punto.z);
        posiciones.needsUpdate = true;
        // Los trazos, a la medida de lo que se mide: siempre unos treinta.
        punteado.dashSize = Math.max(largo / 30, 0.02);
        punteado.gapSize = punteado.dashSize * 0.6;
        elastica.computeLineDistances();
        guia.add(elastica);
        const texto = formatMetros(largo);
        if (!rotulo || texto !== textoDelRotulo) {
          rotulo?.dispose();
          rotulo = rotuloDeNivel(texto, VIOLETA, true);
          textoDelRotulo = texto;
        }
        rotulo.sprite.position.copy(empezada).lerp(apunte.punto, 0.5);
        guia.add(rotulo.sprite);
        // Desde un piso terminado, o hasta uno, se dice: es de dónde se mide.
        const desdeNpt = nptEn(empezada.y);
        const hastaNpt = nptEn(apunte.punto.y);
        escribir(
          [
            ...(desdeNpt ? [`Desde el ${desdeNpt}`] : []),
            lecturaDeMedida(empezada, apunte.punto),
            DONDE_CAE[apunte.donde].toLowerCase(),
            ...(hastaNpt && hastaNpt !== desdeNpt ? [`hasta el ${hastaNpt}`] : []),
          ].join(" · ")
        );
      }
      armado.dibujar();
    };

    medidor.current = {
      tocar: (apunte) => {
        if (!apunte) return;
        if (!empezada) {
          setEmpezada(apunte.punto);
        } else if (apunte.punto.distanceTo(empezada) > 0.0005) {
          const a = empezada;
          setMedidas((antes) => [...antes, { a, b: apunte.punto }]);
          setEmpezada(null);
        }
      },
      sobrevolar,
      desde: empezada,
    };
    return () => {
      medidor.current = null;
      guia.clear();
      escribir("");
      for (const marca of Object.values(marcas)) marca.dispose();
      tramo.dispose();
      punteado.dispose();
      rotulo?.dispose();
      armado.dibujar();
    };
  }, [midiendo, empezada]);

  // Las medidas tomadas, y el primer punto de la que se está tomando: por
  // encima de todo, porque una medida que queda detrás de un muro tiene que
  // seguir viéndose.
  useEffect(() => {
    const armado = visor.current;
    if (!armado) return;
    const { regla } = armado;
    regla.clear();
    const descartables: { dispose: () => void }[] = [];
    if (medidas.length > 0 || empezada) {
      const punta = marcaDeLaRegla("punta");
      const trazo = new THREE.LineBasicMaterial({ color: VIOLETA, depthTest: false });
      descartables.push(punta, trazo);
      const ponerPunta = (p: THREE.Vector3) => {
        const s = punta.sprite.clone();
        s.position.copy(p);
        regla.add(s);
      };
      for (const { a, b } of medidas) {
        ponerPunta(a);
        ponerPunta(b);
        const linea = new THREE.BufferGeometry().setFromPoints([a, b]);
        const recta = new THREE.Line(linea, trazo);
        recta.renderOrder = 10;
        regla.add(recta);
        descartables.push(linea);
        // En diagonal, los dos catetos tenues: lo que se corre en planta y lo
        // que sube.
        const codo = new THREE.Vector3(b.x, a.y, b.z);
        if (codo.distanceTo(a) > 0.005 && codo.distanceTo(b) > 0.005) {
          const largo = a.distanceTo(b);
          const catetos = new THREE.BufferGeometry().setFromPoints([a, codo, codo, b]);
          const tenue = new THREE.LineDashedMaterial({
            color: VIOLETA,
            depthTest: false,
            dashSize: Math.max(largo / 40, 0.02),
            gapSize: Math.max(largo / 60, 0.015),
            transparent: true,
            opacity: 0.55,
          });
          const piernas = new THREE.LineSegments(catetos, tenue);
          piernas.computeLineDistances();
          piernas.renderOrder = 10;
          regla.add(piernas);
          descartables.push(catetos, tenue);
        }
        const rotulo = rotuloDeNivel(formatMetros(a.distanceTo(b)), VIOLETA, true);
        rotulo.sprite.position.copy(a).lerp(b, 0.5);
        regla.add(rotulo.sprite);
        descartables.push(rotulo);
      }
      if (empezada) ponerPunta(empezada);
    }
    armado.dibujar();
    return () => {
      regla.clear();
      for (const cosa of descartables) cosa.dispose();
    };
  }, [medidas, empezada]);

  // Esc suelta el punto empezado y, si no hay, guarda la regla; Supr borra la
  // última medida. Escribiendo en un campo, las teclas son del campo.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const donde = e.target as HTMLElement | null;
      if (donde && (/^(INPUT|TEXTAREA|SELECT)$/.test(donde.tagName) || donde.isContentEditable)) return;
      if (e.key === "Escape") {
        if (empezada) setEmpezada(null);
        else if (midiendo) setMidiendo(false);
        else return;
        e.preventDefault();
      } else if (e.key === "Delete" && !empezada && medidas.length > 0) {
        setMedidas(medidas.slice(0, -1));
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [midiendo, empezada, medidas]);

  // ---- El bote de pintura ------------------------------------------------
  // Lo que hay debajo del mouse se resalta —la cara entera que se pintaría,
  // entre las alturas en que iría la pintura—, y tocar manda eso mismo: la cara
  // que viene calculada del servidor (`modelo.caras`), no un punto.
  useEffect(() => {
    const armado = visor.current;
    const limpiar = () => {
      if (!armado) return;
      for (const hijo of [...armado.apuntado.children]) {
        armado.apuntado.remove(hijo);
        const malla = hijo as THREE.Mesh;
        malla.geometry.dispose();
        (malla.material as THREE.Material).dispose();
      }
    };
    /** Los pisos que son de una planta y se están mirando: lo que se pinta en
     *  ella se pinta en todos. */
    const pisosDe = (planta: string) =>
      pisos.filter((p) => p.planta === planta && (soloElPiso === null || p.numero === soloElPiso));
    if (!armado || vista !== "pintar" || !pintar || !pinturaElegida) {
      pintor.current = null;
      sobrevuelo.current = null;
      limpiar();
      armado?.dibujar();
      return;
    }

    /** El color con que se resalta: el de la pintura elegida, como va a quedar. */
    const ACENTO_DE_PINTURA = colorDe.get(pinturaElegida) ?? ACENTO;
    const material = (color: string) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
    /** Los sólidos de una cosa —un cajón, un cielorraso—, a la altura de su piso. */
    const deLaCosa = (modelo: Modelo, objeto: string, clase: ClaseDeSolido) => (cota: number) => {
      const geometrias = modelo.solidos.filter((x) => x.objeto === objeto && x.clase === clase).map(geometriaDe);
      if (geometrias.length === 0) return null;
      const fundida = mergeGeometries(geometrias);
      geometrias.forEach((g) => g.dispose());
      fundida.translate(0, cota, 0);
      return new THREE.Mesh(fundida, material(ACENTO_DE_PINTURA));
    };

    const objetivoDe = (toque: THREE.Intersection): Objetivo | null => {
      const datos = toque.object.userData as DatosDeMalla;
      const cual = datos.hasta.findIndex((fin) => toque.faceIndex! < fin);
      const objeto = datos.objetos[cual] ?? "";
      const modelo = modelos[datos.planta];
      const normal = toque.face?.normal;
      const piso = pisos.find((p) => p.numero === datos.piso);
      if (!modelo || !normal || !piso) return null;
      const { cota } = piso;
      // La clave no es del piso: es lo mismo en todos los de la planta.

      // Un cajón se pinta cara por cara, como una pared: el fondo, o uno de
      // sus frentes. Lo de arriba no se ve.
      if (objeto.startsWith("cajon:")) {
        const cuerpo = modelo.solidos.find((x) => x.objeto === objeto && x.clase === "cajon");
        if (!cuerpo) return null;
        const cajonId = objeto.slice("cajon:".length);
        if (normal.y < -0.5) {
          return {
            clave: `${datos.planta}|${objeto}|fondo`,
            planta: datos.planta,
            pincelada: { donde: "cajon", cajonId, cara: "fondo" },
            malla: (enCota) => {
              const g = geometriaDe({ ...cuerpo, desde: cuerpo.desde - 0.012, hasta: cuerpo.desde - 0.002 });
              g.translate(0, enCota, 0);
              return new THREE.Mesh(g, material(ACENTO_DE_PINTURA));
            },
          };
        }
        if (Math.abs(normal.y) >= 0.5) return null;
        const puntos: [number, number][] = [];
        for (let i = 0; i < cuerpo.puntos.length; i += 2) puntos.push([cuerpo.puntos[i], cuerpo.puntos[i + 1]]);
        let doble = 0;
        for (let i = 0; i < puntos.length; i++) {
          const [px, py] = puntos[i];
          const [qx, qy] = puntos[(i + 1) % puntos.length];
          doble += px * qy - qx * py;
        }
        const sentido = doble >= 0 ? -1 : 1;
        const largoDeNormal = Math.hypot(normal.x, normal.z) || 1;
        let lado = -1;
        let lejos = 0.3;
        let afuera: [number, number] = [0, 0];
        for (let i = 0; i < puntos.length; i++) {
          const p = puntos[i];
          const q = puntos[(i + 1) % puntos.length];
          const largo = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (!(largo > 0)) continue;
          const n: [number, number] = [(-(q[1] - p[1]) / largo) * sentido, ((q[0] - p[0]) / largo) * sentido];
          if ((n[0] * normal.x + n[1] * normal.z) / largoDeNormal < 0.7) continue;
          const d = distanciaASegmento({ x: toque.point.x, y: toque.point.z }, p, q);
          if (d < lejos) {
            lejos = d;
            lado = i;
            afuera = n;
          }
        }
        if (lado < 0) return null;
        const [a, b] = [puntos[lado], puntos[(lado + 1) % puntos.length]];
        return {
          clave: `${datos.planta}|${objeto}|${lado}`,
          planta: datos.planta,
          pincelada: { donde: "cajon", cajonId, cara: lado },
          malla: (enCota) => {
            const e = 0.008;
            const [ax, ay] = [a[0] + afuera[0] * e, a[1] + afuera[1] * e];
            const [bx, by] = [b[0] + afuera[0] * e, b[1] + afuera[1] * e];
            const y0 = enCota + cuerpo.desde;
            const y1 = enCota + cuerpo.hasta;
            const g = new THREE.BufferGeometry();
            g.setAttribute(
              "position",
              new THREE.Float32BufferAttribute(
                [ax, y0, ay, bx, y0, by, bx, y1, by, ax, y0, ay, bx, y1, by, ax, y1, ay],
                3
              )
            );
            return new THREE.Mesh(g, material(ACENTO_DE_PINTURA));
          },
        };
      }
      if (datos.clase === "cielorraso" && objeto.startsWith("ambiente:")) {
        return {
          clave: `${datos.planta}|${objeto}|cielorraso`,
          planta: datos.planta,
          pincelada: { donde: "cielorraso", ambienteId: objeto.slice("ambiente:".length) },
          malla: deLaCosa(modelo, objeto, "cielorraso"),
        };
      }
      // La losa vista desde abajo: el cielorraso aplicado del ambiente que
      // queda debajo, con la forma de su piso.
      if (datos.clase === "losa" && normal.y < -0.5) {
        const p = { x: toque.point.x, y: toque.point.z };
        const suPiso = modelo.solidos.find((x) => x.clase === "piso" && adentroDe(p, x.puntos));
        if (!suPiso) return null;
        const alto = toque.point.y - cota;
        return {
          clave: `${datos.planta}|${suPiso.objeto}|cielorraso`,
          planta: datos.planta,
          pincelada: { donde: "cielorraso", ambienteId: suPiso.objeto.slice("ambiente:".length) },
          malla: (enCota) => {
            const g = geometriaDe({ ...suPiso, desde: alto - 0.012, hasta: alto - 0.002 });
            g.translate(0, enCota, 0);
            return new THREE.Mesh(g, material(ACENTO_DE_PINTURA));
          },
        };
      }
      // Una pared: la cara pintable más cerca de lo tocado, del lado que se ve.
      if (
        (datos.clase === "muro" || datos.clase === "capa" || datos.clase === "pintura") &&
        Math.abs(normal.y) < 0.5
      ) {
        const p = { x: toque.point.x + normal.x * 0.05, y: toque.point.z + normal.z * 0.05 };
        const largoDeNormal = Math.hypot(normal.x, normal.z) || 1;
        let mejor: CaraEn3D | null = null;
        let lejos = 0.4;
        for (const cara of modelo.caras) {
          // Que mire para el mismo lado que lo tocado: un canto no se confunde
          // con la cara larga que dobla en su punta.
          if ((cara.n[0] * normal.x + cara.n[1] * normal.z) / largoDeNormal < 0.7) continue;
          // Del lado de la cara al que mira, no del de atrás.
          if ((p.x - cara.a[0]) * cara.n[0] + (p.y - cara.a[1]) * cara.n[1] < -0.02) continue;
          const d = distanciaASegmento(p, cara.a, cara.b);
          if (d < lejos) {
            lejos = d;
            mejor = cara;
          }
        }
        if (!mejor) return null;
        const cara = mejor;
        const abajo = cara.abajo ?? 0;
        return {
          clave: `${datos.planta}|${cara.tramo.muroId}|${cara.tramo.cara}|${cara.tramo.desde}`,
          planta: datos.planta,
          pincelada: { donde: "cara", tramo: cara.tramo },
          bloqueo:
            cara.abajo === null
              ? "Esa cara está revestida hasta arriba: no queda nada a la vista para pintar."
              : undefined,
          malla: (cota) => {
            // Un paño delante de la cara terminada, entre sus dos alturas.
            const afuera = cara.grosor + 0.006;
            const [ax, ay] = [cara.a[0] + cara.n[0] * afuera, cara.a[1] + cara.n[1] * afuera];
            const [bx, by] = [cara.b[0] + cara.n[0] * afuera, cara.b[1] + cara.n[1] * afuera];
            const y0 = cota + abajo;
            const y1 = cota + cara.arriba;
            const g = new THREE.BufferGeometry();
            g.setAttribute(
              "position",
              new THREE.Float32BufferAttribute(
                [ax, y0, ay, bx, y0, by, bx, y1, by, ax, y0, ay, bx, y1, by, ax, y1, ay],
                3
              )
            );
            return new THREE.Mesh(g, material(cara.abajo === null ? "#b91c1c" : ACENTO_DE_PINTURA));
          },
        };
      }
      return null;
    };

    /**
     * De todo lo que hay debajo del mouse, lo que se pinta: lo primero, salvo
     * que sea un cielorraso con un cajón detrás. El cielorraso se ve a través,
     * y lo que se apunta es el cajón: sin esto no había cómo llegar a él.
     */
    const elegido = (toques: THREE.Intersection[]) => {
      const validos = toques.filter((t) => t.faceIndex !== undefined && t.faceIndex !== null);
      const primero = validos[0];
      if (!primero) return null;
      if ((primero.object.userData as DatosDeMalla).clase === "cielorraso") {
        const cajon = validos.find((t) => {
          const clase = (t.object.userData as DatosDeMalla).clase;
          return clase === "cajon" || clase === "pinturaDeCajon";
        });
        if (cajon) return cajon;
      }
      return primero;
    };

    let ultima = "";
    sobrevuelo.current = (toques) => {
      const toque = elegido(toques);
      const objetivo = toque ? objetivoDe(toque) : null;
      const clave = objetivo?.clave ?? "";
      if (clave === ultima) return;
      ultima = clave;
      limpiar();
      // En cada piso de la planta: se pinta en todos.
      if (objetivo) {
        for (const p of pisosDe(objetivo.planta)) {
          const malla = objetivo.malla(p.cota);
          if (malla) armado.apuntado.add(malla);
        }
      }
      armado.dibujar();
    };

    pintor.current = (toques) => {
      const toque = elegido(toques);
      const objetivo = toque ? objetivoDe(toque) : null;
      if (!objetivo) {
        setErrorAlPintar("Tocá una pared, un cielorraso, la losa desde abajo o un cajón.");
        return;
      }
      if (objetivo.bloqueo) {
        setErrorAlPintar(objetivo.bloqueo);
        return;
      }
      setErrorAlPintar(null);
      iniciarPintado(async () => {
        const r = await pintar(objetivo.planta, pinturaElegida, objetivo.pincelada);
        setErrorAlPintar(r.error ?? null);
        if (!r.error) router.refresh();
      });
    };

    return () => {
      pintor.current = null;
      sobrevuelo.current = null;
      limpiar();
    };
  }, [vista, pintar, pinturaElegida, modelos, pisos, soloElPiso, router, colorDe]);

  // ---- El edificio: cada vez que cambia qué se muestra --------------------
  useEffect(() => {
    const armado = visor.current;
    if (!armado) return;
    const { edificio } = armado;

    // Lo anterior se tira entero: geometrías y materiales son de la placa de
    // video y no se liberan solos.
    const descartables: { dispose: () => void }[] = [];
    const seVen = new Set(prendidas.split(","));
    const visibles = (clase: ClaseDeSolido) => seVen.has(CAPA_DE[clase]);

    const materiales = new Map<string, THREE.Material>();
    /** El material de una clase; una pintura, del color de su tarea. */
    const materialDe = (clase: ClaseDeSolido, colorPropio?: string) => {
      const clave = `${clase}|${colorPropio ?? ""}`;
      let material = materiales.get(clave);
      if (!material) {
        const { opacidad } = ASPECTO[clase];
        const color = colorPropio ?? ASPECTO[clase].color;
        material = new THREE.MeshLambertMaterial({
          color,
          transparent: opacidad < 1,
          opacity: opacidad,
          // Lo transparente no tapa lo que tiene detrás.
          depthWrite: opacidad === 1,
          // Una columna va adentro del muro y sus caras coinciden con las
          // de él: sin esto las dos pelean por el mismo lugar y sale un
          // rayado. La arquitectura se corre un pelo hacia atrás y gana la
          // estructura, que es lo que se quiere ver ahí.
          polygonOffset: !ESTRUCTURA.has(clase),
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        materiales.set(clave, material);
        descartables.push(material);
      }
      return material;
    };
    const filo = new THREE.LineBasicMaterial({ color: "#4b4b4b", transparent: true, opacity: 0.55 });
    descartables.push(filo);

    // Mirando un rubro, lo que no lo lleva no se va: queda apenas insinuado,
    // igual que en Avance, para no perder de vista dónde está parado lo que
    // se mira. No se puede tocar.
    const delRubro = new Set(tareasDelRubro ? tareasDelRubro.split(",") : []);
    const hayRubro = delRubro.size > 0;
    const insinuado = new THREE.MeshBasicMaterial({
      color: "#b8bcc2",
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    });
    descartables.push(insinuado);
    /** Si una pieza lleva alguna tarea del rubro mirado. La pieza que dice qué
     *  lleva manda: el cielorraso de un baño no lleva su contrapiso. */
    const esDelRubro = (modelo: Modelo, solido: Solido) =>
      (solido.tareas ?? modelo.objetos[solido.objeto]?.tareas?.map((t) => t.tarea) ?? []).some(
        (id) => delRubro.has(id)
      );

    // Cada planta se arma una vez: una malla por clase —y, con un rubro
    // mirado, una por clase y lado—, con todos sus sólidos fundidos en una
    // sola geometría, y sus aristas.
    type Pieza = {
      malla: THREE.Mesh;
      clase: ClaseDeSolido;
      objetos: string[];
      hasta: number[];
      /** No es del rubro mirado: se ve de refilón y no se toca. */
      insinuada: boolean;
    };
    const plantas = new Map<string, { piezas: Pieza[]; aristas: THREE.LineSegments[] }>();
    for (const [id, modelo] of Object.entries(modelos)) {
      const porGrupo = new Map<
        string,
        {
          clase: ClaseDeSolido;
          insinuada: boolean;
          /** El de su pintura, si es una pintura de la lista. */
          color?: string;
          geometrias: THREE.BufferGeometry[];
          objetos: string[];
        }
      >();
      for (const solido of modelo.solidos) {
        if (!visibles(solido.clase)) continue;
        const insinuada = hayRubro && !esDelRubro(modelo, solido);
        /** La última pintura que lleva —la que queda a la vista—; una subtarea
         *  (el enduido) sólo si va sola. */
        const colorDeCielorraso = (tareas: string[]) => {
          const suyas = [...tareas].reverse().filter((t) => colorDe.has(t));
          const pintura = suyas.find((t) => !subtareasDePintura.has(t)) ?? suyas[0];
          return pintura ? colorDe.get(pintura) : undefined;
        };
        // Cada pintura, de su color: se ve qué pared lleva qué. Un cielorraso
        // o un cajón pintados, del color de la última pintura que llevan —la
        // que queda a la vista—.
        const color =
          solido.clase === "pintura" || solido.clase === "pinturaDeCajon"
            ? colorDe.get(solido.tareas?.[0] ?? "")
            : solido.clase === "cielorraso" || solido.clase === "cajon"
              ? colorDeCielorraso(solido.tareas ?? [])
              : undefined;
        const clave = `${solido.clase}|${insinuada}|${color ?? ""}`;
        const grupo = porGrupo.get(clave) ?? {
          clase: solido.clase,
          insinuada,
          color,
          geometrias: [],
          objetos: [],
        };
        grupo.geometrias.push(geometriaDe(solido));
        grupo.objetos.push(solido.objeto);
        porGrupo.set(clave, grupo);
      }

      const piezas: Pieza[] = [];
      const aristas: THREE.LineSegments[] = [];
      for (const { clase, insinuada, color, geometrias, objetos } of porGrupo.values()) {
        // Dónde termina cada sólido en la lista de triángulos de la fundida.
        const hasta: number[] = [];
        let triangulos = 0;
        for (const g of geometrias) {
          triangulos += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
          hasta.push(triangulos);
        }
        const fundida = mergeGeometries(geometrias);
        for (const g of geometrias) g.dispose();
        if (!fundida) continue;
        descartables.push(fundida);
        piezas.push({
          malla: new THREE.Mesh(fundida, insinuada ? insinuado : materialDe(clase, color)),
          clase,
          objetos,
          hasta,
          insinuada,
        });
        // Con un rubro mirado, las aristas salen de lo que quedó sólido: las
        // guardadas son de todos los sólidos de la clase y dibujarían también
        // el contorno de lo insinuado.
        if (hayRubro && !insinuada) {
          const bordes = new THREE.EdgesGeometry(fundida, 25);
          descartables.push(bordes);
          aristas.push(new THREE.LineSegments(bordes, filo));
        }
      }

      // Las aristas vienen resueltas: sólo las que son un quiebre de verdad,
      // con lo del mismo material unificado.
      for (const { clase, lineas } of hayRubro ? [] : modelo.aristas) {
        if (!visibles(clase) || lineas.length === 0) continue;
        const posiciones = new Float32Array(lineas.length);
        for (let i = 0; i < lineas.length; i += 3) {
          posiciones[i] = lineas[i];
          posiciones[i + 1] = lineas[i + 2];
          posiciones[i + 2] = lineas[i + 1];
        }
        const geometria = new THREE.BufferGeometry();
        geometria.setAttribute("position", new THREE.BufferAttribute(posiciones, 3));
        descartables.push(geometria);
        aristas.push(new THREE.LineSegments(geometria, filo));
      }
      plantas.set(id, { piezas, aristas });
    }

    // Y se repite en cada piso que la tiene, a su cota.
    const mallas: THREE.Mesh[] = [];
    if (tareaEnAvance) {
      // ---- El avance de una tarea ----
      // Piso por piso, porque cada uno avanza por su lado: lo hecho en verde,
      // lo que falta en blanco, y lo que no lleva la tarea apenas insinuado,
      // para ubicarse. Sólo lo que la lleva se puede tocar.
      const hechas = new Set(hechasDeLaTarea.split(","));
      const empezadas = new Set(empezadasDeLaTarea.split(","));
      // Lo cargado a mano que todavía no se marcó: se pinta en amarillo
      // sobre lo pendiente, cosa por cosa hasta cubrirlo. Lo de cada piso, en
      // su piso; lo cargado sin piso, en lo que quede pendiente, del piso más
      // bajo para arriba. Se reparte con todos los pisos, aunque se mire uno,
      // para que cada cosa quede siempre igual.
      const porUbicar = new Map<string, number>(
        aManoDeLaTarea
          .split(",")
          .filter(Boolean)
          .map((par) => {
            const [piso, cantidad] = par.split(":");
            return [piso, Number(cantidad)] as const;
          })
      );
      // Si lo de a mano llega a todo lo que le falta al piso, el piso está
      // terminado y se ve como lo marcado; si no, en amarillo: hecho en parte.
      const ubicadasAMano = new Map<number, { objetos: Set<string>; completo: boolean }>();
      let sinPiso = porUbicar.get("x") ?? 0;
      for (const piso of [...pisos].sort((a, b) => a.numero - b.numero)) {
        const modelo = piso.planta ? modelos[piso.planta] : undefined;
        if (!piso.planta || !modelo) continue;
        const deAMano = new Set<string>();
        let delPiso = porUbicar.get(String(piso.numero)) ?? 0;
        if (delPiso <= 1e-9 && sinPiso <= 1e-9) continue;
        let pendiente = 0;
        let puesto = 0;
        for (const [objeto, ficha] of Object.entries(modelo.objetos)) {
          if (hechas.has(`${piso.planta}|${piso.numero}|${objeto}`)) continue;
          const medida = ficha.tareas?.find((t) => t.tarea === tareaEnAvance);
          const cuanto = medida ? cantidadEnUnidad(medida, unidadEnAvance) ?? 0 : 0;
          if (!(cuanto > 0)) continue;
          pendiente += cuanto;
          if (delPiso <= 1e-9 && sinPiso <= 1e-9) continue;
          deAMano.add(objeto);
          const deEste = Math.min(cuanto, Math.max(0, delPiso));
          delPiso -= deEste;
          const deSinPiso = Math.min(cuanto - deEste, Math.max(0, sinPiso));
          sinPiso -= deSinPiso;
          puesto += deEste + deSinPiso;
        }
        ubicadasAMano.set(piso.numero, { objetos: deAMano, completo: pendiente > 0 && casiTodo(puesto, pendiente) });
      }
      const aspecto = {
        hecho: new THREE.MeshLambertMaterial({ color: HECHO }),
        aMano: new THREE.MeshLambertMaterial({ color: HECHO_A_MANO }),
        pendiente: new THREE.MeshLambertMaterial({ color: "#f8f8f6" }),
        contexto: new THREE.MeshBasicMaterial({
          color: "#b8bcc2",
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
        }),
      };
      // El filo, del color de cómo está: lo finito —una buña— casi no es más
      // que su filo, y así también se ve hecho.
      const filoDeAvance = {
        hecho: new THREE.LineBasicMaterial({ color: "#1f6f30" }),
        aMano: new THREE.LineBasicMaterial({ color: "#b8860b" }),
        pendiente: new THREE.LineBasicMaterial({ color: "#5c5f66" }),
      };
      descartables.push(
        aspecto.hecho,
        aspecto.aMano,
        aspecto.pendiente,
        aspecto.contexto,
        filoDeAvance.hecho,
        filoDeAvance.aMano,
        filoDeAvance.pendiente
      );
      for (const piso of pisos) {
        if (soloElPiso !== null && piso.numero !== soloElPiso) continue;
        const modelo = piso.planta ? modelos[piso.planta] : undefined;
        if (!piso.planta || !modelo) continue;
        const nivel = new THREE.Group();
        nivel.position.y = piso.cota;
        const deAMano = ubicadasAMano.get(piso.numero) ?? { objetos: new Set<string>(), completo: false };
        const grupos = {
          hecho: { geometrias: [] as THREE.BufferGeometry[], objetos: [] as string[] },
          aMano: { geometrias: [] as THREE.BufferGeometry[], objetos: [] as string[] },
          pendiente: { geometrias: [] as THREE.BufferGeometry[], objetos: [] as string[] },
          contexto: { geometrias: [] as THREE.BufferGeometry[], objetos: [] as string[] },
        };
        for (const solido of modelo.solidos) {
          // La pieza que dice qué lleva manda: el cielorraso de un baño no
          // lleva su contrapiso. Y la cosa tiene que medirla en su unidad: la
          // buña es hija de la placa, pero el cielorraso no tiene metros
          // lineales de buña —los tiene la buña—.
          const medida = modelo.objetos[solido.objeto]?.tareas?.find((t) => t.tarea === tareaEnAvance);
          const lleva =
            (solido.tareas ? solido.tareas.includes(tareaEnAvance) : !!medida) &&
            !!medida &&
            (cantidadEnUnidad(medida, unidadEnAvance) ?? 0) > 0;
          const estado = !lleva
            ? "contexto"
            : hechas.has(`${piso.planta}|${piso.numero}|${solido.objeto}`)
              ? "hecho"
              : empezadas.has(`${piso.planta}|${piso.numero}|${solido.objeto}`)
                ? "aMano"
                : deAMano.objetos.has(solido.objeto)
                ? deAMano.completo
                  ? "hecho"
                  : "aMano"
                : "pendiente";
          grupos[estado].geometrias.push(geometriaDe(solido));
          grupos[estado].objetos.push(solido.objeto);
        }
        for (const estado of ["hecho", "aMano", "pendiente", "contexto"] as const) {
          const { geometrias, objetos } = grupos[estado];
          if (geometrias.length === 0) continue;
          const hasta: number[] = [];
          let triangulos = 0;
          for (const g of geometrias) {
            triangulos += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
            hasta.push(triangulos);
          }
          const fundida = mergeGeometries(geometrias);
          for (const g of geometrias) g.dispose();
          if (!fundida) continue;
          descartables.push(fundida);
          const malla = new THREE.Mesh(fundida, aspecto[estado]);
          nivel.add(malla);
          if (estado === "contexto") continue;
          const datos: DatosDeMalla = { planta: piso.planta, piso: piso.numero, clase: "muro", objetos, hasta };
          malla.userData = datos;
          mallas.push(malla);
          const bordes = new THREE.EdgesGeometry(fundida, 25);
          descartables.push(bordes);
          nivel.add(new THREE.LineSegments(bordes, filoDeAvance[estado]));
        }
        edificio.add(nivel);
      }
    }
    for (const piso of tareaEnAvance ? [] : pisos) {
      if (soloElPiso !== null && piso.numero !== soloElPiso) continue;
      const planta = piso.planta ? plantas.get(piso.planta) : undefined;
      if (!piso.planta || !planta) continue;
      const nivel = new THREE.Group();
      nivel.position.y = piso.cota;
      for (const { malla, clase, objetos, hasta, insinuada } of planta.piezas) {
        const copia = malla.clone();
        nivel.add(copia);
        // Lo que no es del rubro mirado está para ubicarse, no para tocarlo.
        if (insinuada) continue;
        const datos: DatosDeMalla = {
          planta: piso.planta,
          piso: piso.numero,
          clase,
          objetos,
          hasta,
        };
        copia.userData = datos;
        mallas.push(copia);
      }
      for (const lineas of planta.aristas) nivel.add(lineas.clone());
      edificio.add(nivel);
    }
    // El rayo las necesita con su lugar ya calculado.
    edificio.updateMatrixWorld(true);
    tocables.current = mallas;
    // Las aristas, en el mundo, para el imán de la regla. Hasta acá el
    // edificio no tiene otras líneas: el suelo y los niveles van después.
    const puntas: number[] = [];
    const punta = new THREE.Vector3();
    edificio.traverse((cosa) => {
      if (!(cosa instanceof THREE.LineSegments)) return;
      const posiciones = cosa.geometry.getAttribute("position");
      for (let i = 0; i < posiciones.count; i++) {
        punta.fromBufferAttribute(posiciones, i).applyMatrix4(cosa.matrixWorld);
        puntas.push(punta.x, punta.y, punta.z);
      }
    });
    aristasVistas.current = new Float32Array(puntas);
    nivelesVistos.current = pisos
      .filter((piso) => soloElPiso === null || piso.numero === soloElPiso)
      .map((piso) => ({ cota: piso.cota, nombre: nombreDe(piso) }));

    // El suelo, en el ±0,00 de la obra: da la referencia de qué está enterrado.
    const limites = new THREE.Box3().setFromObject(edificio);
    if (!limites.isEmpty()) {
      const lado = Math.ceil(Math.max(limites.getSize(new THREE.Vector3()).length() * 1.4, 10));
      const suelo = new THREE.GridHelper(lado, lado, "#bdbdbd", "#dedede");
      const centro = limites.getCenter(new THREE.Vector3());
      suelo.position.set(centro.x, 0, centro.z);
      edificio.add(suelo);
      descartables.push(suelo.geometry, suelo.material as THREE.Material);

      // Los niveles de piso terminado: un plano translúcido por piso, a su
      // cota y un poco más grande que el edificio, con su nombre y su NPT.
      // No se tocan: no entran en lo tocable, y la regla mide a través; pero
      // se pega a donde cortan lo que hay (`nivelesVistos`).
      if (conNiveles) {
        const tamano = limites.getSize(new THREE.Vector3());
        const margen = Math.max(1, Math.max(tamano.x, tamano.z) * 0.08);
        const plano = new THREE.PlaneGeometry(tamano.x + margen * 2, tamano.z + margen * 2);
        plano.rotateX(-Math.PI / 2);
        const borde = new THREE.EdgesGeometry(plano);
        const relleno = new THREE.MeshBasicMaterial({
          color: NIVEL,
          transparent: true,
          opacity: 0.09,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const filo = new THREE.LineBasicMaterial({ color: NIVEL, transparent: true, opacity: 0.55 });
        descartables.push(plano, borde, relleno, filo);
        for (const piso of pisos) {
          if (soloElPiso !== null && piso.numero !== soloElPiso) continue;
          const nivel = new THREE.Group();
          nivel.position.set(centro.x, piso.cota, centro.z);
          const lamina = new THREE.Mesh(plano, relleno);
          // Después de lo opaco: si no, tapa lo que tiene detrás.
          lamina.renderOrder = 2;
          nivel.add(lamina, new THREE.LineSegments(borde, filo));
          const rotulo = rotuloDeNivel(`${nombreDe(piso)} · NPT ${formatNivel(piso.cota)}`);
          // En la esquina que da a la cámara cuando se encuadra, afuera del
          // edificio: así no cae encima de lo que hay.
          rotulo.sprite.position.set(tamano.x / 2 + margen, 0.02, tamano.z / 2 + margen);
          descartables.push(rotulo);
          nivel.add(rotulo.sprite);
          edificio.add(nivel);
        }
      }
      // La cámara se acomoda sólo cuando cambia qué pisos se miran: prender
      // o apagar los cielorrasos no puede sacarla de donde se la dejó.
      const clave = String(soloElPiso);
      if (ultimoEncuadre.current !== clave) {
        ultimoEncuadre.current = clave;
        armado.encuadrar(limites);
      } else {
        armado.dibujar();
      }
    } else {
      armado.dibujar();
    }

    return () => {
      edificio.clear();
      tocables.current = [];
      for (const cosa of descartables) cosa.dispose();
    };
  }, [
    modelos,
    pisos,
    prendidas,
    soloElPiso,
    tareaEnAvance,
    hechasDeLaTarea,
    empezadasDeLaTarea,
    tareasDelRubro,
    colorDe,
    subtareasDePintura,
    aManoDeLaTarea,
    unidadEnAvance,
    conNiveles,
  ]);

  // ---- Lo elegido, resaltado ----------------------------------------------
  useEffect(() => {
    const armado = visor.current;
    if (!armado) return;
    const piso = elegido ? pisos.find((p) => p.numero === elegido.piso) : undefined;
    const modelo = elegido ? modelos[elegido.planta] : undefined;
    // Mirando un piso solo, lo elegido en otro no se resalta: quedaba flotando
    // a su cota, sin el edificio alrededor.
    if (!elegido || !piso || !modelo || (soloElPiso !== null && elegido.piso !== soloElPiso)) {
      armado.dibujar();
      return;
    }

    // Los sólidos de la cosa —un muro con una puerta son varios—, del color de
    // lo seleccionado y un pelo por delante de lo que tapan.
    //
    // Sólo los que están a la vista. Resaltar uno apagado o insinuado lo hace
    // aparecer de la nada y miente sobre qué es del rubro: tocando el piso del
    // baño mirando Aislaciones se encendía también su cielorraso de durlock,
    // que es de Cielorrasos y estaba insinuado. Lo mismo con una capa apagada.
    const seVen = new Set(prendidas.split(","));
    const delRubro = new Set(tareasDelRubro ? tareasDelRubro.split(",") : []);
    const geometrias = modelo.solidos
      .filter((s) => {
        if (s.objeto !== elegido.objeto) return false;
        // En Avance no juegan las capas de vista: se pinta por la tarea.
        if (tareaEnAvance) return !s.tareas || s.tareas.includes(tareaEnAvance);
        if (!seVen.has(CAPA_DE[s.clase])) return false;
        if (delRubro.size === 0) return true;
        const suyas = s.tareas ?? modelo.objetos[s.objeto]?.tareas?.map((t) => t.tarea) ?? [];
        return suyas.some((id) => delRubro.has(id));
      })
      .map(geometriaDe);
    const fundida = geometrias.length > 0 ? mergeGeometries(geometrias) : null;
    for (const g of geometrias) g.dispose();
    if (!fundida) {
      armado.dibujar();
      return;
    }
    const material = new THREE.MeshBasicMaterial({
      color: ACENTO,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const malla = new THREE.Mesh(fundida, material);
    malla.position.y = piso.cota;
    armado.resaltado.add(malla);
    armado.dibujar();

    return () => {
      armado.resaltado.clear();
      fundida.dispose();
      material.dispose();
      armado.dibujar();
    };
  }, [elegido, modelos, pisos, tareaEnAvance, prendidas, tareasDelRubro, soloElPiso]);

  const conPlanta = pisos.filter((p) => p.planta !== null && modelos[p.planta] !== undefined);
  const ficha = elegido ? modelos[elegido.planta]?.objetos[elegido.objeto] ?? null : null;

  /**
   * La ficha, acotada al rubro que se mira: una cosa es de varios rubros a la
   * vez —el ambiente tiene su piso, su cielorraso y sus paredes— y contarlos
   * todos mientras se mira uno desmiente el filtro. El baño mirando
   * Aislaciones muestra su cementicia y no el durlock ni el porcelanato.
   *
   * Lo que no sale de ninguna tarea —la superficie, un espesor, un nivel— es
   * lo que la cosa **es** y se muestra siempre.
   */
  const delRubroMirado = new Set(tareasDelRubro ? tareasDelRubro.split(",") : []);
  const renglonesDeLaFicha = (ficha?.renglones ?? []).flatMap(
    ([que, cuanto, partes]): [string, string][] => {
      if (delRubroMirado.size === 0 || !partes) return [[que, cuanto]];
      const suyas = partes.filter((p) => p.tarea !== null && delRubroMirado.has(p.tarea));
      return suyas.length > 0 ? [[que, suyas.map((p) => p.texto).join(" + ")]] : [];
    }
  );
  const camposDeLaFicha = (ficha?.campos ?? []).filter(
    (c) =>
      delRubroMirado.size === 0 || !c.tareas || c.tareas.some((id) => delRubroMirado.has(id))
  );
  const pisoElegido = elegido ? pisos.find((p) => p.numero === elegido.piso) ?? null : null;

  // ---- El avance de la tarea que se mira ----------------------------------
  const rubros = Array.from(new Set(tareasDeAvance.map((t) => t.rubro)));
  const tareaElegida = tareasDeAvance.find((t) => t.id === tareaVista) ?? null;
  /** Si un rubro tiene alguna tarea prendida en Ver. */
  const rubroConAlgo = (rubro: string) =>
    tareasDeAvance.some((t) => t.rubro === rubro && !tareasApagadas.includes(t.id));
  /** Lo que mide una cosa de la tarea elegida, en su unidad. */
  const cuantoDe = (planta: string, objeto: string) => {
    const t = modelos[planta]?.objetos[objeto]?.tareas?.find((x) => x.tarea === tareaElegida?.id);
    return t && tareaElegida ? cantidadEnUnidad(t, tareaElegida.unidad) ?? 0 : 0;
  };
  // Todo lo que el edificio tiene de la tarea, y lo hecho: en los pisos que
  // se miran —uno solo, o todos—, así coincide con el renglón del cómputo.
  const pisosQueSeMiran = conPlanta.filter((p) => soloElPiso === null || p.numero === soloElPiso);
  let totalDeLaTarea = 0;
  if (tareaElegida) {
    for (const p of pisosQueSeMiran) {
      for (const objeto of Object.keys(modelos[p.planta!].objetos)) totalDeLaTarea += cuantoDe(p.planta!, objeto);
    }
  }
  const marcasDeLaTarea = marcas.filter((m) => m.tarea === tareaElegida?.id);
  // Lo cargado a mano en Avances suma con lo marcado acá —los dos van de la
  // mano—, pero no tiene piso: entra mirando todos.
  // Lo cargado a mano en Avances se suma a lo marcado acá, piso por piso: es
  // lo que se hizo y no se marcó cosa por cosa. Lo sin piso entra mirando
  // todos.
  const manoPorPiso = (tareaElegida && aMano[tareaElegida.id]) || {};
  const marcadoEn = (piso: number) =>
    marcasDeLaTarea.filter((m) => m.piso === piso).reduce((s, m) => s + m.cantidad, 0);
  const pisosConAlgo =
    soloElPiso !== null
      ? [soloElPiso]
      : Array.from(
          new Set([
            ...marcasDeLaTarea.map((m) => m.piso),
            ...Object.keys(manoPorPiso)
              .filter((k) => k !== "")
              .map(Number),
          ])
        );
  const marcadoEnEl3d = pisosConAlgo.reduce((s, p) => s + marcadoEn(p), 0);
  const hechoDeLaTarea = Math.min(
    totalDeLaTarea > 0 ? totalDeLaTarea : Infinity,
    pisosConAlgo.reduce((s, p) => s + marcadoEn(p) + (manoPorPiso[String(p)] ?? 0), 0) +
      (soloElPiso === null ? manoPorPiso[""] ?? 0 : 0)
  );
  // En la barra, como en el edificio: lo marcado y los pisos que lo de a mano
  // completa, en verde; lo de a mano que no completa su piso, en amarillo.
  const totalDelPiso = (numero: number) => {
    const p = conPlanta.find((x) => x.numero === numero);
    return p ? Object.keys(modelos[p.planta!].objetos).reduce((s, o) => s + cuantoDe(p.planta!, o), 0) : 0;
  };
  const completadoAMano = pisosConAlgo.reduce((s, p) => {
    const mano = manoPorPiso[String(p)] ?? 0;
    const falta = Math.max(0, totalDelPiso(p) - marcadoEn(p));
    return mano > 0 && casiTodo(mano, falta) ? s + falta : s;
  }, 0);
  const enVerde =
    totalDeLaTarea > 0 && casiTodo(hechoDeLaTarea, totalDeLaTarea)
      ? hechoDeLaTarea
      : Math.min(hechoDeLaTarea, marcadoEnEl3d + completadoAMano);
  const aManoSinMarcar = Math.max(0, hechoDeLaTarea - enVerde);
  /**
   * Las tareas de lo elegido, con lo que mide de cada una: una ventana lleva
   * el amure de su premarco y su colocación, y cada una se tilda aparte.
   */
  // En el orden de la lista de tareas: cada subtarea detrás de su madre. Con
  // un rubro elegido arriba, sólo las de ese rubro: mirando Cielorrasos, el
  // porcelanato del mismo baño no va.
  const tareasDelElegido = tareasDeAvance.flatMap((tarea) => {
    if (vista === "ver" ? tareasApagadas.includes(tarea.id) : rubroVisto !== null && tarea.rubro !== rubroVisto)
      return [];
    const medida = ficha?.tareas?.find((x) => x.tarea === tarea.id);
    return medida ? [{ tarea, cantidad: cantidadEnUnidad(medida, tarea.unidad) }] : [];
  });
  /** Si va sangrada: es subtarea y su madre está en la lista. */
  const esHija = (tarea: TareaDeAvance) =>
    tarea.madre !== null && tareasDelElegido.some((x) => x.tarea.id === tarea.madre);
  /** Si lo elegido ya tiene hecha una tarea, y desde qué día. */
  const marcaDe = (tareaId: string) =>
    elegido
      ? marcas.find(
          (m) =>
            m.tarea === tareaId &&
            m.planta === elegido.planta &&
            m.piso === elegido.piso &&
            m.objeto === elegido.objeto
        ) ?? null
      : null;

  /** Marca o desmarca una tarea de lo elegido; el edificio vuelve con el avance rehecho. */
  const alternarHecho = (tareaId: string) => {
    if (!elegido || !marcar) return;
    const { planta, piso, objeto } = elegido;
    const hecho = marcaDe(tareaId) === null;
    // Se ve ya, con lo que mide la cosa en la unidad de la tarea, como lo
    // guarda el servidor.
    const clave = claveDeMarca({ planta, piso, objeto, tarea: tareaId });
    const medida = modelos[planta]?.objetos[objeto]?.tareas?.find((t) => t.tarea === tareaId);
    const unidad = tareasDeAvance.find((t) => t.id === tareaId)?.unidad ?? "m²";
    const cantidad = medida ? cantidadEnUnidad(medida, unidad) ?? 0 : 0;
    setAlInstante((antes) => [
      ...antes.filter((c) => c.clave !== clave),
      { clave, marca: hecho ? { planta, piso, objeto, tarea: tareaId, cantidad, fecha: dia } : null },
    ]);
    iniciarMarcado(async () => {
      const r = await marcar({ planta, piso, objeto, tarea: tareaId, hecho, fecha: dia, fechaInicio: desdeDia });
      setErrorAlMarcar(r.error ?? null);
      if (r.error) {
        // No se guardó: vuelve a como estaba.
        setAlInstante((antes) => antes.filter((c) => c.clave !== clave));
        return;
      }
      router.refresh();
    });
  };
  /** Si lo elegido no tiene hecha la tarea pero sí alguna de sus subtareas. */
  const empezadaEnElElegido = (tareaId: string) =>
    marcaDe(tareaId) === null &&
    tareasDeAvance.some((t) => t.madre === tareaId && marcaDe(t.id) !== null);

  return (
    <div style={marco}>
      {/* Una sola barra, como en un programa de 3D: a la izquierda dónde se
          está, a la derecha para qué se mira y los pisos de la obra. Lo que
          cambia qué se ve flota sobre el modelo. */}
      {/* La barra de título (mesa técnica, lib/mesa-tecnica.ts): dónde se
          está, y el 2D y el 3D como pestañas de documento. */}
      <div style={mesa.barraDeTitulo}>
        <div style={grupo}>{cabecera}</div>
        <nav style={mesa.pestanasDeVista} aria-label="Vistas">
          {/* De vuelta a la planta de la que se vino. */}
          {plantaDeOrigen && (
            <Link href={plantaDeOrigen.href} title={`Volver a ${plantaDeOrigen.nombre}`} style={mesa.pestanaDeVista}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
                <path d="M2.5 2.5h11v11h-11zM2.5 7.5h6v6M8.5 2.5v3" />
              </svg>
              {plantaDeOrigen.nombre} · 2D
            </Link>
          )}
          <span style={mesa.pestanaDeVistaActiva} aria-current="page">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 1.8 14 5v6l-6 3.2L2 11V5z" />
              <path d="M2 5l6 3.2L14 5M8 8.2v6" />
            </svg>
            Edificio · 3D
          </span>
        </nav>
      </div>
      {/* La barra de información: para qué se mira, y los pisos de la obra. */}
      <div style={mesa.barraDeInfo}>
        <div style={grupo}>
          <div style={mesa.segmentado} role="group" aria-label="Para qué se mira">
            {VISTAS.filter((v) => v.valor !== "pintar" || (pintar && pinturas.length > 0)).map((v) => (
              <button
                key={v.valor}
                type="button"
                aria-pressed={vista === v.valor}
                onClick={() => {
                  if (v.valor === "avance" && vista === "ver") {
                    const prendidos = rubros.filter((r) => rubroConAlgo(r));
                    setRubroVisto(prendidos.length === 1 ? prendidos[0] : null);
                  }
                  if (v.valor === "ver" && vista === "avance") {
                    setTareasApagadas(
                      rubroVisto === null ? [] : tareasDeAvance.filter((t) => t.rubro !== rubroVisto).map((t) => t.id)
                    );
                  }
                  setErrorAlPintar(null);
                  setVista(v.valor);
                  setElegido(null);
                }}
                style={vista === v.valor ? mesa.segmentoActivo : mesa.segmento}
              >
                {v.nombre}
              </button>
            ))}
          </div>
          <div style={mesa.divisor} />
          <button
            type="button"
            aria-pressed={midiendo}
            onClick={() => {
              if (!midiendo) setElegido(null);
              setMidiendo(!midiendo);
              setEmpezada(null);
            }}
            title={midiendo ? "Guardar la regla (Esc)" : "Medir entre dos puntos: se pega a esquinas y bordes"}
            style={midiendo ? botonDeReglaPuesto : botonDeRegla}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2.5" y="8" width="19" height="8" rx="1.5" />
              <path d="M6.5 8v3M10.2 8v4M13.8 8v3M17.5 8v4" />
            </svg>
            Medir
          </button>
        </div>
        <div style={mesa.empuje} />
        {acciones}
      </div>

      <div style={cuerpo}>
        <div style={visorConControles}>
          <div ref={caja} style={vista === "pintar" || midiendo ? { ...lienzo, cursor: "crosshair" } : lienzo} />
          {/* A la izquierda, qué se ve: las capas en Ver, y el rubro —en
              Avance, con su tarea—. */}
          {/* En Pintar, a la izquierda sólo las capas: para apagar el
              cielorraso y llegar a la pared de atrás. La pintura se elige en
              el panel de la derecha, que no tapa el modelo. */}
          {vista === "pintar" && (
            <Menu
              lado="izquierda"
              ancho="240px"
              titulo="Capas"
              abierto={conCapasAbiertas}
              alTocar={() => setConCapasAbiertas(!conCapasAbiertas)}
            >
              <ListaDeCapas ve={ve} poner={poner} />
              {filaDeNiveles}
            </Menu>
          )}

          {vista !== "pintar" && (vista === "ver" || rubros.length > 0) && (
            <Menu
              lado="izquierda"
              ancho="240px"
              titulo={vista === "ver" ? "Filtros" : "Rubro"}
              resumen={vista === "ver" ? undefined : tareaElegida?.nombre ?? rubroVisto ?? "Todos"}
              abierto={conCapasAbiertas}
              alTocar={() => setConCapasAbiertas(!conCapasAbiertas)}
            >
              {/* Dos secciones que se pliegan, y una sola abierta: el menú
                  no se hace más largo que la pantalla. */}
              {vista === "ver" && (
                <SeccionPlegable
                  titulo="Capas"
                  resumen={(() => {
                    const apagadas = OPCIONES.filter((o) => !ve(o.clave)).length;
                    return apagadas === 0 ? undefined : `${OPCIONES.length - apagadas} de ${OPCIONES.length}`;
                  })()}
                  abierta={seccionAbierta === "capas"}
                  alTocar={() => setSeccionAbierta(seccionAbierta === "capas" ? null : "capas")}
                >
                  <ListaDeCapas ve={ve} poner={poner} />
                  {filaDeNiveles}
                </SeccionPlegable>
              )}

              {/* El rubro se queda al cambiar de Ver a Avance: en Ver deja
                  sólido lo suyo y el resto insinuado, en Avance elige de qué
                  son las tareas. Sin tareas en el dibujo no hay qué filtrar. */}
              {rubros.length > 0 && (
                <div style={seccionFlotante}>
                  {/* En Ver, cada rubro con su ojo, como las capas: se
                      prenden varios a la vez, y Todos los prende o los apaga
                      juntos. En Avance, uno solo, el de las tareas. */}
                  {vista === "ver" ? (
                    <SeccionPlegable
                      titulo="Rubros"
                      resumen={
                        tareasApagadas.length === 0
                          ? undefined
                          : rubros.filter(rubroConAlgo).length === 1
                            ? rubros.find(rubroConAlgo)
                            : `${rubros.filter(rubroConAlgo).length} de ${rubros.length}`
                      }
                      abierta={seccionAbierta === "rubros"}
                      alTocar={() => setSeccionAbierta(seccionAbierta === "rubros" ? null : "rubros")}
                    >
                    <div style={seccionFlotante} role="group" aria-label="Rubros">
                      <button
                        type="button"
                        aria-pressed={tareasApagadas.length === 0}
                        onClick={() => {
                          setTareasApagadas(tareasApagadas.length === 0 ? tareasDeAvance.map((t) => t.id) : []);
                          setElegido(null);
                        }}
                        style={rubros.some(rubroConAlgo) ? filaDeCapa : filaDeCapaApagada}
                      >
                        <span style={lugarDeFlecha} />
                        <Ojo abierto={rubros.some(rubroConAlgo)} />
                        Todos
                      </button>
                      {rubros.map((r) => {
                        const suyas = tareasDeAvance.filter((t) => t.rubro === r);
                        const algo = rubroConAlgo(r);
                        const todas = suyas.every((t) => !tareasApagadas.includes(t.id));
                        const abierto = rubrosAbiertos.includes(r);
                        return (
                          <div key={r} style={seccionFlotante}>
                            <div style={filaConSolo}>
                              {/* Desplegar: sus tareas, cada una con su ojo. */}
                              <button
                                type="button"
                                aria-expanded={abierto}
                                aria-label={`${abierto ? "Plegar" : "Desplegar"} ${r}`}
                                onClick={() =>
                                  setRubrosAbiertos(abierto ? rubrosAbiertos.filter((x) => x !== r) : [...rubrosAbiertos, r])
                                }
                                style={botonDeFlecha}
                              >
                                <svg
                                  width="10"
                                  height="10"
                                  viewBox="0 0 10 10"
                                  aria-hidden="true"
                                  style={{ transform: abierto ? "rotate(90deg)" : undefined }}
                                >
                                  <path d="M3.5 2 7 5 3.5 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                              {/* El ojo del rubro: todas sus tareas juntas. A
                                  medias, más tenue. */}
                              <button
                                type="button"
                                aria-pressed={todas}
                                onClick={() => {
                                  const ids = suyas.map((t) => t.id);
                                  setTareasApagadas(
                                    todas
                                      ? [...tareasApagadas.filter((id) => !ids.includes(id)), ...ids]
                                      : tareasApagadas.filter((id) => !ids.includes(id))
                                  );
                                  setElegido(null);
                                }}
                                style={{
                                  ...(algo ? filaDeCapa : filaDeCapaApagada),
                                  ...(algo && !todas ? { color: "#6f6f6f" } : {}),
                                  // Al lado de la flecha: lo que queda, sin pasarse del menú.
                                  flex: "1 1 auto",
                                  width: "auto",
                                  minWidth: 0,
                                  paddingLeft: "2px",
                                }}
                              >
                                <Ojo abierto={algo} />
                                <span style={nombreDePiso}>{r}</span>
                              </button>
                            </div>
                            {abierto &&
                              suyas.map((t) => {
                                const prendida = !tareasApagadas.includes(t.id);
                                return (
                                  <button
                                    key={t.id}
                                    type="button"
                                    aria-pressed={prendida}
                                    title={t.nombre}
                                    onClick={() => {
                                      setTareasApagadas(
                                        prendida ? [...tareasApagadas, t.id] : tareasApagadas.filter((id) => id !== t.id)
                                      );
                                      setElegido(null);
                                    }}
                                    style={{
                                      ...(prendida ? filaDeCapa : filaDeCapaApagada),
                                      paddingLeft: t.madre ? "52px" : "38px",
                                    }}
                                  >
                                    <Ojo abierto={prendida} />
                                    <span style={nombreDePiso}>{t.nombre}</span>
                                  </button>
                                );
                              })}
                          </div>
                        );
                      })}
                    </div>
                    </SeccionPlegable>
                  ) : (
                  <div style={seccionFlotante} role="group" aria-label="Rubro">
                    {[null, ...rubros].map((cual) => (
                      <button
                        key={cual ?? ""}
                        type="button"
                        aria-pressed={rubroVisto === cual}
                        onClick={() => {
                          setRubroVisto(cual);
                          // Para ver un avance hace falta una tarea: la primera del rubro.
                          if (vista === "avance") {
                            setTareaVista(tareasDeAvance.find((t) => t.rubro === cual)?.id ?? null);
                          }
                          setElegido(null);
                        }}
                        style={rubroVisto === cual ? filaDePisoPuesta : filaDePiso}
                      >
                        <span style={nombreDePiso}>{cual ?? "Todos"}</span>
                      </button>
                    ))}
                  </div>
                  )}
                  <div style={selectores}>
                    {vista === "avance" && (
                      <select
                        value={tareaVista ?? ""}
                        onChange={(e) => {
                          setTareaVista(e.target.value || null);
                          setElegido(null);
                        }}
                        style={selector}
                        aria-label="Tarea"
                        disabled={!rubroVisto}
                      >
                        <option value="" disabled>
                          Tarea
                        </option>
                        {tareasDeAvance
                          .filter((t) => t.rubro === rubroVisto)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.madre ? `↳ ${t.nombre}` : t.nombre}
                            </option>
                          ))}
                      </select>
                    )}
                  </div>
                </div>
              )}
            </Menu>
          )}

          {/* A la derecha, los pisos apilados como en el edificio: el de
              arriba, arriba. Uno solo, o todos. */}
          <Menu
            lado="derecha"
            ancho="150px"
            titulo="Pisos"
            resumen={soloElPiso === null ? "Todos" : nombreDe(pisos.find((p) => p.numero === soloElPiso)!)}
            abierto={conPisosAbiertos}
            alTocar={() => setConPisosAbiertos(!conPisosAbiertos)}
          >
            <div style={seccionFlotante} role="group" aria-label="Piso">
              <button
                type="button"
                aria-pressed={soloElPiso === null}
                onClick={() => setSoloElPiso(null)}
                style={soloElPiso === null ? filaDePisoPuesta : filaDePiso}
              >
                Todos
              </button>
              {[...conPlanta].reverse().map((p) => (
                <button
                  key={p.numero}
                  type="button"
                  aria-pressed={soloElPiso === p.numero}
                  onClick={() => setSoloElPiso(soloElPiso === p.numero ? null : p.numero)}
                  style={soloElPiso === p.numero ? filaDePisoPuesta : filaDePiso}
                >
                  <span style={nombreDePiso}>{nombreDe(p)}</span>
                  <span style={nivelDePiso}>{formatNivel(p.cota)}</span>
                </button>
              ))}
            </div>
          </Menu>

        </div>

        <aside style={panel}>
          {vista === "pintar" ? (
            <>
              <div style={seccionFlotante} role="group" aria-label="Pintura">
                <p style={{ ...sobretitulo, marginBottom: "6px" }}>Pintura</p>
                {/* Cada subtarea debajo de su pintura, corrida: elegida sola
                    pinta sólo eso —el enduido del fondo de un mueble—. */}
                {pinturas.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={pinturaElegida === p.id}
                    onClick={() => setPinturaElegida(p.id)}
                    style={{
                      ...(pinturaElegida === p.id ? filaDePisoPuesta : filaDePiso),
                      ...(p.madre ? { paddingLeft: "22px" } : {}),
                    }}
                  >
                    <span style={{ ...muestraDeColor, background: colorDe.get(p.id) }} aria-hidden="true" />
                    <span style={{ ...nombreDePiso, flex: "1 1 auto" }}>{p.madre ? `↳ ${p.nombre}` : p.nombre}</span>
                  </button>
                ))}
              </div>
              {pintando && <p style={vacio}>Pintando…</p>}
              {errorAlPintar && <p style={errorDeCampo}>{errorAlPintar}</p>}
            </>
          ) : vista === "avance" ? (
            tareaElegida || (ficha && elegido) ? (
              <>
                {tareaElegida && (
                  <>
                    <div>
                      <p style={sobretitulo}>{tareaElegida.rubro}</p>
                      <h3 style={tituloDeFicha}>{tareaElegida.nombre}</h3>
                    </div>
                    <div style={{ display: "grid", gap: "6px" }}>
                      {/* Lo terminado en verde y, a continuación, lo cargado a
                          mano que no completa su piso, en amarillo. */}
                      <div style={{ ...barraDeAvance, display: "flex" }}>
                        <div
                          style={{
                            ...rellenoDeAvance,
                            width: `${totalDeLaTarea > 0 ? Math.min(100, (enVerde / totalDeLaTarea) * 100) : 0}%`,
                          }}
                        />
                        <div
                          style={{
                            ...rellenoDeAvance,
                            background: HECHO_A_MANO,
                            width: `${totalDeLaTarea > 0 ? Math.min(100, (aManoSinMarcar / totalDeLaTarea) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <p style={dondeEsta}>
                        {formatCantidad(hechoDeLaTarea)} de {formatCantidad(totalDeLaTarea)} {tareaElegida.unidad}
                        {totalDeLaTarea > 0 && ` · ${Math.round((hechoDeLaTarea / totalDeLaTarea) * 100)} %`}
                      </p>

                    </div>
                    {!tareaElegida.enComputo && <p style={errorDeCampo}>No está en el cómputo</p>}
                  </>
                )}
                {ficha && elegido && (
                  <div style={tareaElegida ? modificar : { display: "grid", gap: "10px" }}>
                    <div>
                      {/* De una capa por cara, la cara: a qué ambiente da. */}
                      <p style={sobretitulo}>{ficha.titulo === "Capa" ? "Cara" : ficha.titulo}</p>
                      <h3 style={tituloDeFicha}>
                        {ficha.renglones.find(([que]) => que === "Cara")?.[1] ?? (ficha.nombre || ficha.titulo)}
                      </h3>
                      {pisoElegido && <p style={dondeEsta}>{nombreDe(pisoElegido)}</p>}
                    </div>
                    {tareasDelElegido.length === 0 ? (
                      <p style={vacio}>Sin tareas.</p>
                    ) : (
                      <>
                        <ElegirFechas
                          desde={desdeDia}
                          hasta={dia}
                          alCambiar={({ desde, hasta }) => {
                            setDesdeDia(desde);
                            setDia(hasta);
                          }}
                        />
                        <ul style={tareasDeLaCosa}>
                          {tareasDelElegido.map(({ tarea, cantidad }) => {
                            const marca = marcaDe(tarea.id);
                            const sePuede = marca !== null || (tarea.enComputo && (cantidad ?? 0) > 0);
                            return (
                              <li key={tarea.id}>
                                <label
                                  style={{
                                    ...tareaDeLaCosa,
                                    ...(tarea.id === tareaElegida?.id ? tareaQueSeMira : {}),
                                    ...(esHija(tarea) ? subtareaDeLaCosa : {}),
                                    cursor: sePuede && marcar ? "pointer" : "default",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={marca !== null}
                                    disabled={!marcar || !sePuede}
                                    onChange={() => alternarHecho(tarea.id)}
                                    style={tilde}
                                  />
                                  <span style={queTarea}>
                                    <span style={nombreDeTarea}>{tarea.nombre}</span>
                                    <span style={detalleDeTarea}>
                                      {tarea.rubro}
                                      {cantidad !== null && ` · ${formatCantidad(cantidad)} ${tarea.unidad}`}
                                      {!tarea.enComputo && " · no está en el cómputo"}
                                    </span>
                                  </span>
                                  <span
                                    style={
                                      marca ? estadoHecho : empezadaEnElElegido(tarea.id) ? estadoEnCurso : estadoPendiente
                                    }
                                  >
                                    {marca ? formatDia(marca.fecha) : empezadaEnElElegido(tarea.id) ? "En curso" : "Pendiente"}
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                    {errorAlMarcar && <p style={errorDeCampo}>{errorAlMarcar}</p>}
                  </div>
                )}
              </>
            ) : (
              <p style={vacio}>Elegí un rubro y una tarea, o tocá algo del edificio.</p>
            )
          ) : ficha && elegido ? (
            <>
              <div>
                <p style={sobretitulo}>{ficha.titulo}</p>
                <h3 style={tituloDeFicha}>{ficha.nombre || ficha.titulo}</h3>
                {pisoElegido && (
                  <p style={dondeEsta}>
                    {nombreDe(pisoElegido)} · NPT {formatNivel(pisoElegido.cota)}
                  </p>
                )}
              </div>
              <dl style={lista}>
                {renglonesDeLaFicha.map(([que, cuanto]) => (
                  <div key={que} style={renglon}>
                    <dt style={queEs}>{que}</dt>
                    <dd style={cuantoEs}>{cuanto}</dd>
                  </div>
                ))}
              </dl>
              {camposDeLaFicha.length > 0 && (
                <div style={modificar}>
                  <p style={sobretitulo}>Modificar{guardando ? " · guardando…" : ""}</p>
                  {camposDeLaFicha.map((campo) => (
                    <CampoEditable
                      key={`${elegido.planta}|${elegido.objeto}|${campo.clave}`}
                      campo={campo}
                      alGuardar={(valor) => guardarCampo(campo.clave, valor)}
                    />
                  ))}
                  {errorAlEditar && <p style={errorDeCampo}>{errorAlEditar}</p>}
                  <p style={notaDeCampo}>
                    Se guarda al salir del campo o con Enter, en todos los pisos que son esta
                    planta.
                  </p>
                </div>
              )}
              <Link href={`${rutaDePlantas}/${elegido.planta}`} style={enlace}>
                Abrir su planta para editarla
              </Link>
            </>
          ) : (
            <p style={vacio}>Tocá un muro, una abertura, un piso o una pieza de la estructura para ver qué es.</p>
          )}
        </aside>
      </div>

      {/* La barra de estado: lo que mide la regla, siempre en el mismo lugar,
          sin tapar el modelo. Mientras se mueve el mouse, lo de ese momento
          (`lecturaEnVivo`); si no, la última medida. */}
      <div style={mesa.barraDeEstado}>
        {midiendo && (
          <span style={{ color: VIOLETA, fontWeight: 600 }}>
            {empezada ? "Tocá el segundo punto" : "Tocá el primer punto"}
          </span>
        )}
        <span ref={lecturaEnVivo} style={lecturaDeRegla} />
        {!empezada && ultimaMedida && (
          <span style={lecturaDeRegla}>
            <span>{medidas.length === 1 ? "Medida" : "Última"}</span>
            <strong style={{ color: VIOLETA }}>{formatMetros(ultimaMedida.a.distanceTo(ultimaMedida.b))}</strong>
            <span>
              En planta{" "}
              {formatMetros(Math.hypot(ultimaMedida.b.x - ultimaMedida.a.x, ultimaMedida.b.z - ultimaMedida.a.z))}
            </span>
            <span>En altura {formatMetros(Math.abs(ultimaMedida.b.y - ultimaMedida.a.y))}</span>
            <span>
              De {nivelConNpt(ultimaMedida.a.y, pisos)} a {nivelConNpt(ultimaMedida.b.y, pisos)}
            </span>
          </span>
        )}
        <div style={mesa.empuje} />
        {midiendo && (
          <span style={ayudaDeRegla}>
            {empezada ? "Esc lo suelta" : medidas.length > 0 ? "Supr borra la última · Esc guarda la regla" : "Esc guarda la regla"}
          </span>
        )}
        {medidas.length > 0 && (
          <button type="button" onClick={() => setMedidas([])} style={botonDeRegla}>
            {medidas.length === 1 ? "Borrar la medida" : `Borrar las ${medidas.length} medidas`}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Una medida de lo elegido, para corregirla ahí mismo.
 *
 * No guarda con cada tecla: rehacer el edificio a cada letra lo haría saltar
 * mientras se escribe "2,6". Guarda al salir del campo o con Enter, y sólo si
 * lo escrito es una medida que sirve y distinta de la que había; si no, el
 * campo vuelve a mostrar la que tiene.
 */
function CampoEditable({
  campo,
  alGuardar,
}: {
  campo: Campo;
  alGuardar: (valor: number | null) => void;
}) {
  const comoTexto = (valor: number | null) => (valor === null ? "" : String(valor));
  const [texto, setTexto] = useState(comoTexto(campo.valor));
  const [visto, setVisto] = useState(campo.valor);

  // Cuando el edificio vuelve del servidor con el valor nuevo, el campo lo
  // sigue.
  if (visto !== campo.valor) {
    setVisto(campo.valor);
    setTexto(comoTexto(campo.valor));
  }

  const confirmar = () => {
    if (texto.trim() === "") {
      // Vacío es "lo que le toca sola", donde eso existe.
      if (campo.vacio !== undefined && campo.valor !== null) alGuardar(null);
      else setTexto(comoTexto(campo.valor));
      return;
    }
    const n = Number(texto.replace(",", "."));
    const sirve =
      Number.isFinite(n) && (campo.conSigno || (campo.desdeCero ? n >= 0 : n > 0));
    if (!sirve) {
      setTexto(comoTexto(campo.valor));
      return;
    }
    if (n !== campo.valor) alGuardar(n);
  };

  return (
    <label style={campoEditable}>
      <span style={queEs}>{campo.nombre}</span>
      <input
        type="text"
        inputMode="decimal"
        value={texto}
        placeholder={campo.vacio}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setTexto(comoTexto(campo.valor));
          }
        }}
        style={ui.input}
      />
    </label>
  );
}

/** Lo que una malla dice de sí misma al tocarla. */
type DatosDeMalla = {
  planta: string;
  piso: number;
  clase: ClaseDeSolido;
  /** De qué cosa es cada sólido fundido en ella, en orden. */
  objetos: string[];
  /** En qué triángulo termina cada uno. */
  hasta: number[];
};

/** La geometría de un sólido: su huella levantada entre sus dos alturas. */
/**
 * Un menú que flota en una esquina de arriba del modelo. Cerrado es sólo su
 * botón —el nombre y lo que está elegido—, para no tapar el edificio;
 * tocándolo se despliega debajo.
 */
function Menu({
  lado,
  ancho,
  titulo,
  resumen,
  abierto,
  alTocar,
  children,
}: {
  lado: "izquierda" | "derecha";
  /** El ancho desplegado: cerrado mide lo que su botón. */
  ancho: string;
  titulo: string;
  resumen?: string;
  abierto: boolean;
  alTocar: () => void;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        ...flotante,
        ...(lado === "izquierda" ? { left: "12px" } : { right: "12px" }),
        ...(abierto ? { width: ancho } : { maxWidth: "260px" }),
      }}
    >
      <button type="button" aria-expanded={abierto} onClick={alTocar} style={cabezaDeMenu}>
        <span style={tituloDeMenu}>{titulo}</span>
        {resumen && <span style={resumenDeMenu}>{resumen}</span>}
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          aria-hidden="true"
          style={{ flex: "0 0 auto", marginLeft: "auto", transform: abierto ? "rotate(180deg)" : undefined }}
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {abierto && <div style={cuerpoDeMenu}>{children}</div>}
    </div>
  );
}

/**
 * Los colores de las pinturas: bien distintos entre sí y que se lean sobre el
 * gris de la maqueta. Más que las pinturas que suele haber en el catálogo.
 */
/** Sin cargas a mano: siempre el mismo objeto. */
const SIN_CARGAS: Record<string, Record<string, number>> = {};
const SIN_MARCAS: MarcaDeAvance[] = [];

/** Qué marca es: una tarea en una cosa de una planta, en un piso. */
function claveDeMarca(m: Pick<MarcaDeAvance, "planta" | "piso" | "objeto" | "tarea">): string {
  return `${m.planta}|${m.piso}|${m.objeto}|${m.tarea}`;
}

/** Sin pinturas: siempre la misma lista vacía, así los colores no se rehacen. */
const SIN_PINTURAS: { id: string; nombre: string; madre: string | null }[] = [];

const PALETA_DE_PINTURAS = [
  "#3f86d4",
  "#e16fa3",
  "#4fae6e",
  "#e0a030",
  "#9467d6",
  "#2fb0b0",
  "#e0703f",
  "#86a530",
  "#c4425f",
  "#5c6fd6",
  "#a9824d",
  "#59b8e6",
];

/**
 * El color de cada pintura de la lista. Cada una arranca en el que le toca por
 * su id —así no cambia cuando se agrega otra al catálogo— y, si ya lo tiene
 * otra, pasa al siguiente libre: en la lista no hay dos iguales.
 */
function coloresDePinturas(pinturas: { id: string }[]): Map<string, string> {
  const colores = new Map<string, string>();
  const usados = new Set<number>();
  for (const { id } of pinturas) {
    let suma = 0;
    for (const letra of id) suma = (suma * 31 + letra.charCodeAt(0)) >>> 0;
    let i = suma % PALETA_DE_PINTURAS.length;
    for (let vueltas = 0; usados.has(i) && vueltas < PALETA_DE_PINTURAS.length; vueltas++) {
      i = (i + 1) % PALETA_DE_PINTURAS.length;
    }
    usados.add(i);
    colores.set(id, PALETA_DE_PINTURAS[i]);
  }
  return colores;
}

/**
 * Las capas de vista del 3D, como en un programa de modelado: cada una con su
 * ojo, las subcapas corridas debajo de la suya (los cajones, debajo de los
 * cielorrasos) y, a la derecha, **ver sólo esa**: apaga las demás. Tocado de
 * nuevo, vuelve todo como estaba antes.
 *
 * Una subcapa se prende y se apaga sola, aparte de su madre: así se ven sólo
 * los cajones, sin el cielorraso que los tapa.
 */
function ListaDeCapas({
  ve,
  poner,
}: {
  ve: (capa: CapaDeVista) => boolean;
  poner: (capa: CapaDeVista, prendida: boolean) => void;
}) {
  /** Cómo estaban antes de ver sólo una, para volver. */
  const [antes, setAntes] = useState<Record<string, boolean> | null>(null);
  const esSola = (clave: CapaDeVista) => ve(clave) && OPCIONES.every((o) => o.clave === clave || !ve(o.clave));
  const soloEsta = (clave: CapaDeVista) => {
    if (esSola(clave)) {
      for (const o of OPCIONES) poner(o.clave, antes ? antes[o.clave] ?? true : true);
      setAntes(null);
      return;
    }
    if (!antes) setAntes(Object.fromEntries(OPCIONES.map((o) => [o.clave, ve(o.clave)])));
    for (const o of OPCIONES) poner(o.clave, o.clave === clave);
  };
  return (
    <div style={seccionFlotante}>
      {OPCIONES.map((o) => {
        const prendida = ve(o.clave);
        const sola = esSola(o.clave);
        return (
          <div key={o.clave} style={filaConSolo}>
            <button
              type="button"
              aria-pressed={prendida}
              onClick={() => poner(o.clave, !prendida)}
              style={{
                ...(prendida ? filaDeCapa : filaDeCapaApagada),
                ...(o.madre ? { paddingLeft: "28px" } : {}),
              }}
            >
              <Ojo abierto={prendida} />
              {o.nombre}
            </button>
            <button
              type="button"
              aria-pressed={sola}
              onClick={() => soloEsta(o.clave)}
              title={sola ? "Volver a ver todas" : `Ver sólo ${o.nombre.toLowerCase()}`}
              aria-label={sola ? "Volver a ver todas" : `Ver sólo ${o.nombre}`}
              style={sola ? botonSoloPuesto : botonSolo}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <circle cx="7" cy="7" r="1.8" fill="currentColor" />
              </svg>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Una sección del menú que se pliega: su rótulo con lo que tiene apagado y una
 * flechita, y debajo lo suyo sólo si está abierta.
 */
function SeccionPlegable({
  titulo,
  resumen,
  abierta,
  alTocar,
  children,
}: {
  titulo: string;
  resumen?: string;
  abierta: boolean;
  alTocar: () => void;
  children: ReactNode;
}) {
  return (
    <div style={seccionFlotante}>
      <button type="button" aria-expanded={abierta} onClick={alTocar} style={cabezaDeSeccion}>
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden="true"
          style={{ flex: "0 0 auto", transform: abierta ? "rotate(90deg)" : undefined }}
        >
          <path d="M3.5 2 7 5 3.5 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span style={tituloDeMenu}>{titulo}</span>
        {resumen && <span style={resumenDeSeccion}>{resumen}</span>}
      </button>
      {abierta && children}
    </div>
  );
}

/** Prendida o apagada, como en las capas de cualquier programa de dibujo. */
function Ojo({ abierto }: { abierto: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: "0 0 auto" }}>
      <path
        d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {abierto ? (
        <circle cx="8" cy="8" r="2" fill="currentColor" />
      ) : (
        <path d="M2.5 13.5 13.5 2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      )}
    </svg>
  );
}

/**
 * El rótulo de un nivel: su texto en una etiqueta blanca, de cara a la cámara
 * desde donde se la mire y **del mismo tamaño en pantalla** a cualquier
 * distancia, como una cota. Devuelve con qué soltar lo que ocupa. También es
 * el número de una medida de la regla, en violeta y centrado en su punto.
 */
function rotuloDeNivel(texto: string, color: string = NIVEL, centrado = false) {
  const lienzo2d = document.createElement("canvas");
  const contexto = lienzo2d.getContext("2d");
  const alto = 64;
  const fuente = "600 34px system-ui, sans-serif";
  let medida = 300;
  if (contexto) {
    contexto.font = fuente;
    medida = Math.ceil(contexto.measureText(texto).width) + 32;
  }
  lienzo2d.width = medida;
  lienzo2d.height = alto;
  if (contexto) {
    contexto.fillStyle = "rgba(255, 255, 255, 0.92)";
    contexto.fillRect(0, 0, medida, alto);
    contexto.font = fuente;
    if (centrado) {
      contexto.strokeStyle = color;
      contexto.lineWidth = 3;
      contexto.strokeRect(1.5, 1.5, medida - 3, alto - 3);
    }
    contexto.fillStyle = color;
    contexto.textBaseline = "middle";
    contexto.fillText(texto, 16, alto / 2);
  }
  const textura = new THREE.CanvasTexture(lienzo2d);
  textura.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: textura, depthTest: false, sizeAttenuation: false });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 11;
  // Anclado por su esquina de abajo a la izquierda: arranca en la del plano.
  // El de una medida, por su centro: en el medio de la recta.
  sprite.center.set(centrado ? 0.5 : 0, centrado ? 0.5 : 0);
  // Sin atenuar, la escala es una fracción de lo que se ve: unos 20 px de
  // alto en una pantalla común.
  const altoEnPantalla = 0.024;
  sprite.scale.set((altoEnPantalla * medida) / alto, altoEnPantalla, 1);
  return {
    sprite,
    dispose: () => {
      textura.dispose();
      material.dispose();
    },
  };
}

/**
 * Las marcas de la regla, de cara a la cámara y del mismo tamaño en pantalla:
 * dónde caería el punto —lleno en una esquina, un aro con su centro en un
 * borde, un aro solo en una cara, como el imán del 2D— y la punta de una
 * medida tomada.
 */
function marcaDeLaRegla(tipo: Apunte["donde"] | "punta") {
  const lado = 64;
  const lienzo2d = document.createElement("canvas");
  lienzo2d.width = lado;
  lienzo2d.height = lado;
  const contexto = lienzo2d.getContext("2d");
  if (contexto) {
    const c = lado / 2;
    const circulo = (radio: number) => {
      contexto.beginPath();
      contexto.arc(c, c, radio, 0, Math.PI * 2);
    };
    if (tipo === "esquina" || tipo === "punta") {
      circulo(tipo === "punta" ? 22 : 26);
      contexto.fillStyle = "#ffffff";
      contexto.fill();
      circulo(tipo === "punta" ? 15 : 19);
      contexto.fillStyle = VIOLETA;
      contexto.fill();
    } else {
      circulo(22);
      contexto.lineWidth = 7;
      contexto.strokeStyle = "#ffffff";
      contexto.stroke();
      contexto.lineWidth = 4;
      contexto.strokeStyle = VIOLETA;
      contexto.stroke();
      if (tipo === "borde") {
        circulo(7);
        contexto.fillStyle = VIOLETA;
        contexto.fill();
      }
      // A escuadra: la te invertida de la perpendicular, adentro del aro.
      if (tipo === "perpendicular") {
        contexto.beginPath();
        contexto.moveTo(c - 11, c + 9);
        contexto.lineTo(c + 11, c + 9);
        contexto.moveTo(c, c + 9);
        contexto.lineTo(c, c - 12);
        contexto.stroke();
      }
    }
  }
  const textura = new THREE.CanvasTexture(lienzo2d);
  textura.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: textura, depthTest: false, sizeAttenuation: false });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 12;
  // Sin atenuar, la escala es una fracción de lo que se ve: unos 15 px.
  const enPantalla = tipo === "punta" ? 0.012 : 0.018;
  sprite.scale.set(enPantalla, enPantalla, 1);
  return {
    sprite,
    dispose: () => {
      textura.dispose();
      material.dispose();
    },
  };
}

/**
 * Dónde cae un punto de la regla: la esquina que se vea a menos de
 * `IMAN_DE_LA_REGLA.esquina` píxeles del mouse; si no hay, el punto del borde
 * más cercano a menos de `IMAN_DE_LA_REGLA.borde`; si no, donde el rayo da en
 * la cara. Las esquinas y los bordes son las aristas que se ven (`bordes`) y
 * los vértices del triángulo tocado, porque donde se juntan dos cosas del
 * mismo material no hay arista pero sí esquina.
 *
 * Donde un volumen atraviesa a otro —un tabique que pasa por una viga— no
 * hay arista dibujada, y también pega: en el punto donde una arista perfora
 * la cara tocada, o donde tres caras se juntan ("cruce", como una esquina), y
 * a lo largo de la línea en que la cara tocada se encuentra con otra de las
 * que se ven alrededor del mouse ("encuentro", como un borde). Y con el
 * primer punto puesto (`desde`), el segundo cae al pie de la perpendicular
 * a la cara tocada si el mouse anda cerca: la distancia del punto a la cara.
 *
 * Los niveles de piso terminado (`cotas`) también atraen ("nivel"), aunque
 * ahí no haya nada dibujado —el piso terminado queda arriba de la losa—:
 * el punto donde una arista cruza esa altura, como una esquina, y la línea
 * en que la cara tocada la corta, como un borde.
 *
 * Se mide en pantalla sin proyectar nada: lo que un punto se aparta del rayo
 * dividido lo lejos que está es un ángulo, y `porPixel` es el ángulo de un
 * píxel. `seVe` dice si un punto no queda tapado; lo que está antes de la
 * cara tocada, o en ella, se ve sin preguntar. `enCara` dice si un punto
 * está sobre algo que se ve —el plano de una cara sigue más allá de ella—, y
 * `alrededor` da lo que se ve en un anillo en torno al mouse; se lo pide
 * sólo si no hubo esquina ni borde, porque son varios rayos más.
 */
function pegarLaRegla(
  rayo: THREE.Ray,
  porPixel: number,
  bordes: Float32Array,
  toque: THREE.Intersection | undefined,
  seVe: (punto: THREE.Vector3) => boolean,
  enCara: (punto: THREE.Vector3) => boolean,
  alrededor: () => THREE.Intersection[],
  desde: THREE.Vector3 | null,
  cotas: number[]
): Apunte | null {
  const o = rayo.origin;
  const d = rayo.direction;
  const v = new THREE.Vector3();
  /** Cuántos píxeles se aparta un punto del mouse. */
  const desvio = (x: number, y: number, z: number) => {
    v.set(x - o.x, y - o.y, z - o.z);
    const adelante = v.dot(d);
    if (adelante <= 0) return Infinity;
    return Math.sqrt(Math.max(0, v.lengthSq() - adelante * adelante)) / adelante / porPixel;
  };
  const elMasCercanoQueSeVe = (candidatos: { punto: THREE.Vector3; px: number }[]) => {
    candidatos.sort((x, y) => x.px - y.px);
    // Unos pocos: cada uno que hay que preguntar es un rayo más.
    return (
      candidatos
        .slice(0, 4)
        .find((c) => (toque && c.punto.distanceTo(o) <= toque.distance + 0.05) || seVe(c.punto))?.punto ?? null
    );
  };

  const esquinas: { punto: THREE.Vector3; px: number }[] = [];
  const probarEsquina = (x: number, y: number, z: number) => {
    const px = desvio(x, y, z);
    if (px < IMAN_DE_LA_REGLA.esquina) esquinas.push({ punto: new THREE.Vector3(x, y, z), px });
  };
  for (let i = 0; i < bordes.length; i += 3) probarEsquina(bordes[i], bordes[i + 1], bordes[i + 2]);
  const posiciones = toque ? (toque.object as THREE.Mesh).geometry?.getAttribute("position") : undefined;
  if (toque?.face && posiciones) {
    for (const i of [toque.face.a, toque.face.b, toque.face.c]) {
      const p = new THREE.Vector3().fromBufferAttribute(posiciones, i).applyMatrix4(toque.object.matrixWorld);
      probarEsquina(p.x, p.y, p.z);
    }
  }
  const esquina = elMasCercanoQueSeVe(esquinas);
  if (esquina) return { punto: esquina, donde: "esquina" };

  // La cara tocada, como plano: por dónde pasa y hacia dónde mira.
  const planoDe = (t: THREE.Intersection) =>
    t.face
      ? new THREE.Plane().setFromNormalAndCoplanarPoint(
          t.face.normal.clone().transformDirection(t.object.matrixWorld),
          t.point
        )
      : null;
  const tocada = toque ? planoDe(toque) : null;
  /** La línea en que se cortan dos planos; nada si son casi paralelos, que
   *  no se cortan cerca. */
  const lineaEntre = (uno: THREE.Plane, otro: THREE.Plane) => {
    const rumbo = new THREE.Vector3().crossVectors(uno.normal, otro.normal);
    const seno2 = rumbo.lengthSq();
    if (seno2 < 0.01) return null;
    // Un punto de la línea: el que cumple los dos planos.
    const punto = new THREE.Vector3()
      .crossVectors(otro.normal, rumbo)
      .multiplyScalar(-uno.constant)
      .add(new THREE.Vector3().crossVectors(rumbo, uno.normal).multiplyScalar(-otro.constant))
      .divideScalar(seno2);
    return { punto, rumbo: rumbo.normalize() };
  };
  /** Cuánto se aparta del mouse una línea, y el punto de ella más cercano. */
  const sobreLinea = ({ punto, rumbo }: { punto: THREE.Vector3; rumbo: THREE.Vector3 }) => {
    const lejos = 1e4;
    const desdeAhi = punto.clone().addScaledVector(rumbo, -lejos);
    const hastaAhi = punto.clone().addScaledVector(rumbo, lejos);
    const enElRayo = new THREE.Vector3();
    const enLaLinea = new THREE.Vector3();
    const enDistancia = Math.sqrt(rayo.distanceSqToSegment(desdeAhi, hastaAhi, enElRayo, enLaLinea));
    const adelante = enElRayo.distanceTo(o);
    return adelante <= 1e-6 ? null : { punto: enLaLinea, px: enDistancia / adelante / porPixel };
  };
  const elPrimeroEnCara = (candidatos: { punto: THREE.Vector3; px: number }[]) => {
    candidatos.sort((x, y) => x.px - y.px);
    return candidatos.slice(0, 4).find((c) => enCara(c.punto))?.punto ?? null;
  };

  // Dónde una arista perfora la cara tocada: el filo de un tabique que sale
  // de una viga. Tiene que cruzarla de lado a lado, no apoyarse en ella.
  if (tocada) {
    const cruces: { punto: THREE.Vector3; px: number }[] = [];
    const n = tocada.normal;
    for (let i = 0; i < bordes.length; i += 6) {
      const da = n.x * bordes[i] + n.y * bordes[i + 1] + n.z * bordes[i + 2] + tocada.constant;
      const db = n.x * bordes[i + 3] + n.y * bordes[i + 4] + n.z * bordes[i + 5] + tocada.constant;
      if (da * db >= 0 || Math.abs(da) < 0.002 || Math.abs(db) < 0.002) continue;
      const t = da / (da - db);
      const x = bordes[i] + (bordes[i + 3] - bordes[i]) * t;
      const y = bordes[i + 1] + (bordes[i + 4] - bordes[i + 1]) * t;
      const z = bordes[i + 2] + (bordes[i + 5] - bordes[i + 2]) * t;
      const px = desvio(x, y, z);
      if (px < IMAN_DE_LA_REGLA.esquina) cruces.push({ punto: new THREE.Vector3(x, y, z), px });
    }
    const cruce = elPrimeroEnCara(cruces);
    if (cruce) return { punto: cruce, donde: "cruce" };
  }

  // Dónde una arista cruza un nivel de piso terminado: el filo de una
  // columna a la altura del piso.
  const enNivel: { punto: THREE.Vector3; px: number }[] = [];
  for (const cota of cotas) {
    for (let i = 0; i < bordes.length; i += 6) {
      const da = bordes[i + 1] - cota;
      const db = bordes[i + 4] - cota;
      if (da * db >= 0 || Math.abs(da) < 0.002 || Math.abs(db) < 0.002) continue;
      const t = da / (da - db);
      const x = bordes[i] + (bordes[i + 3] - bordes[i]) * t;
      const z = bordes[i + 2] + (bordes[i + 5] - bordes[i + 2]) * t;
      const px = desvio(x, cota, z);
      if (px < IMAN_DE_LA_REGLA.esquina) enNivel.push({ punto: new THREE.Vector3(x, cota, z), px });
    }
  }
  const nivel = elMasCercanoQueSeVe(enNivel);
  if (nivel) return { punto: nivel, donde: "nivel" };

  // A escuadra de la cara desde el primer punto. Con el mouse encima gana
  // a los bordes; algo más lejos, sólo si no hay borde.
  let pie: { punto: THREE.Vector3; px: number } | null = null;
  if (tocada && desde) {
    const punto = tocada.projectPoint(desde, new THREE.Vector3());
    const px = desvio(punto.x, punto.y, punto.z);
    if (punto.distanceTo(desde) > 0.001 && px < IMAN_DE_LA_REGLA.perpendicular && enCara(punto)) {
      pie = { punto, px };
    }
  }
  if (pie && pie.px < IMAN_DE_LA_REGLA.borde) return { punto: pie.punto, donde: "perpendicular" };

  const enRayo = new THREE.Vector3();
  const enBorde = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const sobreBordes: { punto: THREE.Vector3; px: number }[] = [];
  for (let i = 0; i < bordes.length; i += 6) {
    a.set(bordes[i], bordes[i + 1], bordes[i + 2]);
    b.set(bordes[i + 3], bordes[i + 4], bordes[i + 5]);
    const enDistancia = Math.sqrt(rayo.distanceSqToSegment(a, b, enRayo, enBorde));
    const adelante = enRayo.distanceTo(o);
    if (adelante <= 1e-6) continue;
    const px = enDistancia / adelante / porPixel;
    if (px < IMAN_DE_LA_REGLA.borde) sobreBordes.push({ punto: enBorde.clone(), px });
  }
  const borde = elMasCercanoQueSeVe(sobreBordes);
  if (borde) return { punto: borde, donde: "borde" };

  // Dónde la cara tocada corta un nivel de piso terminado: la altura del
  // piso marcada sobre una columna o un tabique.
  if (tocada) {
    const alNivel: { punto: THREE.Vector3; px: number }[] = [];
    for (const cota of cotas) {
      const linea = lineaEntre(tocada, new THREE.Plane(new THREE.Vector3(0, 1, 0), -cota));
      const cerca = linea && sobreLinea(linea);
      if (cerca && cerca.px < IMAN_DE_LA_REGLA.borde) alNivel.push(cerca);
    }
    const sobreElNivel = elPrimeroEnCara(alNivel);
    if (sobreElNivel) return { punto: sobreElNivel, donde: "nivel" };
  }

  // Dónde la cara tocada se encuentra con las otras que se ven alrededor:
  // la línea en que el tabique sale de la viga, que no es arista de ninguno.
  if (tocada) {
    const otras: { plano: THREE.Plane; visto: THREE.Vector3; lejos: number }[] = [];
    for (const t of alrededor()) {
      const plano = planoDe(t);
      if (!plano) continue;
      const mismo = (p: THREE.Plane) =>
        Math.abs(p.normal.dot(plano.normal)) > 0.999 &&
        Math.abs(p.distanceToPoint(t.point)) < 0.002;
      if (!mismo(tocada) && !otras.some((otra) => mismo(otra.plano))) {
        otras.push({ plano, visto: t.point, lejos: t.distance });
      }
    }
    const lineas: { punto: THREE.Vector3; rumbo: THREE.Vector3; con: THREE.Plane }[] = [];
    for (const { plano: otra, visto, lejos } of otras) {
      const linea = lineaEntre(tocada, otra);
      if (!linea) continue;
      const { punto, rumbo } = linea;
      // El plano de una cara sigue más allá de ella: una pared del fondo,
      // que se ve por al lado de la cara tocada, no se encuentra con ésta
      // aunque su plano la corte. Lo que se vio de la otra cara tiene que
      // estar al lado de la línea.
      const aLaLinea = visto.clone().sub(punto);
      aLaLinea.addScaledVector(rumbo, -aLaLinea.dot(rumbo));
      if (aLaLinea.length() > 40 * porPixel * lejos) continue;
      lineas.push({ punto, rumbo, con: otra });
    }
    // Tres caras en un punto: el rincón del cruce.
    const rincones: { punto: THREE.Vector3; px: number }[] = [];
    for (const linea of lineas) {
      for (const { plano: tercera } of otras) {
        if (tercera === linea.con) continue;
        const haciaElPlano = tercera.normal.dot(linea.rumbo);
        if (Math.abs(haciaElPlano) < 0.1) continue;
        const punto = linea.punto
          .clone()
          .addScaledVector(linea.rumbo, -tercera.distanceToPoint(linea.punto) / haciaElPlano);
        const px = desvio(punto.x, punto.y, punto.z);
        if (px < IMAN_DE_LA_REGLA.esquina) rincones.push({ punto, px });
      }
    }
    const rincon = elPrimeroEnCara(rincones);
    if (rincon) return { punto: rincon, donde: "cruce" };

    const encuentros: { punto: THREE.Vector3; px: number }[] = [];
    for (const linea of lineas) {
      const cerca = sobreLinea(linea);
      if (cerca && cerca.px < IMAN_DE_LA_REGLA.borde) encuentros.push(cerca);
    }
    const encuentro = elPrimeroEnCara(encuentros);
    if (encuentro) return { punto: encuentro, donde: "encuentro" };
  }

  if (pie) return { punto: pie.punto, donde: "perpendicular" };

  return toque ? { punto: toque.point.clone(), donde: "cara" } : null;
}

/** Un nivel, con el nombre del piso si es justo su piso terminado. */
function nivelConNpt(y: number, pisos: PisoEn3D[]) {
  const piso = pisos.find((p) => Math.abs(p.cota - y) < 0.0015);
  return piso ? `NPT de ${nombreDe(piso)} ${formatNivel(piso.cota)}` : formatNivel(y);
}

/** Lo que mide una medida: en total, en planta y en altura. */
function lecturaDeMedida(a: THREE.Vector3, b: THREE.Vector3) {
  return [
    formatMetros(a.distanceTo(b)),
    `En planta ${formatMetros(Math.hypot(b.x - a.x, b.z - a.z))}`,
    `En altura ${formatMetros(Math.abs(b.y - a.y))}`,
  ].join(" · ");
}

function geometriaDe(solido: Solido): THREE.BufferGeometry {
  const n = solido.puntos.length / 2;
  const fondo = solido.fondo && solido.fondo.length === n ? solido.fondo : null;
  const techo = solido.techo && solido.techo.length === n ? solido.techo : null;
  if (fondo || techo) {
    return conFondoInclinado(solido, fondo ?? new Array(n).fill(solido.desde), techo ?? new Array(n).fill(solido.hasta));
  }
  const forma = new THREE.Shape();
  for (let i = 0; i < solido.puntos.length; i += 2) {
    // La y del plano crece hacia abajo; la de la forma, hacia arriba.
    const x = solido.puntos[i];
    const y = -solido.puntos[i + 1];
    if (i === 0) forma.moveTo(x, y);
    else forma.lineTo(x, y);
  }
  const geometria = new THREE.ExtrudeGeometry(forma, {
    depth: solido.hasta - solido.desde,
    bevelEnabled: false,
  });
  // Se levanta acostada: girarla la para, y queda con la y del plano hacia
  // el fondo y la altura hacia arriba.
  geometria.rotateX(-Math.PI / 2);
  geometria.translate(0, solido.desde, 0);
  return geometria;
}

/**
 * Un prisma con el fondo inclinado —un escalón, que sigue la losa rampa—: la
 * tapa a `hasta`, el fondo con una altura por esquina y los costados entre
 * los dos. Con las mismas cosas que la de `ExtrudeGeometry` (posición,
 * normal y uv, sin índice) para que se funda con las demás. La huella es
 * convexa: cada triángulo se da vuelta, si hace falta, para que mire afuera.
 */
function conFondoInclinado(solido: Solido, fondo: number[], techo: number[]): THREE.BufferGeometry {
  const n = fondo.length;
  const arriba: THREE.Vector3[] = [];
  const abajo: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    // En el modelo la y del plano es la z, y la altura la y. La tapa también
    // puede ir inclinada: la cara de la pirámide de una base.
    arriba.push(new THREE.Vector3(solido.puntos[2 * i], techo[i], solido.puntos[2 * i + 1]));
    abajo.push(new THREE.Vector3(solido.puntos[2 * i], fondo[i], solido.puntos[2 * i + 1]));
  }
  const centro = new THREE.Vector3();
  for (const v of [...arriba, ...abajo]) centro.add(v);
  centro.divideScalar(2 * n);

  const posiciones: number[] = [];
  const triangulo = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (normal.lengthSq() < 1e-14) return;
    const medio = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3).sub(centro);
    const [p, q, r] = normal.dot(medio) >= 0 ? [a, b, c] : [a, c, b];
    posiciones.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  };
  for (let i = 1; i + 1 < n; i++) {
    triangulo(arriba[0], arriba[i], arriba[i + 1]);
    triangulo(abajo[0], abajo[i], abajo[i + 1]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    triangulo(arriba[i], arriba[j], abajo[j]);
    triangulo(arriba[i], abajo[j], abajo[i]);
  }

  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(posiciones, 3));
  geometria.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((posiciones.length / 3) * 2).fill(0), 2));
  geometria.computeVertexNormals();
  return geometria;
}

/** Si un punto del plano está adentro de una huella dada como x0, y0, x1, y1… */
function adentroDe(p: { x: number; y: number }, puntos: number[]) {
  let dentro = false;
  for (let i = 0, j = puntos.length - 2; i < puntos.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [puntos[i], puntos[i + 1], puntos[j], puntos[j + 1]];
    if (ay > p.y !== by > p.y && p.x < ((bx - ax) * (p.y - ay)) / (by - ay) + ax) dentro = !dentro;
  }
  return dentro;
}

/** Cuánto hay de un punto a un segmento, en el plano. */
function distanciaASegmento(p: { x: number; y: number }, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const largo2 = dx * dx + dy * dy;
  const t = largo2 > 0 ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / largo2)) : 0;
  return Math.hypot(p.x - (a[0] + dx * t), p.y - (a[1] + dy * t));
}

function nombreDe(piso: PisoEn3D) {
  if (piso.nombre.trim() !== "") return piso.nombre.trim();
  if (piso.numero === 0) return "Planta baja";
  return piso.numero > 0 ? `${piso.numero}.º piso` : `${-piso.numero}.º subsuelo`;
}

// ---- Aspecto ----------------------------------------------------------------

const ACENTO = "#e8590c";

/** Lo que se prende y se apaga con "Estructura". */
const ESTRUCTURA = new Set<ClaseDeSolido>(["losa", "viga", "columna", "metal"]);

/**
 * Hasta cuántos píxeles del mouse un punto de la regla se pega a una esquina
 * o a un borde, como el imán del 2D.
 */
const IMAN_DE_LA_REGLA = { esquina: 12, borde: 9, perpendicular: 24 };

/** Lo que dice la barra de dónde caería el punto. */
const DONDE_CAE: Record<Apunte["donde"], string> = {
  esquina: "En una esquina",
  cruce: "Donde se cruzan dos volúmenes",
  nivel: "En el piso terminado",
  borde: "En un borde",
  encuentro: "Donde se encuentran dos caras",
  perpendicular: "A escuadra de la cara",
  cara: "En una cara",
};

/** El color de la regla: el mismo de Medir en el 2D. */
const VIOLETA = "#7c3aed";

/** El color de los planos de nivel de piso terminado. */
const NIVEL = "#2563eb";

/** Las capas de vista del 3D: las de la planta que tienen volumen. */
const OPCIONES: { clave: CapaDeVista; nombre: string; madre?: CapaDeVista }[] = [
  { clave: "muros", nombre: "Muros" },
  // Lo que va sobre los muros: revoques, revestimientos, pinturas.
  { clave: "capas", nombre: "Capas", madre: "muros" },
  { clave: "aberturas", nombre: "Aberturas" },
  { clave: "ambientes", nombre: "Pisos" },
  // Las banquinas apoyan en el piso, como los cajones cuelgan del cielorraso.
  { clave: "banquinas", nombre: "Banquinas", madre: "ambientes" },
  { clave: "herreria", nombre: "Herrería" },
  { clave: "cielorrasos", nombre: "Cielorrasos" },
  { clave: "cajones", nombre: "Cajones", madre: "cielorrasos" },
  { clave: "bunas", nombre: "Buñas", madre: "cielorrasos" },
  { clave: "estructura", nombre: "Estructura" },
  { clave: "electricidad", nombre: "Electricidad" },
  { clave: "superficies", nombre: "Superficies de venta" },
];

/** Con qué capa de vista se prende y apaga cada clase de sólido. */
const CAPA_DE: Record<ClaseDeSolido, CapaDeVista> = {
  muro: "muros",
  capa: "capas",
  pintura: "capas",
  vidrio: "aberturas",
  puerta: "aberturas",
  piso: "ambientes",
  cielorraso: "cielorrasos",
  cajon: "cajones",
  pinturaDeCajon: "cajones",
  banquina: "banquinas",
  revestimientoDeBanquina: "banquinas",
  herreria: "herreria",
  buna: "bunas",
  losa: "estructura",
  viga: "estructura",
  columna: "estructura",
  metal: "estructura",
  escalera: "estructura",
  nariz: "estructura",
  base: "estructura",
  limpieza: "estructura",
  boca: "electricidad",
  ventaCubierta: "superficies",
  ventaSemicubierta: "superficies",
  ventaDescubierta: "superficies",
};

const VISTAS: { valor: Vista; nombre: string }[] = [
  { valor: "ver", nombre: "Ver" },
  { valor: "avance", nombre: "Avance" },
  { valor: "pintar", nombre: "Pintar" },
];

/** Lo hecho, en el 3D y en el panel. */
const HECHO = "#2f9e44";
/** Lo cargado a mano que todavía no se marcó: no tiene lugar, sólo va en la barra. */
/**
 * Si lo hecho llega a todo, con medio por ciento de margen: lo de a mano se
 * carga en % y se guarda al centésimo, y dos cargas del 50 % tienen que
 * completar el piso, como dice el panel cuando muestra 100 %.
 */
function casiTodo(hecho: number, todo: number): boolean {
  return hecho >= todo * 0.995 - 1e-9;
}

/** Lo cargado a mano que no completa el piso: hecho en parte, sin saber dónde. */
const HECHO_A_MANO = "#f2c94c";



/** Hoy, en el día de quien mira (no en el de Greenwich): AAAA-MM-DD. */
function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** 2026-11-23 → 23/11/2026. */
function formatDia(fecha: string) {
  const [a, m, d] = fecha.split("-");
  return `${d}/${m}/${a}`;
}

function formatCantidad(n: number) {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(n);
}

/**
 * De qué color va cada cosa. La arquitectura, clara, como una maqueta; el
 * hormigón, gris; lo metálico, oscuro; la hoja de una puerta, madera; y lo
 * que es para ver a través —el vidrio, el cielorraso— transparente.
 */
const ASPECTO: Record<ClaseDeSolido, { color: string; opacidad: number }> = {
  muro: { color: "#fbfaf7", opacidad: 1 },
  // Un pelo más cálida que el ladrillo: se lee dónde termina el muro y
  // empieza el revoque.
  capa: { color: "#f2eee6", opacidad: 1 },
  // Celeste: se ve de lejos qué paredes ya están pintadas.
  pintura: { color: "#9fcbee", opacidad: 1 },
  vidrio: { color: "#7cc4e8", opacidad: 0.4 },
  puerta: { color: "#b08457", opacidad: 1 },
  piso: { color: "#e3d7c3", opacidad: 1 },
  cielorraso: { color: "#ffffff", opacidad: 0.55 },
  cajon: { color: "#ffffff", opacidad: 0.8 },
  pinturaDeCajon: { color: "#9fcbee", opacidad: 1 },
  // Ladrillo claro: se lee como albañilería y no como el piso que pisa.
  banquina: { color: "#d9b99b", opacidad: 1 },
  // Gris azulado de porcelanato: se ve qué frente está revestido.
  revestimientoDeBanquina: { color: "#8fa3b3", opacidad: 1 },
  // El gris azulado del hierro, como en la planta.
  herreria: { color: "#3d5a73", opacidad: 1 },
  // Ocre, como en la planta.
  buna: { color: "#b7791f", opacidad: 1 },
  losa: { color: "#b9bec7", opacidad: 1 },
  viga: { color: "#9aa1ad", opacidad: 1 },
  columna: { color: "#8a919e", opacidad: 1 },
  metal: { color: "#3f4754", opacidad: 1 },
  // La escalera, un poco más clara que la losa: se distingue el hormigón
  // de los escalones. El ángulo de nariz, del gris del acero.
  escalera: { color: "#c9cdd4", opacidad: 1 },
  nariz: { color: "#3f4754", opacidad: 1 },
  // La base, del gris de las columnas; la limpieza, más pálida y un poco
  // transparente: es hormigón pobre, y se ve que es otra cosa.
  base: { color: "#8a919e", opacidad: 1 },
  limpieza: { color: "#d6d3cb", opacidad: 0.85 },
  // Amarillo de electricidad: se ven de lejos sobre el blanco de las paredes.
  boca: { color: "#e8401c", opacidad: 1 },
  // Los mismos colores que en el modo Venta de la planta, translúcidos: se
  // ve el piso debajo.
  ventaCubierta: { color: "#2563eb", opacidad: 0.55 },
  ventaSemicubierta: { color: "#0d9488", opacidad: 0.55 },
  ventaDescubierta: { color: "#ca8a04", opacidad: 0.55 },
};

/** La mesa técnica (lib/mesa-tecnica.ts): barras arriba, el modelo y el panel, y la barra de estado. */
const marco = {
  display: "flex",
  flexDirection: "column" as const,
  flex: "1 1 auto",
  minHeight: 0,
};

const grupo = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  minWidth: 0,
};

/** El visor y lo que flota sobre él. */
const visorConControles = {
  position: "relative" as const,
  minWidth: 0,
  minHeight: 0,
  overflow: "hidden" as const,
  background: mesa.MESA.mesa,
};

/**
 * Las paletas que flotan sobre el modelo, como en un programa de 3D: blancas,
 * de borde fino y esquinas chicas, en las esquinas de arriba.
 */
const flotante = {
  position: "absolute" as const,
  top: "10px",
  display: "flex",
  flexDirection: "column" as const,
  gap: "10px",
  maxHeight: "calc(100% - 20px)",
  overflowY: "auto" as const,
  overflowX: "hidden" as const,
  boxSizing: "border-box" as const,
  padding: "2px",
  background: "#FFFFFF",
  border: `1px solid ${mesa.MESA.linea}`,
  borderRadius: "6px",
  boxShadow: "0 6px 18px rgba(28, 32, 38, 0.10)",
};

/** El botón de un menú: lo que se ve con el menú cerrado. */
const cabezaDeMenu = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  width: "100%",
  minWidth: 0,
  height: "32px",
  padding: "0 10px",
  background: mesa.MESA.encabezado,
  border: "none",
  borderRadius: "4px",
  color: mesa.MESA.tinta,
  fontFamily: "inherit",
  textAlign: "left" as const,
  cursor: "pointer",
};
const tituloDeMenu = {
  flex: "0 0 auto",
  fontSize: "12px",
  fontWeight: 600,
  color: mesa.MESA.tinta,
};
const resumenDeMenu = {
  minWidth: 0,
  overflow: "hidden" as const,
  textOverflow: "ellipsis" as const,
  whiteSpace: "nowrap" as const,
  fontSize: "12px",
  fontWeight: 500,
  color: mesa.MESA.tinta2,
};
const cuerpoDeMenu = {
  display: "flex",
  flexDirection: "column" as const,
  gap: "14px",
  padding: "2px 6px 6px",
};

const seccionFlotante = {
  display: "flex",
  flexDirection: "column" as const,
  gap: "2px",
};

const selectores = {
  display: "flex",
  flexDirection: "column" as const,
  gap: "6px",
};

/** Una capa: el ojo y su nombre, en un renglón que se toca entero. */
const filaDeCapa = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  width: "100%",
  height: "28px",
  boxSizing: "border-box" as const,
  padding: "0 8px",
  background: "transparent",
  border: "none",
  borderRadius: "4px",
  color: mesa.MESA.tinta,
  fontSize: "12.5px",
  fontFamily: "inherit",
  textAlign: "left" as const,
  cursor: "pointer",
};
const filaDeCapaApagada = { ...filaDeCapa, color: "#8B939E" };

/** La regla, en la barra de arriba; y "Borrar las medidas", en la de abajo. */
const botonDeRegla = {
  ...mesa.botonDeMesa,
  flex: "0 0 auto",
};

/** Puesta, en el violeta de la regla, como Medir en el 2D. */
const botonDeReglaPuesto = {
  ...botonDeRegla,
  background: "#F3EEFF",
  color: "#5B21B6",
  border: `1px solid ${VIOLETA}`,
  fontWeight: 600,
};

/** Lo que mide, al lado de la regla, en el mismo renglón. */
const lecturaDeRegla = {
  flex: "0 1 auto",
  display: "flex",
  alignItems: "baseline",
  gap: "14px",
  minWidth: 0,
  overflow: "hidden" as const,
  fontSize: "12px",
  color: mesa.MESA.tinta3,
};

/** Las teclas de la regla, a la derecha: en una pantalla angosta es lo
 *  primero que se achica, antes que la medida. */
const ayudaDeRegla = {
  flex: "0 1000 auto",
  minWidth: 0,
  overflow: "hidden" as const,
  textOverflow: "ellipsis",
  color: mesa.MESA.tinta2,
};

/** El rótulo de una sección del menú, que la pliega y la despliega. */
const cabezaDeSeccion = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  width: "100%",
  minWidth: 0,
  padding: "8px",
  background: "transparent",
  border: "none",
  borderRadius: "8px",
  color: "#8a8a8a",
  fontFamily: "inherit",
  textAlign: "left" as const,
  cursor: "pointer",
};
const resumenDeSeccion = {
  marginLeft: "auto",
  fontSize: "12px",
  color: "#111111",
  whiteSpace: "nowrap" as const,
  overflow: "hidden" as const,
  textOverflow: "ellipsis" as const,
};

/** La flechita que despliega un rubro, y su lugar en los renglones sin ella. */
const botonDeFlecha = {
  flex: "0 0 auto",
  display: "grid",
  placeItems: "center",
  width: "20px",
  height: "28px",
  padding: 0,
  background: "transparent",
  border: "none",
  color: "#8a8a8a",
  cursor: "pointer",
};
// El ojo de "Todos" queda en la misma columna que el de cada rubro.
const lugarDeFlecha = { flex: "0 0 auto", width: "6px" };

/** Una capa y su "ver sólo esta", en el mismo renglón. */
const filaConSolo = {
  display: "flex",
  alignItems: "center",
  gap: "2px",
};
const botonSolo = {
  flex: "0 0 auto",
  display: "grid",
  placeItems: "center",
  width: "28px",
  height: "28px",
  padding: 0,
  background: "transparent",
  border: "none",
  borderRadius: "8px",
  color: "#c2c2c2",
  cursor: "pointer",
};
const botonSoloPuesto = { ...botonSolo, background: mesa.MESA.acentoSuave, color: mesa.MESA.acentoOscuro };

/** Un piso: su nombre y su nivel, en dos columnas alineadas. */
const filaDePiso = {
  ...filaDeCapa,
  justifyContent: "space-between",
};
const filaDePisoPuesta = {
  ...filaDePiso,
  background: mesa.MESA.acentoSuave,
  color: mesa.MESA.acentoOscuro,
  fontWeight: 600,
};
/** El color de una pintura, al lado de su nombre en la lista. */
const muestraDeColor = {
  flex: "0 0 auto",
  width: "12px",
  height: "12px",
  borderRadius: "3px",
  boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.12)",
};

const nombreDePiso = {
  minWidth: 0,
  overflow: "hidden" as const,
  textOverflow: "ellipsis" as const,
  whiteSpace: "nowrap" as const,
};
const nivelDePiso = {
  fontSize: "11px",
  opacity: 0.7,
  fontWeight: 400,
  fontVariantNumeric: "tabular-nums" as const,
};

const selector = {
  ...ui.input,
  padding: "7px 10px",
  fontSize: "13px",
};

const cuerpo = {
  flex: "1 1 auto",
  minHeight: 0,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 320px",
  gap: 0,
};

const lienzo = {
  position: "absolute" as const,
  inset: 0,
  cursor: "grab",
};

const panel = {
  display: "flex",
  flexDirection: "column" as const,
  gap: "14px",
  minHeight: 0,
  overflowY: "auto" as const,
  padding: "16px",
  background: "#ffffff",
  borderLeft: `1px solid ${mesa.MESA.linea}`,
};

const sobretitulo = {
  fontSize: "12px",
  color: mesa.MESA.tinta2,
  margin: 0,
};

const tituloDeFicha = {
  fontSize: "18px",
  fontWeight: 600,
  margin: "4px 0 0",
  overflowWrap: "anywhere" as const,
};

const dondeEsta = {
  fontSize: "13px",
  color: "#555555",
  margin: "4px 0 0",
};

const lista = {
  display: "grid",
  gap: "10px",
  margin: 0,
};

const renglon = {
  display: "grid",
  gap: "2px",
  borderTop: "1px solid #eeeeee",
  paddingTop: "8px",
};

const queEs = {
  fontSize: "12px",
  color: "#777777",
};

const cuantoEs = {
  margin: 0,
  fontSize: "14px",
  color: "#111111",
  overflowWrap: "anywhere" as const,
};

const barraDeAvance = {
  height: "8px",
  borderRadius: "999px",
  background: "#eeeeee",
  overflow: "hidden" as const,
};

const rellenoDeAvance = {
  height: "100%",
  background: HECHO,
};

const enlace = {
  fontSize: "13px",
  color: "#111111",
};

const modificar = {
  display: "grid",
  gap: "10px",
  borderTop: "1px solid #eeeeee",
  paddingTop: "12px",
};

const campoEditable = {
  display: "grid",
  gap: "4px",
};

/** Las tareas de lo elegido: una por renglón, con su tilde y su estado. */
const tareasDeLaCosa = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "grid",
  gap: "6px",
};

const tareaDeLaCosa = {
  display: "grid",
  gridTemplateColumns: "18px minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "10px",
  padding: "8px 10px",
  border: "1px solid #eeeeee",
  borderRadius: "10px",
};

/** Una subtarea, debajo de su madre: el pastinado, del porcelanato. */
const subtareaDeLaCosa = { marginLeft: "22px" };

/** La que se está mirando en el 3D, para ubicarla en la lista. */
const tareaQueSeMira = { borderColor: "#cfcfcf", background: "#fafafa" };

const tilde = { width: "16px", height: "16px", margin: 0, accentColor: HECHO };

const queTarea = { display: "grid", gap: "2px", minWidth: 0 };

const nombreDeTarea = { fontSize: "13px", color: "#111111", overflowWrap: "anywhere" as const };

const detalleDeTarea = { fontSize: "12px", color: "#777777" };

const estadoHecho = { fontSize: "12px", fontWeight: 600, color: HECHO, whiteSpace: "nowrap" as const };

const estadoPendiente = { fontSize: "12px", color: "#9a9a9a", whiteSpace: "nowrap" as const };

/** Empezada: hecha alguna de sus subtareas, del amarillo de lo hecho en parte. */
const estadoEnCurso = { fontSize: "12px", fontWeight: 600, color: "#b8860b", whiteSpace: "nowrap" as const };

const errorDeCampo = {
  fontSize: "13px",
  color: ui.ROJO,
  margin: 0,
};

const notaDeCampo = {
  fontSize: "12px",
  color: "#8a8a8a",
  lineHeight: 1.4,
  margin: 0,
};

const vacio = {
  fontSize: "13px",
  color: "#777777",
  lineHeight: 1.5,
  margin: 0,
};
