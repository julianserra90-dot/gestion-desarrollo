"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import BotonConfirmar from "@/components/BotonConfirmar";
import { useConfirmacion } from "@/components/Confirmacion";
import DefinicionDePisos from "@/components/DefinicionDePisos";
import ElegirUnidad from "@/components/ElegirUnidad";
import IconoHerramienta from "@/components/IconoHerramienta";
import TipoDeMuroEditor, { ListaDeCapas } from "@/components/TipoDeMuroEditor";
import Volver from "@/components/Volver";
import { type CapaDeVista, useCapasDeVista } from "@/lib/capas-de-vista";
import * as mesa from "@/lib/mesa-tecnica";
import {
  AlturaDeCapa,
  BotonIcono,
  CampoNumero,
  CorteDeMuro,
  Desplegable,
  Encabezado,
  Fila,
  Medidas,
  MiniPlanta,
  Pastilla,
  Pila,
  Seccion,
  Segmentado,
  SelectorDeTarea,
} from "@/components/PanelPropiedades";
import { queMide } from "@/lib/avance-del-plano";
import {
  BocasEnElPlano,
  CotasDeBoca,
  CotasDeCentro,
  escalonesDeBocas,
  type CajaParaEscalonar,
  FichaDeBoca,
  MedidasDeElectricidad,
  type MoldeDeBoca,
  OpcionesDeBoca,
  posicionesDeBocas,
  SimboloDeBoca,
} from "@/components/ElectricidadDeLaPlanta";
import {
  ALTURA_INICIAL,
  losQueEntran,
  SIMBOLO_INICIAL,
  SIMBOLO_DE_SISTEMA,
  GABINETE_INICIAL,
  simboloDe,
  vaEn,
  modulosDelSimbolo,
  conTareaEfectiva,
  tareaEfectiva,
  cajaDe,
  cortesDeCentro,
  puntoDeBoca,
  tareasDeBoca,
  type Boca,
  type BocaEnMuro,
  type Centro,
} from "@/lib/planta-electricidad";
import { tieneCapasDeAntes } from "@/lib/capas-al-dibujo";
import {
  type PiezaDeCapa,
  type PuntoEnCara,
  juntar,
  piezasDeCapas,
  proporcionAlLargo,
  trozosEnPlanta,
  puntoEnCara,
  tramosDeAmbiente,
  tramosDePolilinea,
} from "@/lib/planta-capas";
import {
  CAPA_NUEVA,
  conSusTipos,
  aMedioCentimetro,
  espesorTotal,
  ladoDeCara,
  type CapaDeMuro,
  medidasDelMuro,
  nombreLibre,
  SIN_REVESTIMIENTO,
  type Composicion,
  type TipoMuro,
} from "@/lib/tipos-de-muro";
import * as ui from "@/components/ui";
import {
  type VerticeDeBuna,
  anilloCorrido,
  anilloDeBuna,
  conLadoCambiado,
  contornoDeCielorraso,
  conPuntoMovido,
  ladosDeBuna,
  largoDeBuna,
} from "@/lib/planta-bunas";
import { formatM2, formatM3, formatMetros, formatNivel, formatNiveles } from "@/lib/format";
import { type Piso, nombreDePiso } from "@/lib/pisos";
import {
  type Abertura,
  type Ambiente,
  type Ancla,
  type Apertura,
  type Auxiliar,
  type Capa,
  type CapaDibujada,
  type Cajon,
  type Banquina,
  type Columna,
  type Dibujo,
  type Escala,
  type Estructura,
  type Mano,
  type Material,
  type Losa,
  type Muro,
  type Punto,
  type Referencia,
  type TipoAbertura,
  type TipoDeAbertura,
  type TramoDeCapa,
  type Viga,
  ABERTURA_INICIAL,
  ANCLAS,
  APERTURAS,
  COLUMNA_INICIAL,
  HOJAS_MAXIMO,
  LOSA_INICIAL,
  MATERIALES,
  REFERENCIAS,
  REFERENCIAS_DE_MURO,
  type ReferenciaDeMuro,
  ESPESORES,
  ESPESOR_INICIAL,
  TABIQUE_INICIAL,
  VIGA_INICIAL,
  areaDe,
  centroDe,
  conAcabado,
  distancia,
  escalaHeredada,
  marcoGirado,
  planoGirado,
  type PlanoConEscala,
  ladosConPuntoAgregado,
  ladosConPuntoQuitado,
  ladosCorridos,
  medir,
  metrosPorPixel,
  nombreDeApertura,
  perimetroDe,
} from "@/lib/planta-dibujo";
import {
  type Ajuste,
  type Guia,
  aberturasEnSuLugar,
  arranqueDe,
  bocasEnSuLugar,
  tramoLibreDeCara,
  adentro,
  ajustar,
  carasDeCuerpo,
  crucesDeCaras,
  conOtraReferencia,
  correrADosLineas,
  cortesDeMuro,
  mamposteriaDeMuro,
  franjasEnPlanta,
  unirEnEsquina,
  unirEnUnPunto,
  cuerpoDeMuro,
  escuadrar,
  esquinasDeCuerpo,
  type Cara,
  type CaraMedida,
  type ParteDeCara,
  medirCaras,
  mismoPunto,
  moverLado,
  proyectar,
  solapesDeMuros,
  esquinasSinGuia,
} from "@/lib/planta-trazo";
import { fondoGirado, fondoParaElIman, inicioDeTexto, leerFondoCad, type FondoCad } from "@/lib/planta-dwg";
import {
  alPlanoDe,
  caraDeArribaDeViga,
  type VigaEnObra,
  columnaAlEdificio,
  huellaDeColumna,
  huellaDeViga,
  huellaDeVigaUnida,
  enElCorte,
  medirEstructura,
  nivelesDeLosa,
  nivelPropioDeLosa,
  nombreQueSigue,
  prismasDeHormigon,
  normalizarGiro,
  puntoDeAncla,
  troncosHasta,
} from "@/lib/planta-estructura";
import { medirEncofrado } from "@/lib/planta-encofrado";
import {
  CLASES_DE_HERRERIA,
  enTramo,
  hojasEnPlanta,
  intervaloDeModulo,
  ladoDelTramo,
  medirHerreria,
  posicionEnTramo,
  TIPO_INICIAL,
  tipoNuevo,
  tramoCercano,
  type ClaseDeHerreria,
  type HojaEnPlanta,
  type Herreria,
  type TipoDeHerreria,
} from "@/lib/planta-herreria";
import {
  areaDeSuperficie,
  claveDeUnidad,
  medirSuperficies,
  TIPOS_DE_SUPERFICIE,
  type ClaseDeSuperficie,
  type PorcentajesDeVenta,
  type Superficie,
  type TipoDeSuperficie,
} from "@/lib/planta-superficies";
import { NOMBRE_DE_COCHERA, siguienteCochera, ubicarCochera } from "@/lib/cocheras";
import { correr, corrimientoParaPegar } from "@/lib/pegar-figura";
import {
  siguienteUnidad,
  superficiesDeSuUnidad,
  ubicarCopia,
  type CopiaDeUnidad,
} from "@/lib/repetir-unidad";
import {
  borrarPiezas,
  cajaDePuntos,
  centroDeLaCaja,
  espejoEntre,
  espejoSobre,
  llevarPiezas,
  movidaCorrida,
  movidaDeCopia,
  moverPunto,
  piezasEnRectangulo,
  puntosDePiezas,
  resumenDePiezas,
  type Movida,
  type Pieza,
  type TipoDePieza,
} from "@/lib/copiar-elementos";
import { cotasAlLado, type CotaAlLado } from "@/lib/cotas-al-lado";
import {
  calcularEscalera,
  escaleraNueva,
  ESCALERA_INICIAL,
  FORMAS_DE_ESCALERA,
  proximoNombre as proximaEscalera,
  type CalculoDeEscalera,
  type Escalera,
} from "@/lib/planta-escaleras";
import { esPorMetro, esPorUnidad } from "@/lib/avance-del-plano";
import {
  BASE_INICIAL,
  baseNueva,
  calcularBase,
  conCota,
  conLados,
  igualarCotas,
  conTronco,
  cotasDe,
  troncoDeArriba,
  cotasPorTipo,
  enCentimetros,
  ESQUINAS_DE_BASE,
  LADOS_DE_BASE,
  proximoNombre as proximaBase,
  rotuloDeBase,
  tipoDeBase,
  TIPOS_DE_BASE,
  type Base,
  type CalculoDeBase,
  type LadoDeBase,
  type MoldeDeBase,
  type TipoDeBase,
} from "@/lib/planta-bases";

type Herramienta =
  | "seleccionar"
  | "mover"
  | "escala"
  | "guia"
  | "muro"
  | "ambiente"
  | "capa"
  | "cajon"
  | "banquina"
  | "abertura"
  | "herreria"
  | "medir"
  // Enderezar el plano con dos puntos sobre una línea que tendría que ser
  // derecha. No va en la caja: se llega desde "Orientación del plano" o el
  // calco.
  | "enderezar"
  | "copiar"
  | "cortar"
  | "esquina"
  | "columna"
  | "viga"
  | "tabique"
  | "losa"
  | "escalera"
  | "base"
  | "boca"
  | "centro"
  | "debiles"
  | "tablero"
  | "superficie"
  | "construccion"
  | "lote"
  | "cochera"
  | "repetir"
  // Las dos de lo elegido entre varios (`Varios`): la copia que sigue al
  // puntero y el espejo sobre una línea que se marca. No van en la caja de
  // herramientas: se llega desde el panel o con Ctrl+V.
  | "pegar"
  | "espejo";

/** De qué clase es la superficie que dibuja cada herramienta; null si no dibuja una. */
function claseDeHerramienta(h: Herramienta): ClaseDeSuperficie | null {
  return h === "superficie" ? "venta" : h === "construccion" ? "obra" : h === "lote" ? "lote" : null;
}

/**
 * Qué se está dibujando: la arquitectura —muros, ambientes, aberturas— o la
 * estructura de hormigón. Van sobre el mismo plano y con la misma escala; lo
 * que cambia es qué herramientas hay y qué se deja tocar. Lo del otro modo se
 * ve atenuado: la estructura se dibuja mirando los muros.
 */
type Modo = "arquitectura" | "estructura" | "electricidad" | "venta";

/**
 * Lo que se puede ocultar del plano mientras se dibuja: el PDF de fondo y cada
 * clase de cosa dibujada. Oculto no se toca.
 */
const CAPAS_DE_VISTA: { valor: CapaDeVista; nombre: string }[] = [
  { valor: "plano", nombre: "Plano de fondo" },
  { valor: "ambientes", nombre: "Ambientes" },
  { valor: "muros", nombre: "Muros" },
  { valor: "capas", nombre: "Capas" },
  { valor: "aberturas", nombre: "Aberturas" },
  { valor: "cajones", nombre: "Cajones" },
  { valor: "banquinas", nombre: "Banquinas" },
  { valor: "herreria", nombre: "Herrería" },
  { valor: "bunas", nombre: "Buñas" },
  { valor: "estructura", nombre: "Estructura" },
  { valor: "electricidad", nombre: "Electricidad" },
  { valor: "supVenta", nombre: "Superficie de venta" },
  { valor: "supObra", nombre: "Superficie de construcción" },
  { valor: "supLote", nombre: "Superficie del lote" },
  { valor: "cotas", nombre: "Cotas" },
];

/** La capa de vista de cada clase de superficie, en la planta. */
const CAPA_DE_CLASE: Record<ClaseDeSuperficie, CapaDeVista> = {
  venta: "supVenta",
  obra: "supObra",
  lote: "supLote",
};

/** El color de las de construcción y del lote: las de venta van por tipo. */
const COLOR_DE_OBRA = "#7c3aed";
const COLOR_DEL_LOTE = "#16a34a";

/**
 * Qué se mira en el panel de la derecha. Va en solapas para que cada cosa
 * entre sin apilarse con las otras: los datos de lo elegido, las medidas que
 * salen del dibujo, y lo de la planta entera.
 */
type Solapa = "propiedades" | "medidas" | "planta";

const SOLAPAS: { valor: Solapa; nombre: string }[] = [
  { valor: "propiedades", nombre: "Propiedades" },
  { valor: "medidas", nombre: "Medidas" },
  { valor: "planta", nombre: "Planta" },
];

/** Qué parte del plano se ve: la esquina de arriba a la izquierda, en píxeles
 *  de la imagen, y cuántos píxeles de pantalla ocupa cada uno de ellos. */
type Vista = { x: number; y: number; k: number };

/** Una línea por dos puntos. */
type Eje = { a: Punto; b: Punto };

/** Las listas de piezas de la estructura, sin lo que es de toda ella. */
type ClaseDePieza = "columnas" | "vigas" | "losas";

type Seleccion = Una | Varios | null;

type Una = {
  // La buña se elige aparte del ambiente —su id es el del ambiente— porque su
  // anillo se edita encima del contorno: elegirla es decir cuál de los dos se
  // agarra.
  tipo: "muro" | "ambiente" | "abertura" | "columna" | "viga" | "losa" | "capa" | "cajon" | "banquina" | "buna" | "boca" | "superficie" | "herreria" | "modulo" | "escalera" | "base";
  id: string;
  /** De una capa, el tramo que se tocó: es el que se puede quitar. */
  tramo?: number;
};

/**
 * Varias cosas elegidas a la vez, para copiarlas o espejarlas
 * (`lib/copiar-elementos.ts`, pedido del usuario, 16/12/2026). Va en la
 * selección, y no en estados nuevos, por lo mismo que la copia de Repetir
 * unidad: sumarle hooks al editor lo rehace al recargarse en caliente y se
 * pierde lo que no se guardó.
 */
type Varios = {
  tipo: "varios";
  id: "";
  tramo?: never;
  piezas: Pieza[];
  /** El rectángulo que se está tirando con Seleccionar, desde un lugar
   *  vacío. `x0`, `y0`: dónde se apretó, en la pantalla. */
  rectangulo?: { a: Punto; b: Punto; x0: number; y0: number; movido: boolean; sumar: boolean };
  /** Con la herramienta Pegar: lo que se copia, que sigue al puntero. */
  copia?: { piezas: Pieza[]; giro: number; espejada: boolean };
  /** Con la herramienta Espejo: si queda el original (`copia`) y el primer
   *  punto de la línea, ya marcado. */
  eje?: { copia: boolean; a: Punto | null; medio?: boolean };
};

/** Lo que se copió con Ctrl+C. Fuera de React: no es nada que se dibuje. */
let portapapeles: Pieza[] = [];
/** Si el toque que está eligiendo algo vino con Shift: suma o saca de lo
 *  elegido en vez de reemplazarlo. Lo pone el lienzo antes que las figuras. */
let sumandoConShift = false;

function anotarShift(con: boolean) {
  sumandoConShift = con;
}

function guardarEnPortapapeles(piezas: Pieza[]) {
  portapapeles = piezas;
}

/** Lo elegido, de unas piezas: una sola es una selección como cualquier
 *  otra, con su ficha; varias, `Varios`. */
function seleccionDePiezas(piezas: Pieza[]): Seleccion {
  if (piezas.length === 0) return null;
  if (piezas.length === 1) return { tipo: piezas[0].tipo, id: piezas[0].id };
  return { tipo: "varios", id: "", piezas };
}

/**
 * Lo que se está arrastrando. De un muro, un extremo, por dónde está: los
 * extremos que coinciden se mueven juntos y la esquina no se desarma. Una
 * abertura se desliza sobre su muro.
 */
type Agarre =
  // Una punta de un muro. `desde` es dónde está ahora: con las puntas unidas
  // se mueven todas las que coinciden ahí, y sin unir, sólo la de este muro.
  // `eje` es la línea del muro al agarrarlo, desde su otra punta: mientras el
  // puntero la siga, la punta va por ella (`estirar`).
  | { tipo: "muro"; id: string; punta: "a" | "b"; desde: Punto; eje: Eje | null }
  // Un muro entero, por el punto del medio de su línea. `inicio` es dónde se
  // lo agarró: se corre lo que se movió el puntero desde ahí.
  // Agarrado de una esquina de su cuerpo (`esquina`), lo que se pega a las
  // esquinas y a las guías es esa esquina, y no se apoya ni gira.
  | { tipo: "muroEntero"; id: string; inicio: Punto; esquina?: Punto }
  | { tipo: "ambiente"; id: string; indice: number }
  // Un lado entero de un ambiente o de una losa: se corre en paralelo, como
  // una pared. Lleva el polígono de antes y dónde se agarró, para medir cuánto
  // se corrió.
  | {
      tipo: "lado";
      de: "ambiente" | "losa" | "cajon" | "banquina" | "cielorraso" | "buna" | "superficie";
      id: string;
      indice: number;
      inicio: Punto;
      puntos: Punto[];
      /** De una buña, lo que llevaba cada lado al agarrarla: el anillo se
       *  rehace desde el de entonces en cada movida. */
      lleva?: boolean[];
      /** De una banquina, sus lados revestidos al agarrarla: igual que la
       *  buña, se rehacen desde los de entonces. */
      lados?: number[];
    }
  | { tipo: "losa"; id: string; indice: number }
  | { tipo: "cajon"; id: string; indice: number }
  | { tipo: "banquina"; id: string; indice: number }
  | { tipo: "superficie"; id: string; indice: number }
  // Una superficie de venta entera, agarrada de adentro: se corre lo que se
  // movió el puntero desde `inicio`, pegándose a las esquinas.
  | { tipo: "superficieEntera"; id: string; inicio: Punto }
  // Una esquina del borde del cielorraso de un ambiente, o del anillo de su
  // buña. `id` es el del ambiente en los dos casos.
  | { tipo: "cielorraso"; id: string; indice: number }
  | { tipo: "buna"; id: string; indice: number }
  | { tipo: "viga"; id: string; punta: "a" | "b"; eje: Eje | null }
  // Una viga (o un tabique) entera, agarrada del cuerpo: se corre lo que se
  // movió el puntero desde `inicio`, sin cambiar de largo ni de dirección.
  | { tipo: "vigaEntera"; id: string; inicio: Punto }
  // Una columna entera. `corrida` es cuánto hay de su punto marcado a donde se
  // la agarró: lo que se pega a las esquinas es ese punto, no el puntero.
  // Agarrada de una esquina de su huella, lo que se pega es esa esquina, y
  // `alAncla` es cuánto hay de ella al punto marcado.
  | { tipo: "columna"; id: string; corrida: Punto; alAncla?: Punto }
  // Una escalera entera, como una columna. Agarrada del cuerpo se pega por
  // donde quede más cerca —su arranque o una esquina—; agarrada de una
  // esquina de su perímetro, por esa, y `alAncla` es cuánto hay de ella al
  // arranque.
  | { tipo: "escalera"; id: string; corrida: Punto; alAncla?: Punto }
  // Una base, igual: del cuerpo se pega por donde quede más cerca; de una
  // esquina, por esa, y `alAncla` es cuánto hay de ella al eje.
  | { tipo: "base"; id: string; corrida: Punto; alAncla?: Punto }
  | { tipo: "abertura"; id: string }
  // Una boca de electricidad: la de muro se desliza sobre su muro y puede
  // pasar a la otra cara; el centro va adonde se lo lleve.
  | { tipo: "boca"; id: string }
  // La herrería. Una baranda entera, agarrada de su línea: se corre lo que se
  // movió el puntero desde `inicio`, con sus puertas y portones encima. Una
  // punta de baranda, desde su círculo. Una puerta o un portón, que se
  // desliza sobre su baranda como una abertura sobre su muro.
  | { tipo: "barandaEntera"; id: string; inicio: Punto }
  | { tipo: "puntaDeBaranda"; id: string; punta: "a" | "b" }
  | { tipo: "moduloDeHerreria"; id: string }
  // Una punta de un tramo de capa: se corre a lo largo de su cara.
  | { tipo: "puntaDeCapa"; capaId: string; tramo: number; fin: "desde" | "hasta"; cara: Cara }
  // Una esquina de una abertura: la abertura se desliza igual, pero la que se
  // pega a lo que haya cerca es esa esquina y no su centro. `alLargo` dice de
  // qué jamba es: la del lado del primer punto del muro (-1) o la otra (1).
  | { tipo: "esquina"; id: string; alLargo: 1 | -1 };

/** Las puntas de las otras barandas: una se arma contra la otra en las esquinas. */
function puntasDeOtrasBarandas(herreria: Herreria, menos: string): Punto[] {
  return herreria.tramos.filter((t) => t.id !== menos).flatMap((t) => [t.a, t.b]);
}

/**
 * La terminación que se tomó con Copiar, para ponérsela a otros. De una cara
 * son sus capas; de un ambiente, todo lo suyo: paredes, piso y cielorraso.
 */
type Copiado =
  | {
      de: "muro";
      tarea: string | null;
      tipo: string | null;
      espesor: number;
      revestimiento: Muro["revestimiento"];
      zocalo: Muro["zocalo"];
      altura: number | null;
      /** Las capas dibujadas del muro, por tramo: `entera` si cubre toda la cara. */
      capas: { capaId: string; cara: 1 | -1; desde: number; hasta: number; entera: boolean }[];
      /** El lado que da afuera —a ningún ambiente—, si hay uno solo. */
      afuera: 1 | -1 | null;
    }
  | {
      de: "abertura";
      tipo: TipoAbertura;
      nombre: string;
      ancho: number;
      alto: number;
      antepecho: number | null;
      apertura: Apertura | null;
      hojas: number | null;
      mano: Mano | null;
      marco: number | null;
    }
  | {
      de: "ambiente";
      nombre: string;
      capas: Capa[];
      piso: Capa[];
      cielorraso: Capa[];
      alturaCielorraso: number | null;
    };

/** Las medidas con las que sale la próxima abertura, como se están escribiendo. */
type Molde = {
  nombre: string;
  ancho: string;
  alto: string;
  antepecho: string;
  mano: Mano;
  apertura: Apertura;
  hojas: number;
  /** El marco de una puerta, en metros; null: el del muro. */
  marco: number | null;
  /** Las tareas del cómputo que lleva el tipo. */
  tareas: string[];
};

/** Lo que se deshace junto: el dibujo y la escala. */
type Trazo = { dibujo: Dibujo; escala: Escala | null };

type PlantaEnEdicion = {
  id: string;
  nombre: string;
  altura: number;
  repeticiones: number;
  /** Dónde se pide la imagen del plano, su tamaño en píxeles y, si salió de
   *  un PDF, cuántos píxeles por punto de la hoja. */
  imagen: { url: string; ancho: number; alto: number; pxPorPunto: number | null };
  /** Dónde se piden las líneas del DWG o DXF del que salió el plano, para el
   *  imán (`lib/planta-dwg.ts`). Null si salió de un PDF o una imagen. */
  lineas: string | null;
  escala: Escala | null;
  dibujo: Dibujo;
};

const HERRAMIENTAS: Record<Modo, { valor: Herramienta; nombre: string }[]> = {
  arquitectura: [
    { valor: "seleccionar", nombre: "Seleccionar" },
    { valor: "mover", nombre: "Mover" },
    { valor: "escala", nombre: "Escala" },
    { valor: "guia", nombre: "Punto guía" },
    { valor: "muro", nombre: "Muro" },
    { valor: "ambiente", nombre: "Ambiente" },
    { valor: "capa", nombre: "Capa" },
    { valor: "cajon", nombre: "Cajón" },
    { valor: "banquina", nombre: "Banquina" },
    { valor: "abertura", nombre: "Abertura" },
    // Barandas que se trazan como un muro, y sobre ellas puertas y portones
    // (pedido del usuario, 16/12/2026).
    { valor: "herreria", nombre: "Herrería" },
    { valor: "medir", nombre: "Medir" },
    { valor: "copiar", nombre: "Copiar" },
    { valor: "cortar", nombre: "Cortar" },
    { valor: "esquina", nombre: "Esquina" },
  ],
  // Cada una se dibuja como su par de arquitectura: la columna se pone con un
  // toque, como una abertura; la viga se traza como un muro y la losa se
  // contornea como un ambiente.
  estructura: [
    { valor: "seleccionar", nombre: "Seleccionar" },
    { valor: "mover", nombre: "Mover" },
    { valor: "columna", nombre: "Columna" },
    { valor: "viga", nombre: "Viga" },
    { valor: "tabique", nombre: "Tabique" },
    { valor: "losa", nombre: "Losa" },
    // Recta, en L o en U: un clic donde arranca y otro hacia donde sube
    // (pedido del usuario, 17/12/2026).
    { valor: "escalera", nombre: "Escalera" },
    // En la planta de fundación: aislada o excéntrica, con su talón, su
    // tronco y la limpieza (pedido del usuario, 29/12/2026).
    { valor: "base", nombre: "Base" },
    { valor: "esquina", nombre: "Esquina" },
    { valor: "medir", nombre: "Medir" },
    // En la estructura también: el eje de una columna que sube por todo el
    // edificio es el mejor punto guía que hay.
    { valor: "guia", nombre: "Punto guía" },
  ],
  // Las bocas: la caja en muro se pone como una abertura, con un clic sobre
  // la cara; el centro, con un clic en el techo del ambiente.
  electricidad: [
    { valor: "seleccionar", nombre: "Seleccionar" },
    { valor: "mover", nombre: "Mover" },
    { valor: "boca", nombre: "Caja en muro" },
    { valor: "centro", nombre: "Centro" },
    // Cada instalación con la suya (pedido del usuario, 13/12/2026): las
    // corrientes débiles, en verde, en el muro o en el cielorraso; los
    // tableros, en rojo, con su gabinete.
    { valor: "debiles", nombre: "Corrientes débiles" },
    { valor: "tablero", nombre: "Tablero" },
    { valor: "medir", nombre: "Medir" },
  ],
  // Lo que se vende: contornos sobre el plano, como un ambiente. El punto
  // guía está para que lo marcado coincida con las otras plantas en el 3D.
  venta: [
    { valor: "seleccionar", nombre: "Seleccionar" },
    { valor: "mover", nombre: "Mover" },
    // Cada una en su capa (pedido del usuario, 16/12/2026): lo que se
    // vende, lo que se construye y el terreno.
    { valor: "superficie", nombre: "Venta" },
    { valor: "construccion", nombre: "Construcción" },
    { valor: "lote", nombre: "Lote" },
    // Un rectángulo de 2,5 × 5 con un clic, numerado solo (lib/cocheras.ts).
    { valor: "cochera", nombre: "Cochera" },
    // Una unidad entera, otra vez, con el nombre que sigue (lib/repetir-unidad.ts).
    { valor: "repetir", nombre: "Repetir unidad" },
    { valor: "medir", nombre: "Medir" },
    { valor: "guia", nombre: "Punto guía" },
  ],
};

/**
 * Cómo se agrupan en la caja de herramientas, en este orden: cada una con su
 * nombre a la vista, en grupos, como en un programa de dibujo (la mesa
 * técnica, lib/mesa-tecnica.ts). Son las mismas de `HERRAMIENTAS`; una que no
 * esté en ningún grupo va al final igual.
 */
const GRUPOS_DE_HERRAMIENTAS: Record<Modo, { nombre: string; valores: Herramienta[] }[]> = {
  arquitectura: [
    { nombre: "Elegir", valores: ["seleccionar", "mover"] },
    { nombre: "Dibujar", valores: ["muro", "ambiente", "capa", "cajon", "banquina", "abertura", "herreria"] },
    { nombre: "Modificar", valores: ["copiar", "cortar", "esquina"] },
    { nombre: "Medir y ubicar", valores: ["escala", "guia", "medir"] },
  ],
  estructura: [
    { nombre: "Elegir", valores: ["seleccionar", "mover"] },
    { nombre: "Dibujar", valores: ["columna", "viga", "tabique", "losa", "escalera", "base"] },
    { nombre: "Modificar", valores: ["esquina"] },
    { nombre: "Medir y ubicar", valores: ["medir", "guia"] },
  ],
  electricidad: [
    { nombre: "Elegir", valores: ["seleccionar", "mover"] },
    { nombre: "Instalar", valores: ["boca", "centro", "debiles", "tablero"] },
    { nombre: "Medir y ubicar", valores: ["medir"] },
  ],
  venta: [
    { nombre: "Elegir", valores: ["seleccionar", "mover"] },
    { nombre: "Superficies", valores: ["superficie", "construccion", "lote", "cochera", "repetir"] },
    { nombre: "Medir y ubicar", valores: ["medir", "guia"] },
  ],
};

/** El punto de color de cada disciplina, en la barra de información. */
const COLOR_DE_MODO: Record<Modo, string> = {
  arquitectura: "#3C434D",
  estructura: "#C2410C",
  electricidad: "#B45309",
  venta: "#2563EB",
};

/** Las herramientas de un modo en sus grupos; las sueltas, en uno más. */
function herramientasEnGrupos(modo: Modo) {
  const todas = HERRAMIENTAS[modo];
  const grupos = GRUPOS_DE_HERRAMIENTAS[modo].map((g) => ({
    nombre: g.nombre,
    herramientas: g.valores.flatMap((v) => todas.filter((h) => h.valor === v)),
  }));
  const sueltas = todas.filter((h) => !GRUPOS_DE_HERRAMIENTAS[modo].some((g) => g.valores.includes(h.valor)));
  return sueltas.length > 0 ? [...grupos, { nombre: "Otras", herramientas: sueltas }] : grupos;
}

/** Una capa de terminación que se puede elegir: una tarea del catálogo del
 *  cómputo que se mide en m². */
export type CapaDisponible = { id: string; nombre: string; rubro: string };

/** Un tipo de muro que se puede elegir: una tarea del catálogo que se mide en
 *  m² o en m³. La unidad dice cuál de las dos cantidades es la suya. */
export type TipoDeMuro = { id: string; nombre: string; rubro: string; unidad: string };

/** A cuántos píxeles de pantalla un punto se pega a otro. */
const IMAN = 10;

/**
 * Cuánto hay que mover el puntero, en píxeles de pantalla, para que agarrar
 * algo sea arrastrarlo. Menos que eso es un clic con pulso: sin el umbral,
 * seleccionar un lado lo corría un píxel, y un doble clic nunca era doble.
 */
const UMBRAL_DE_ARRASTRE = 3;
/** Dentro de cuántos milisegundos dos toques en lo mismo son un doble clic. */
const DOBLE_TOQUE = 400;
/**
 * Hasta cuántos píxeles de pantalla de la línea de un muro su punta sigue
 * yendo por ella al arrastrarla. Más que el imán: el pulso se va de la línea
 * bastante más que eso en un arrastre largo, y soltarse a los diez píxeles
 * era volver a torcerlo.
 */
const ESTIRAR = 24;
/**
 * Hasta cuánto gira un muro arrastrado entero para apoyarse en una línea
 * casi paralela: 5°. Más que eso es otra dirección, no un muro torcido.
 */
const GIRO_PARA_APOYAR = (5 * Math.PI) / 180;
/** Hasta dónde se alarga una línea "sin fin", en píxeles del plano. */
const LEJOS = 1_000_000;

/** Una línea auxiliar como un tramo "sin fin", para apoyarse en ella. */
function rectaDeAuxiliar(l: Auxiliar): { a: Punto; b: Punto } {
  return l.horizontal
    ? { a: { x: -LEJOS, y: l.en }, b: { x: LEJOS, y: l.en } }
    : { a: { x: l.en, y: -LEJOS }, b: { x: l.en, y: LEJOS } };
}

/**
 * El editor de una planta: el plano de fondo y, encima, lo que se calca.
 *
 * Todo lo dibujado está en píxeles de la imagen. Los metros salen de la escala
 * y se muestran, pero no se guardan: así corregir la escala rehace todas las
 * medidas sin mover nada de lugar (`lib/planta-dibujo.ts`).
 *
 * El orden de trabajo es el de las herramientas: primero la escala —sin ella
 * se puede dibujar, pero nada mide—, después los muros y los ambientes.
 */
export default function EditorPlanta({
  planta,
  slug,
  guardar,
  girarPlano,
  eliminar,
  capasDisponibles,
  tiposDeMuro,
  pisosDeObra,
  plantasDeObra,
  vigasDeArriba,
  sumarColumnaA,
  guardarPisos,
  tiposDeLaObra = [],
  tareasPorMetro = [],
  guardarTipo,
  eliminarTipo,
  pasarCapas,
  tiposDeAberturaDeLaObra = [],
  guardarTipoDeAberturaEnLaObra,
  tareasDelCatalogo = [],
  venta,
}: {
  /**
   * Lo de la obra que hace falta para las superficies de venta: a cuánto se
   * vende cada tipo, lo que dan las otras plantas y lo cargado a mano en la
   * obra, que lo marcado acá reemplaza.
   */
  venta: {
    porcentajes: PorcentajesDeVenta;
    /** Lo que dan las otras plantas, ya por sus pisos iguales (el lote, una vez). */
    otras: { venta: number; obra: number; lote?: number };
    /** Si alguna otra planta ya tiene superficies marcadas. */
    hayEnOtras: boolean;
    /** Las unidades escritas en las otras plantas de la obra. */
    unidades?: string[];
    /** Lo cargado a mano en Datos de obra. */
    manual: { venta: number | null; obra: number | null };
  };
  /** Reemplaza el plano por el mismo girado, con el dibujo y la escala ya
   *  girados: imagen, tamaño, escala y dibujo en un FormData. */
  girarPlano: (formData: FormData) => Promise<{ error?: string }>;
  /** Todas las tareas del catálogo: las que puede llevar una abertura. */
  tareasDelCatalogo?: TareaDelCatalogo[];
  /** Los tipos de puerta y ventana de la obra, para todas sus plantas. */
  tiposDeAberturaDeLaObra?: TipoDeAbertura[];
  guardarTipoDeAberturaEnLaObra: (tipo: TipoDeAbertura) => Promise<{ error?: string }>;
  /** Pasa las capas de antes de toda la obra a capas dibujadas. */
  pasarCapas: () => Promise<{ error?: string }>;
  /** Los tipos de muro de la obra: cada uno una pila de capas. */
  tiposDeLaObra?: TipoMuro[];
  /** Las tareas que sirven de zócalo: las de metro lineal. */
  tareasPorMetro?: TipoDeMuro[];
  guardarTipo: (tipo: {
    id: string | null;
    nombre: string;
    composicion: Composicion;
  }) => Promise<{ error?: string; id?: string }>;
  eliminarTipo: (id: string) => Promise<{ error?: string }>;
  planta: PlantaEnEdicion;
  slug: string;
  guardar: (
    slug: string,
    plantaId: string,
    datos: {
      nombre: string;
      altura: number;
      repeticiones: number;
      escala: unknown;
      dibujo: unknown;
    }
    /** `aviso`: se guardó, pero algo que va detrás —las bocas al cómputo— no. */
  ) => Promise<{ error?: string; aviso?: string }>;
  eliminar: (formData: FormData) => void;
  /** Las tareas del catálogo del cómputo que sirven de capa: las de m². */
  capasDisponibles: CapaDisponible[];
  /** Las tareas que sirven de tipo de muro: las de m² y las de m³. */
  tiposDeMuro: TipoDeMuro[];
  /** La definición de pisos de la obra: de ahí sale a qué nivel está esta
   *  planta y cuántos pisos la repiten. */
  pisosDeObra: Piso[];
  /** Las plantas de la obra, para asignarlas a los pisos, pasarle su escala a
   *  ésta (`escalaHeredada`) y decir cuáles tienen el punto guía. */
  plantasDeObra: ({
    id: string;
    nombre: string;
    conGuia: boolean;
    /** Lo que se superpone al calcar contra ella: su plano, sus muros, el
     *  contorno de sus ambientes y su punto guía. Null si no tiene escala o
     *  guía. */
    calco: {
      muros: Muro[];
      ambientes: Punto[][];
      guia: Punto;
      /** Su `Dibujo.giro`: el calco se gira lo que difieren las dos. */
      giro: number;
      imagen: { url: string; ancho: number; alto: number };
      /** Las líneas de su DWG, si salió de uno: el calco las dibuja nítidas
       *  en vez de la imagen. */
      lineas: string | null;
    } | null;
  } & PlanoConEscala)[];
  /** Las vigas del piso de arriba, en el edificio (`vigasDelPisoDeArriba`):
   *  las de fundación, vistas desde la planta de bases. */
  vigasDeArriba: VigaEnObra[];
  /** Suma a otra planta de la obra una columna de ésta, ya en el edificio
   *  (`columnaAlEdificio`): la mitad de pasarla de piso. */
  sumarColumnaA: (destinoId: string, columna: Columna) => Promise<{ error?: string }>;
  guardarPisos: (pisos: Piso[]) => Promise<{ error?: string }>;
}) {
  const router = useRouter();
  const { preguntar, dialogo: dialogoDeConfirmacion } = useConfirmacion();
  const { imagen } = planta;

  // Los muros, con lo de su tipo al día: el tipo pudo cambiar en otra planta.
  const [trazo, setTrazo] = useState<Trazo>(() => ({
    dibujo: {
      ...planta.dibujo,
      muros: conSusTipos(planta.dibujo.muros, new Map(tiposDeLaObra.map((t) => [t.id, t]))),
    },
    escala: planta.escala,
  }));
  const [pasado, setPasado] = useState<Trazo[]>([]);

  const [nombre, setNombre] = useState(planta.nombre);
  const [altura, setAltura] = useState(String(planta.altura));
  const [repeticiones, setRepeticiones] = useState(String(planta.repeticiones));

  // Una planta nueva arranca en la escala: es lo primero que hay que hacer y
  // lo único que no se puede saltear.
  const [herramienta, setHerramienta] = useState<Herramienta>(
    planta.escala ? "seleccionar" : "escala"
  );
  /** Si se dibuja la arquitectura o la estructura. */
  const [modo, setModo] = useState<Modo>("arquitectura");
  const [solapa, setSolapa] = useState<Solapa>("propiedades");
  /** Si está abierta la definición de pisos de la obra. */
  const [definiendoPisos, setDefiniendoPisos] = useState(false);
  // Con qué sale la próxima pieza de la estructura. El nombre vacío es "el
  // que sigue" (`nombreQueSigue`): se escribe sólo para empezar otra serie o
  // ponerle uno propio, vale para la pieza que se pone y después se vacía.
  const [moldeDeColumna, setMoldeDeColumna] = useState<{
    nombre: string;
    ancho: number;
    profundidad: number;
    ancla: Ancla;
    giro: number;
    material: Material;
    perfil: string;
    tarea: string | null;
  }>(() => ({
    ...COLUMNA_INICIAL,
    nombre: "",
    ancla: "centro",
    giro: 0,
    material: "hormigon",
    perfil: "",
    tarea: tareaSugerida(tiposDeMuro, "columnas"),
  }));
  const [moldeDeViga, setMoldeDeViga] = useState<{
    nombre: string;
    ancho: number;
    alto: number;
    referencia: Referencia;
    material: Material;
    perfil: string;
    tarea: string | null;
  }>(() => ({
    ...VIGA_INICIAL,
    nombre: "",
    referencia: "centro",
    material: "hormigon",
    perfil: "",
    tarea: tareaSugerida(tiposDeMuro, "vigas"),
  }));
  /** El tabique se traza como una viga; va de losa a losa como una columna. */
  const [moldeDeTabique, setMoldeDeTabique] = useState<{
    nombre: string;
    ancho: number;
    referencia: Referencia;
    tarea: string | null;
  }>(() => ({
    nombre: "",
    ancho: TABIQUE_INICIAL.ancho,
    referencia: "centro",
    tarea: tareaSugerida(tiposDeMuro, "tabiques"),
  }));
  const [moldeDeLosa, setMoldeDeLosa] = useState(() => ({
    nombre: "",
    espesor: LOSA_INICIAL.espesor,
    tarea: tareaSugerida(tiposDeMuro, "losas"),
  }));
  /** Las tareas que puede llevar una boca: las de Instalación Eléctrica por unidad. */
  const tareasDeLaBoca = useMemo(() => tareasDeBoca(tareasDelCatalogo), [tareasDelCatalogo]);
  // Con qué sale la próxima caja y el próximo centro. La tarea queda puesta
  // para las que siguen, como el tipo de muro: casi siempre se ponen varias
  // iguales seguidas.
  const [moldeDeBoca, setMoldeDeBoca] = useState<MoldeDeBoca>({
    tarea: null,
    caja: "rectangular",
    altura: ALTURA_INICIAL,
    simbolo: SIMBOLO_INICIAL.muro,
    modulos: modulosDelSimbolo(SIMBOLO_INICIAL.muro, "rectangular"),
    horizontal: false,
    color: "blanco",
    gabinete: GABINETE_INICIAL,
  });
  const [moldeDeCentro, setMoldeDeCentro] = useState<MoldeDeBoca>({
    tarea: null,
    caja: "rectangular",
    altura: ALTURA_INICIAL,
    simbolo: SIMBOLO_INICIAL.techo,
    modulos: [],
    horizontal: false,
    color: "blanco",
    gabinete: GABINETE_INICIAL,
  });
  const [moldeDeDebil, setMoldeDeDebil] = useState<MoldeDeBoca>({
    tarea: null,
    caja: "rectangular",
    altura: simboloDe(SIMBOLO_DE_SISTEMA.debiles).altura,
    simbolo: SIMBOLO_DE_SISTEMA.debiles,
    modulos: modulosDelSimbolo(SIMBOLO_DE_SISTEMA.debiles, "rectangular"),
    horizontal: false,
    color: "blanco",
    gabinete: GABINETE_INICIAL,
  });
  const [moldeDeTablero, setMoldeDeTablero] = useState<MoldeDeBoca>({
    tarea: null,
    caja: "rectangular",
    altura: simboloDe(SIMBOLO_DE_SISTEMA.tablero).altura,
    simbolo: SIMBOLO_DE_SISTEMA.tablero,
    modulos: [],
    horizontal: false,
    color: "blanco",
    gabinete: GABINETE_INICIAL,
  });
  /** Con qué sale lo que la herramienta elegida pone en un muro: la caja, lo
   *  débil o el tablero. Null si no pone nada en el muro. */
  const moldeEnMuro: MoldeDeBoca | null =
    herramienta === "boca"
      ? moldeDeBoca
      : herramienta === "debiles"
        ? moldeDeDebil
        : herramienta === "tablero"
          ? moldeDeTablero
          : null;
  /** La última caja que se puso con la herramienta: sus cotas quedan a mano
   *  para corregirlas sin cambiar de herramienta. */
  const [recienPuesta, setRecienPuesta] = useState<string | null>(null);
  /** Dónde caería la caja si se hiciera clic ahora. */
  const [fantasmaDeBoca, setFantasmaDeBoca] = useState<{ muroId: string; t: number; lado: 1 | -1 } | null>(null);
  const [vista, setVista] = useState<Vista | null>(null);
  const [tamano, setTamano] = useState<{ w: number; h: number } | null>(null);

  /** Los puntos de lo que se está dibujando y todavía no es nada. */
  const [enCurso, setEnCurso] = useState<Punto[]>([]);
  const [cursor, setCursor] = useState<{ punto: Punto; iman: boolean } | null>(null);
  const [seleccion, setSeleccion] = useState<Seleccion>(null);

  const [espesor, setEspesor] = useState(ESPESOR_INICIAL);
  const [referencia, setReferencia] = useState<ReferenciaDeMuro>("centro");
  /** De qué son los muros que se trazan: se elige una vez y vale para todos
   *  los que siguen, como el espesor. */
  const [tipoDeMuro, setTipoDeMuro] = useState<string | null>(null);
  /** Con la herramienta Esquina: el primer muro tocado, esperando el segundo. */
  const [primeroDeEsquina, setPrimeroDeEsquina] = useState<string | null>(null);
  const [avisoDeEsquina, setAvisoDeEsquina] = useState("");
  /** Con la herramienta Cortar: qué muro y dónde, y por dónde se lo puede cortar. */
  const [corte, setCorte] = useState<{
    muroId: string;
    t: number;
    posibles: number[];
    enganchado: boolean;
  } | null>(null);
  /** Los tipos de muro de la obra, como se están editando. */
  const [tipos, setTipos] = useState<TipoMuro[]>(tiposDeLaObra);
  /** Con qué tipo sale el próximo muro. */
  const [tipoMolde, setTipoMolde] = useState<string | null>(tiposDeLaObra[0]?.id ?? null);
  const [errorDeTipo, setErrorDeTipo] = useState("");
  /** El guardado de cada tipo, demorado: se guarda cuando se deja de tocar. */
  const guardadosPendientes = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [ortogonal, setOrtogonal] = useState(true);
  /** Si los puntos se alinean con las esquinas que ya están. */
  const [conGuias, setConGuias] = useState(true);
  /**
   * Si mover la punta de un muro se lleva a los que llegan a ella. Apagado de
   * entrada: prendido, dos muros que se tocaron una vez ya no se podían
   * separar, y acortar uno torcía al otro. Se prende para correr una esquina
   * entera.
   */
  const [puntasJuntas, setPuntasJuntas] = useState(false);
  /** La punta de un muro que se tocó última: queda quieta al escribirle el largo. */
  const [puntaFija, setPuntaFija] = useState<{ id: string; punta: "a" | "b" } | null>(null);
  /** Contra qué quedó alineado el punto que se está marcando o moviendo. */
  const [guias, setGuias] = useState<Guia[]>([]);
  /** La terminación tomada con Copiar, mientras se la va poniendo. */
  const [copiado, setCopiado] = useState<Copiado | null>(null);
  /** La cara del muro elegido que se está terminando, por su clave. */
  const [caraElegida, setCaraElegida] = useState<string | null>(null);
  /** La cara del muro elegido que está bajo el puntero en la lista de Caras:
   *  se marca en la planta, para saber cuál es. */
  const [caraSenalada, setCaraSenalada] = useState<string | null>(null);
  /** Los tipos de abertura de la obra, como se están editando. */
  const [tiposDeObra, setTiposDeObra] = useState<TipoDeAbertura[]>(tiposDeAberturaDeLaObra);
  /** El guardado de cada tipo de abertura, demorado: cuando se deja de tocar. */
  const aberturasPendientes = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  /** Lo que está oculto del plano, y si está abierto el menú para elegirlo. */
  // Las mismas que en el 3D: lo que se oculta acá se oculta allá.
  const { ve, poner: ponerCapaDeVista, ocultasDe } = useCapasDeVista();
  const ocultas = ocultasDe(CAPAS_DE_VISTA.map((c) => c.valor));
  const [capasAbiertas, setCapasAbiertas] = useState(false);
  /** Con la herramienta Capa: si se marca a mano, tramo por tramo, o se
   *  elige un ambiente y va por todo su perímetro. */
  const [capaAMano, setCapaAMano] = useState(false);
  /** Con qué sale la próxima capa. */
  const [moldeDeCapa, setMoldeDeCapa] = useState<Omit<CapaDibujada, "id" | "tramos">>({
    tarea: null,
    espesor: 0.02,
    desde: 0,
    hasta: "techo",
  });
  /** Con qué sale el próximo cajón: su fondo —null: 20 cm bajo el techo— y sus capas. */
  const [moldeDeCajon, setMoldeDeCajon] = useState<{ fondo: number | null; capas: Capa[] }>({
    fondo: null,
    capas: [],
  });
  /** Con qué sale la próxima superficie de venta: su tipo, su unidad y, si se escribe, su nombre. */
  // `acostada`, de la cochera: va acá y no en un estado propio para no sumarle
  // hooks al editor (al recargarse en desarrollo se perdería lo no guardado).
  // `copia`, la unidad que se está repitiendo, también.
  const [moldeDeSuperficie, setMoldeDeSuperficie] = useState<{
    tipo: TipoDeSuperficie;
    nombre: string;
    unidad: string;
    acostada?: boolean;
    copia?: CopiaDeUnidad;
  }>({
    tipo: "cubierta",
    nombre: "",
    unidad: "",
  });
  /** Si ya se avisó, en esta visita, que lo marcado reemplaza lo cargado a mano. */
  const yaAvisoManual = useRef(false);
  /** Con qué sale la próxima banquina: lo que sube —10 cm, la de una cocina— y sus capas. */
  const [moldeDeBanquina, setMoldeDeBanquina] = useState<{ alto: number; capas: Capa[] }>({
    alto: 0.1,
    capas: [],
  });
  /**
   * Con qué sale la herrería: qué se pone —la baranda que se traza, o la
   * puerta o el portón que se monta en ella— y el tipo elegido de cada clase.
   */
  const [moldeDeHerreria, setMoldeDeHerreria] = useState<{
    clase: ClaseDeHerreria;
    tipos: Partial<Record<ClaseDeHerreria, string>>;
  }>({ clase: "baranda", tipos: {} });
  /** Dónde caería la puerta o el portón si se hiciera clic ahora. */
  const [fantasmaDeModulo, setFantasmaDeModulo] = useState<{ tramoId: string; t: number; lado: 1 | -1 } | null>(null);
  /**
   * Con qué sale la próxima escalera: todo menos dónde va. El nombre vacío
   * es "el que sigue" (E1, E2…).
   */
  const [moldeDeEscalera, setMoldeDeEscalera] = useState<Omit<Escalera, "id" | "p" | "giro">>({
    ...ESCALERA_INICIAL,
    nombre: "",
    altura: null,
    primerTramo: null,
    tarea: null,
    tareaNariz: null,
  });
  /**
   * Con qué sale la próxima base: todo menos dónde va. El nombre vacío es
   * "el que sigue" (B1, B2…).
   */
  const [moldeDeBase, setMoldeDeBase] = useState<MoldeDeBase>(() => ({
    ...BASE_INICIAL,
    nombre: "",
    tarea: tiposDeMuro.find((t) => esM3(t.unidad) && /\bbases?\b/i.test(t.nombre))?.id ?? null,
    // La del hormigón de limpieza, no la limpieza del terreno.
    tareaLimpieza:
      tiposDeMuro.find((t) => /limpieza/i.test(t.nombre) && /hormig|h[°º]/i.test(t.nombre))?.id ?? null,
  }));
  /** Los puntos de la capa que se marca a mano, cada uno sobre una cara. */
  const [puntosDeCapa, setPuntosDeCapa] = useState<PuntoEnCara[]>([]);
  /**
   * El modo cielorraso: todo lo demás del plano se transparenta y se deja de
   * poder tocar, así lo único que se mueve es el cielorraso del ambiente
   * elegido y su buña. Sin eso, el borde del cielorraso nace encima del
   * contorno del ambiente y no hay forma de saber cuál de los dos se agarra.
   */
  const [verCielorraso, setVerCielorraso] = useState(false);
  /** El muro desde cuyo corte se llegó a la capa elegida: para volver a él. */
  const [muroDeOrigen, setMuroDeOrigen] = useState<string | null>(null);
  /** Dónde está el puntero con la herramienta Capa: lo que saldría con un clic. */
  const [punteroDeCapa, setPunteroDeCapa] = useState<Punto | null>(null);

  // La abertura que se va a colocar. Un molde por tipo: pasar de puerta a
  // ventana no puede dejar una ventana de 2,05 de alto.
  const [tipoAbertura, setTipoAbertura] = useState<TipoAbertura>("puerta");
  const [moldes, setMoldes] = useState<Record<TipoAbertura, Molde>>({
    puerta: aMolde(ABERTURA_INICIAL.puerta),
    ventana: aMolde(ABERTURA_INICIAL.ventana),
  });
  /** Dónde caería la abertura si se hiciera clic ahora. */
  const [fantasma, setFantasma] = useState<{
    muroId: string;
    t: number;
    lado: 1 | -1;
  } | null>(null);

  /** Los dos puntos de la regla ya marcados, esperando sus metros. */
  const [reglaMarcada, setReglaMarcada] = useState<{ a: Punto; b: Punto } | null>(null);
  const [metrosDeRegla, setMetrosDeRegla] = useState("");

  /**
   * La distancia que se acaba de tomar con Medir. Vive sólo acá: no entra al
   * dibujo, no se guarda y no cuenta como cambio. Es la cinta métrica, para
   * sacarse una duda sin dejar nada en el plano.
   */
  const [medicion, setMedicion] = useState<{ a: Punto; b: Punto } | null>(null);

  const [sucio, setSucio] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Las líneas del DWG del que salió el plano, si salió de uno. Se bajan
   * aparte, después de abrir —es un JSON comprimido en Drive—, y hasta que
   * llegan el imán no las ve. Atraen como lo dibujado, salvo que sus esquinas
   * no guían (`esquinasSinGuia`); con el plano de fondo oculto no atraen.
   */
  const [fondoCad, setFondoCad] = useState<FondoCad | null>(null);
  const urlDeLineas = planta.lineas;
  useEffect(() => {
    if (!urlDeLineas) return;
    let vigente = true;
    (async () => {
      try {
        const fondo = await bajarFondoCad(urlDeLineas);
        if (vigente) setFondoCad(fondo);
      } catch {
        if (vigente) setError("No se pudieron abrir las líneas del DWG: el imán no se va a pegar a ellas.");
      }
    })();
    return () => {
      vigente = false;
    };
  }, [urlDeLineas]);
  const fondoDelIman = useMemo(() => {
    if (!fondoCad) return null;
    const fondo = fondoParaElIman(fondoCad);
    for (const p of fondo.puntos) esquinasSinGuia.add(p);
    return fondo;
  }, [fondoCad]);
  /**
   * Las líneas y los textos del DWG dibujados como vectores, encima de la
   * imagen: nítidos con cualquier zoom, que la imagen de 4000 px no da
   * (pedido del usuario, 29/12/2026: "se ve muy pixelado para ubicar muros").
   * Un solo trazo para todas las líneas, con el grosor fijo en pantalla
   * (`non-scaling-stroke`): así no se rehace al acercarse.
   */
  const dibujoDelFondo = useMemo(
    () => (fondoCad ? dibujarFondoCad(fondoCad, mesa.MESA.tinta, "#4A525D") : null),
    [fondoCad]
  );
  const [guardando, iniciarGuardado] = useTransition();
  const [pasandoCapas, iniciarPaseDeCapas] = useTransition();

  const lienzo = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const paneo = useRef<{ x0: number; y0: number; vista: Vista } | null>(null);
  const arrastre = useRef<Agarre | null>(null);
  /** La planta contra la que se calca con el punto guía, o null. */
  const [calcoDe, setCalcoDe] = useState<string | null>(null);
  /**
   * Las líneas del DWG del calco, ya dibujadas en magenta: nítidas con
   * cualquier zoom, que su imagen de 4000 px no da (pedido del usuario,
   * 29/12/2026: "el plano que se calca de fondo queda muy pixelado"). Se
   * bajan al elegir el calco (`calcarContra`); `url` dice de cuál son.
   */
  const [lineasDelCalco, setLineasDelCalco] = useState<{ url: string; conTextos: boolean; dibujo: React.ReactNode } | null>(
    null
  );
  /**
   * El calco agarrado: dónde se lo agarró, dónde estaba el punto guía y el
   * dibujo de antes, que entra al historial recién al moverse. Si se suelta
   * sin moverlo fue un clic, y el punto guía va donde se hizo. `porLaGuia`:
   * se lo agarró de su mira, y su guía va pegado al puntero, con el imán a
   * las esquinas de este plano; si no, se corre entero lo que se mueve.
   */
  const calcoAgarrado = useRef<{
    x0: number;
    y0: number;
    guia0: Punto;
    antes: Trazo;
    movido: boolean;
    porLaGuia: boolean;
  } | null>(null);
  /**
   * La línea auxiliar que se arrastra: una nueva que sale de un borde del
   * plano, o una que ya estaba. Entra al historial recién al moverse; soltada
   * afuera del plano, se borra.
   */
  const auxiliarAgarrada = useRef<{
    id: string;
    horizontal: boolean;
    x0: number;
    y0: number;
    antes: Trazo;
    movido: boolean;
  } | null>(null);
  /** El dibujo de antes del arrastre, hasta que algo se mueve de verdad: un
   *  clic que sólo selecciona no tiene que dejar un "deshacer" que no hace nada. */
  const antesDeArrastrar = useRef<Trazo | null>(null);
  /** El dibujo de cuando se agarró, durante todo el arrastre —el de arriba se
   *  vacía apenas algo se mueve—: contra él se ubican las aberturas del muro
   *  que se estira. */
  const alAgarrar = useRef<Trazo | null>(null);
  /** Dónde estaba el puntero al agarrar, para saber si ya es un arrastre. */
  const dondeSeAgarro = useRef<{ x: number; y: number } | null>(null);
  /** El último toque sobre un lado o un punto: dos seguidos son un doble clic. */
  const ultimoToque = useRef<{ clave: string; cuando: number } | null>(null);

  const v = vista ?? (tamano ? encuadrar(tamano, imagen) : { x: 0, y: 0, k: 1 });
  /** Un píxel de pantalla, en unidades del plano: para que los trazos y las
   *  letras no engorden al acercar. */
  const u = 1 / v.k;

  const { escala } = trazo;
  // Los muros con lo que suman sus capas dibujadas (`Muro.acabado`): sale de
  // las capas cada vez, y es lo que pone la cara terminada afuera de la última.
  const dibujo = useMemo(
    () => ({ ...trazo.dibujo, muros: conAcabado(trazo.dibujo.muros, trazo.dibujo.capas) }),
    [trazo.dibujo]
  );
  const mpp = metrosPorPixel(escala);
  const medidas = medir(dibujo, escala, Number(altura) || 0);
  // El calco: otra planta superpuesta a ésta en metros, con su punto guía
  // sobre el de ésta. Sólo con la herramienta Punto guía y con las dos
  // escalas: sin ellas no hay cómo llevar sus medidas a este plano.
  const elegidaParaCalcar = plantasDeObra.find((p) => p.id === calcoDe);
  const mppDelCalco = elegidaParaCalcar ? metrosPorPixel(elegidaParaCalcar.escala) : null;
  const calco =
    (herramienta === "guia" || herramienta === "enderezar") &&
    mpp !== null &&
    mppDelCalco !== null &&
    elegidaParaCalcar?.calco
      ? { ...elegidaParaCalcar.calco, nombre: elegidaParaCalcar.nombre, mpp: mppDelCalco }
      : null;
  /** Dónde cae el punto guía del calco en este plano: el de esta planta, o el
   *  medio del plano mientras todavía no tiene. */
  const guiaDelCalco = dibujo.guia ?? { x: imagen.ancho / 2, y: imagen.alto / 2 };
  // Los cuerpos de sus muros, en píxeles de su plano: una vez por planta
  // elegida, no en cada movimiento del arrastre.
  const cuerposDelCalco = useMemo(() => {
    const elegida = plantasDeObra.find((p) => p.id === calcoDe);
    const suMpp = elegida ? metrosPorPixel(elegida.escala) : null;
    if (!elegida?.calco || suMpp === null) return [];
    const { muros } = elegida.calco;
    return muros.map((m) => cuerpoDeMuro(m, muros, suMpp, 1));
  }, [plantasDeObra, calcoDe]);
  // Los pisos de la obra que son esta planta, de abajo hacia arriba. Si tiene
  // alguno, **ellos dicen cuántos pisos la repiten**; si todavía no se le
  // asignó ninguno, vale lo que se cargó a mano en "Pisos iguales".
  const pisosDeLaPlanta = pisosDeObra.filter((p) => p.plantaId === planta.id);
  /** Cuánto hay de piso terminado a piso terminado en cada uno de ellos. */
  const alturasDePiso = pisosDeLaPlanta.map((p) => p.altura);
  /** A cuánto está el piso terminado que la estructura de esta planta
   *  sostiene —el del piso de arriba—, o null si la planta no es de ninguno. */
  const pisoAPiso = pisosDeObra.find((p) => p.plantaId === planta.id)?.altura ?? null;
  const pisos =
    pisosDeLaPlanta.length > 0
      ? pisosDeLaPlanta.length
      : Math.max(1, Math.round(Number(repeticiones)) || 1);

  // Lo que sale del dibujo y no cambia mientras sólo se mueve el puntero. Se
  // rehace cuando cambian los muros, las aberturas, la escala o el zoom, y no
  // en cada movimiento: con una planta entera son miles de cuentas.
  const { cuerpos, murosPorSuCuerpo, bordes, rincones, solapes } = useMemo(() => {
    // Por dónde va el cuerpo de cada muro. No es su línea marcada: con una
    // cara de referencia el cuerpo queda corrido, y en las esquinas se estira.
    const cuerpos = new Map(
      dibujo.muros.map((m) => [m.id, cuerpoDeMuro(m, dibujo.muros, mpp, u)])
    );

    // Los muros por el eje de su cuerpo: es ahí donde se colocan, se deslizan
    // y se dibujan las aberturas, no sobre la línea que se marcó.
    const murosPorSuCuerpo = dibujo.muros.map((m) => {
      const cuerpo = cuerpos.get(m.id);
      return cuerpo ? { ...m, a: cuerpo.ejeA, b: cuerpo.ejeB } : m;
    });

    // Los bordes de cada muro: las esquinas y las caras de su cuerpo, los
    // rincones donde se encuentra con otro y las esquinas de sus aberturas. Es
    // contra lo que se alinea todo lo que se dibuja después: el contorno de un
    // ambiente va por la cara del muro, no por la línea con la que se lo
    // marcó. Sin escala no hay bordes: el espesor del trazo es de pantalla, no
    // del plano.
    const bordes = new Map<string, { esquinas: Punto[]; caras: { a: Punto; b: Punto }[] }>();
    const rincones: { de: [string, string]; punto: Punto }[] = [];
    if (mpp !== null) {
      for (const m of dibujo.muros) {
        const cuerpo = cuerpos.get(m.id);
        if (!cuerpo) continue;
        bordes.set(m.id, { esquinas: esquinasDeCuerpo(cuerpo), caras: carasDeCuerpo(cuerpo) });
      }

      // Los rincones son de los dos muros que los forman, y van aparte para
      // saber de cuáles: si uno de los dos se está moviendo, su rincón no
      // puede atraer. Guardados entre las esquinas del vecino atraían igual, y
      // la punta que se arrastraba se alineaba con el rincón de su propia
      // otra punta: el muro quedaba torcido por medio espesor.
      for (let i = 0; i < dibujo.muros.length; i++) {
        const uno = bordes.get(dibujo.muros[i].id);
        if (!uno) continue;
        for (let j = i + 1; j < dibujo.muros.length; j++) {
          const otro = bordes.get(dibujo.muros[j].id);
          if (!otro) continue;
          for (const punto of crucesDeCaras(uno.caras, otro.caras)) {
            rincones.push({ de: [dibujo.muros[i].id, dibujo.muros[j].id], punto });
          }
        }
      }

      for (const ab of dibujo.aberturas) {
        const muro = murosPorSuCuerpo.find((m) => m.id === ab.muroId);
        const cuerpo = cuerpos.get(ab.muroId);
        const borde = bordes.get(ab.muroId);
        if (!muro || !cuerpo || !borde) continue;
        // Las cuatro esquinas del vano, sobre las dos caras del muro.
        const forma = formaDeAbertura(muro, ab.t, ab.ancho, mpp, u);
        const medio = cuerpo.grosor / 2;
        borde.esquinas.push(
          forma.en(-forma.medio, -medio),
          forma.en(forma.medio, -medio),
          forma.en(forma.medio, medio),
          forma.en(-forma.medio, medio)
        );
      }
    }

    return {
      cuerpos,
      murosPorSuCuerpo,
      bordes,
      rincones,
      // Los muros que están uno encima de otro: ese largo se cuenta dos veces.
      solapes: solapesDeMuros(dibujo.muros, mpp),
    };
  }, [dibujo.muros, dibujo.aberturas, mpp, u]);

  const encimados = new Set(solapes.flatMap((s) => s.ids));

  // Cada muro en corte: sus capas y su núcleo, recortados en las uniones.
  const franjas = useMemo(
    () => new Map(dibujo.muros.map((m) => [m.id, franjasEnPlanta(m, dibujo.muros, mpp)] as const)),
    [dibujo.muros, mpp]
  );

  /**
   * Las líneas de cada capa de muro, sin las juntas con la misma capa del
   * muro de al lado: en una esquina o donde un muro sigue a otro en línea, si
   * es el mismo material de los dos lados —las mismas tareas en ese lado de
   * su tipo— la capa se lee de corrido, sin la raya que las separa. Donde
   * cambia el material, la junta queda.
   */
  const lineasDeCapas = useMemo(() => {
    const tipoDe = new Map(tipos.map((t) => [t.id, t]));
    const materialDe = (m: Muro, clase: "exterior" | "interior"): string | null => {
      const tipo = m.tipo ? tipoDe.get(m.tipo) : undefined;
      if (!tipo) return null;
      return tipo[clase]
        .filter((c) => c.espesor > 0)
        .map((c) => c.tarea ?? "")
        .join("|");
    };
    const capas = dibujo.muros.flatMap((m) =>
      (franjas.get(m.id) ?? []).flatMap((f, k) =>
        f.clase === "nucleo"
          ? []
          : [
              {
                muroId: m.id,
                k,
                material: materialDe(m, f.clase),
                lados: f.puntos.map((p, i) => [p, f.puntos[(i + 1) % f.puntos.length]] as const),
              },
            ]
      )
    );
    const mismo = (a: Punto, b: Punto) => Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05;
    const lineas = new Map<string, (readonly [Punto, Punto])[]>();
    for (const capa of capas) {
      const queda = capa.lados.filter(
        ([a, b]) =>
          capa.material === null ||
          !capas.some(
            (otra) =>
              otra.muroId !== capa.muroId &&
              otra.material === capa.material &&
              otra.lados.some(([c, d]) => (mismo(a, c) && mismo(b, d)) || (mismo(a, d) && mismo(b, c)))
          )
      );
      lineas.set(`${capa.muroId}-${capa.k}`, queda);
    }
    return lineas;
  }, [dibujo.muros, franjas, tipos]);

  // Las caras de los muros con sus m² y sus capas: lo que se termina.
  const alturaDePlanta = Number(altura) || 0;
  const mapaDeTipos = useMemo(() => new Map(tipos.map((t) => [t.id, t])), [tipos]);
  const terminaciones = useMemo(
    () => medirCaras(dibujo, mpp, alturaDePlanta, pisoAPiso, mapaDeTipos),
    [dibujo, mpp, alturaDePlanta, pisoAPiso, mapaDeTipos]
  );
  const nombreDeCapa = useMemo(
    () =>
      new Map(
        [...capasDisponibles, ...tiposDeMuro, ...tareasPorMetro].map((c) => [c.id, c.nombre])
      ),
    [capasDisponibles, tiposDeMuro, tareasPorMetro]
  );
  const tipoPorId = useMemo(() => new Map(tiposDeMuro.map((t) => [t.id, t])), [tiposDeMuro]);
  const tipoDelMolde = tipoMolde ? mapaDeTipos.get(tipoMolde) ?? null : null;
  /** Lo que puede ser una capa de un muro: lo de m² y lo de m³. */
  const tareasDeCapa = tiposDeMuro;
  /** Lo que puede ser una capa de una banquina: todo lo que ella mide —el
   *  ladrillo común en m³, el revoque en m², un guardacanto en metros—. Con las
   *  de m² solas, como un cielorraso, el ladrillo no se podía elegir. */
  const tareasDeBanquina = useMemo(
    () => tareasDelCatalogo.filter((t) => queMide(t.unidad) !== null),
    [tareasDelCatalogo]
  );
  /** Lo que puede revestir sus lados: en m², en metros o por unidad. En m³ no
   *  hay qué medirle. */
  const tareasDeRevestimiento = useMemo(
    () => tareasDelCatalogo.filter((t) => ["superficie", "largo", "unidades"].includes(queMide(t.unidad) ?? "")),
    [tareasDelCatalogo]
  );
  const largoEncimado = solapes.reduce((t, s) => t + s.largo, 0) * (mpp ?? 0);

  // La estructura: cuánto hormigón lleva, y la huella de cada columna y cada
  // viga, que es lo que se dibuja y a lo que se pega lo demás. Sin escala no
  // hay huellas: una sección en metros no tiene tamaño en el plano.
  const { estructura } = dibujo;
  const hormigon = useMemo(
    () => medirEstructura(estructura, mpp, alturaDePlanta, pisoAPiso),
    [estructura, mpp, alturaDePlanta, pisoAPiso]
  );
  const huellas = useMemo(
    () =>
      new Map<string, Punto[]>(
        mpp === null
          ? []
          : [
              ...estructura.columnas.map((c): [string, Punto[]] => [c.id, huellaDeColumna(c, mpp)]),
              ...estructura.vigas.map((v): [string, Punto[]] => [v.id, huellaDeVigaUnida(v, estructura.vigas, mpp)]),
            ]
      ),
    [estructura.columnas, estructura.vigas, mpp]
  );
  /**
   * Las piezas de hormigón con la huella cuyos lados se marcan vistos: el
   * lado `i` va del punto `i` al que sigue.
   */
  const ladosDeEstructura = [
    ...estructura.losas.map((l) => ({ clase: "losas" as const, id: l.id, huella: l.puntos, vistas: l.vistas })),
    ...estructura.vigas
      .filter((v) => v.material === "hormigon")
      .map((v) => ({ clase: "vigas" as const, id: v.id, huella: huellas.get(v.id) ?? [], vistas: v.vistas })),
    ...estructura.columnas
      .filter((c) => c.material === "hormigon")
      .map((c) => ({ clase: "columnas" as const, id: c.id, huella: huellas.get(c.id) ?? [], vistas: c.vistas })),
  ];
  /** El encofrado de la planta, común y visto, pieza por pieza. */
  const encofrado = useMemo(
    () => medirEncofrado(estructura, mpp, alturaDePlanta, pisoAPiso, hormigon),
    [estructura, mpp, alturaDePlanta, pisoAPiso, hormigon]
  );
  /** Entre qué alturas queda cada viga: dice cómo se la dibuja en planta. */
  const vigasMedidas = new Map((hormigon?.vigas ?? []).map((v) => [v.id, v]));
  const hayEstructura =
    estructura.columnas.length + estructura.vigas.length + estructura.losas.length + dibujo.bases.length > 0;

  // ---- El lienzo mide lo que le deja la ventana ---------------------------

  useEffect(() => {
    const el = lienzo.current;
    if (!el) return;

    const observador = new ResizeObserver(([entrada]) => {
      setTamano({
        w: entrada.contentRect.width,
        h: entrada.contentRect.height,
      });
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  // La rueda acerca y aleja sin mover lo que está debajo del cursor. Va con
  // `addEventListener` y no con `onWheel` porque React lo registra pasivo, y
  // así no se puede frenar que además se desplace la página.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;

    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      const caja = el.getBoundingClientRect();
      const px = e.clientX - caja.left;
      const py = e.clientY - caja.top;

      setVista((previa) => {
        const base = encuadrar({ w: caja.width, h: caja.height }, imagen);
        const actual = previa ?? base;
        const k = Math.min(
          40,
          Math.max(base.k * 0.4, actual.k * Math.exp(-e.deltaY * 0.0015))
        );
        return {
          k,
          x: actual.x + px / actual.k - px / k,
          y: actual.y + py / actual.k - py / k,
        };
      });
    };

    el.addEventListener("wheel", rueda, { passive: false });
    return () => el.removeEventListener("wheel", rueda);
  }, [imagen]);

  // Cerrar la pestaña con el dibujo a medio guardar pierde el calco entero.
  /** Se recarga a propósito, con todo guardado: sin el aviso de salir. */
  const recargandoGuardado = useRef(false);
  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => {
      if (!recargandoGuardado.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  // ---- Cambios --------------------------------------------------------------

  const cambiar = (nuevo: Trazo) => {
    setPasado((p) => [...p.slice(-99), trazo]);
    setTrazo(nuevo);
    setSucio(true);
  };

  const deshacer = () => {
    // Primero lo que se está dibujando: sacar el último punto de un ambiente a
    // medio cerrar es lo que se espera, no perder el muro anterior.
    if (puntosDeCapa.length > 0) {
      setPuntosDeCapa(puntosDeCapa.slice(0, -1));
      return;
    }
    if (enCurso.length > 0) {
      setEnCurso(enCurso.slice(0, -1));
      return;
    }
    const anterior = pasado[pasado.length - 1];
    if (!anterior) return;
    setPasado(pasado.slice(0, -1));
    setTrazo(anterior);
    setSeleccion(null);
    setSucio(true);
  };

  /** Elige algo del plano y abre su ficha: es para verla que se lo tocó. */
  const elegir = (cual: NonNullable<Seleccion>) => {
    // Con Shift, lo tocado se suma a lo elegido, o sale si ya estaba.
    if (sumandoConShift && cual.tipo !== "varios") {
      anotarShift(false);
      const pieza = piezaDe(cual);
      if (pieza) {
        const antes = piezasDeLaSeleccion(seleccion);
        const ya = antes.some((p) => p.tipo === pieza.tipo && p.id === pieza.id);
        setSeleccion(
          seleccionDePiezas(ya ? antes.filter((p) => p.tipo !== pieza.tipo || p.id !== pieza.id) : [...antes, pieza])
        );
        setSolapa("propiedades");
        return;
      }
    }
    setSeleccion(cual);
    setSolapa("propiedades");
  };

  /**
   * Lo que se lleva al copiar algo elegido: lo que vive encima de otra cosa
   * —una abertura, una boca en un muro, un tramo de capa, una puerta de
   * herrería— va con lo suyo, así que se elige lo suyo.
   */
  const piezaDe = (sel: Una): Pieza | null => {
    switch (sel.tipo) {
      case "abertura": {
        const muroId = dibujo.aberturas.find((a) => a.id === sel.id)?.muroId;
        return muroId ? { tipo: "muro", id: muroId } : null;
      }
      case "capa": {
        const capa = dibujo.capas.find((c) => c.id === sel.id);
        const muroId = capa?.tramos[sel.tramo ?? 0]?.muroId ?? capa?.tramos[0]?.muroId;
        return muroId ? { tipo: "muro", id: muroId } : null;
      }
      case "buna":
        return { tipo: "ambiente", id: sel.id };
      case "modulo": {
        const tramoId = herreria.modulos.find((m) => m.id === sel.id)?.tramoId;
        return tramoId ? { tipo: "herreria", id: tramoId } : null;
      }
      case "boca": {
        const boca = dibujo.electricidad.bocas.find((b) => b.id === sel.id);
        if (!boca) return null;
        return boca.en === "muro" ? { tipo: "muro", id: boca.muroId } : { tipo: "boca", id: boca.id };
      }
      // La escalera todavía no se copia ni se espeja con lo demás. La base sí
      // (pedido del usuario, 29/12/2026: "para agilizar el armado").
      case "escalera":
        return null;
      case "base":
        return { tipo: "base", id: sel.id };
      default:
        return { tipo: sel.tipo, id: sel.id };
    }
  };

  /** Lo elegido, una cosa o varias, como piezas. */
  const piezasDeLaSeleccion = (sel: Seleccion): Pieza[] => {
    if (!sel) return [];
    if (sel.tipo === "varios") return sel.piezas;
    const pieza = piezaDe(sel);
    return pieza ? [pieza] : [];
  };

  /** Si una clase de cosa está a la vista: el rectángulo no elige lo oculto. */
  const seVePieza = (tipo: TipoDePieza, s?: Superficie): boolean => {
    switch (tipo) {
      case "muro":
        return ve("muros");
      case "ambiente":
        return ve("ambientes");
      case "cajon":
        return ve("cajones");
      case "banquina":
        return ve("banquinas");
      case "herreria":
        return ve("herreria");
      case "columna":
      case "viga":
      case "losa":
      case "base":
        return ve("estructura");
      case "boca":
        return ve("electricidad");
      case "superficie":
        return !!s && ve(CAPA_DE_CLASE[s.clase]);
    }
  };

  /** Arranca la copia de lo elegido: sigue al puntero y cada clic pone una. */
  const empezarCopia = (piezas: Pieza[]) => {
    if (piezas.length === 0) return;
    elegirHerramienta("pegar");
    setSeleccion({ tipo: "varios", id: "", piezas, copia: { piezas, giro: 0, espejada: false } });
    setSolapa("propiedades");
  };

  /** Cómo cae la copia si se hace clic en `punto`: centrada ahí, girada y
   *  espejada como se pidió, y pegada a lo dibujado. */
  const movidaDeLaCopia = (copia: NonNullable<Varios["copia"]>, punto: Punto): Movida | null => {
    const puntos = puntosDePiezas(dibujo, copia.piezas);
    const centro = centroDeLaCaja(puntos);
    if (!centro) return null;
    const movida = movidaDeCopia(centro, punto, copia.giro, copia.espejada);
    const en = corrimientoParaPegar(
      puntos.map((p) => moverPunto(movida, p)),
      verticesMenos(),
      lineasDeApoyo(),
      IMAN * u
    );
    return movidaCorrida(movida, en);
  };

  /** Pone una copia donde se hizo clic. Se siguen poniendo; la última queda
   *  elegida, para espejarla o copiarla de nuevo. */
  const ponerCopiaDeVarios = (punto: Punto) => {
    if (seleccion?.tipo !== "varios" || !seleccion.copia) return;
    const movida = movidaDeLaCopia(seleccion.copia, punto);
    if (!movida) return;
    const hecho = llevarPiezas(dibujo, seleccion.copia.piezas, movida, {
      copia: true,
      nuevoId: () => crypto.randomUUID(),
      unidades: unidadesDeLaPlanta,
    });
    cambiar({ escala, dibujo: hecho.dibujo });
    setSeleccion({ ...seleccion, piezas: hecho.piezas });
  };

  /** Espeja lo elegido, o una copia, con esa movida. Queda elegido lo
   *  espejado. */
  const aplicarEspejo = (piezas: Pieza[], movida: Movida, copia: boolean) => {
    const hecho = llevarPiezas(dibujo, piezas, movida, {
      copia,
      nuevoId: () => crypto.randomUUID(),
      unidades: unidadesDeLaPlanta,
    });
    cambiar({ escala, dibujo: hecho.dibujo });
    setSeleccion(seleccionDePiezas(hecho.piezas));
  };

  /**
   * Espeja sobre una línea vertical u horizontal. Lo elegido se da vuelta en
   * su lugar, sobre su centro; una copia sale al lado, pegada a su borde de
   * la derecha o de abajo: la unidad de al lado.
   */
  const espejarSobreEje = (piezas: Pieza[], eje: "vertical" | "horizontal", copia: boolean) => {
    const caja = cajaDePuntos(puntosDePiezas(dibujo, piezas));
    if (!caja) return;
    const x = copia ? caja.max.x : (caja.min.x + caja.max.x) / 2;
    const y = copia ? caja.max.y : (caja.min.y + caja.max.y) / 2;
    aplicarEspejo(
      piezas,
      eje === "vertical" ? espejoSobre({ x, y: 0 }, { x, y: 1 }) : espejoSobre({ x: 0, y }, { x: 1, y }),
      copia
    );
  };

  /** Espejar sobre una línea que se marca con dos clics, o (`medio`) sobre
   *  el medio entre dos puntos: lo del primero cae justo sobre el segundo. */
  const empezarEje = (piezas: Pieza[], copia: boolean, medio = false) => {
    if (piezas.length === 0) return;
    elegirHerramienta("espejo");
    setSeleccion({ tipo: "varios", id: "", piezas, eje: { copia, a: null, medio } });
  };

  /** El espejo de la línea marcada, con su segundo punto en `b`. */
  const espejoDelEje = (eje: NonNullable<Varios["eje"]> & { a: Punto }, b: Punto): Movida =>
    eje.medio ? espejoEntre(eje.a, b) : espejoSobre(eje.a, b);

  /** Un punto de la línea del espejo: el primero se guarda; con el segundo,
   *  se espeja. */
  const marcarEje = (p: Punto) => {
    if (seleccion?.tipo !== "varios" || !seleccion.eje) return;
    const { eje, piezas } = seleccion;
    if (!eje.a) {
      setSeleccion({ ...seleccion, eje: { ...eje, a: p } });
      return;
    }
    if (mismoPunto(eje.a, p)) return;
    elegirHerramienta("seleccionar");
    aplicarEspejo(piezas, espejoDelEje({ ...eje, a: eje.a }, p), eje.copia);
  };

  const elegirHerramienta = (h: Herramienta) => {
    setHerramienta(h);
    // Las aberturas arrancan con las medidas de su tipo, si el nombre del
    // molde ya es uno de la planta.
    if (h === "abertura") {
      setMoldes((antes) => {
        const ahora = { ...antes };
        for (const tipo of ["puerta", "ventana"] as const) {
          const t = tiposDeAberturas.find((x) => x.tipo === tipo && x.nombre === antes[tipo].nombre.trim());
          if (!t) continue;
          ahora[tipo] = {
            ...antes[tipo],
            ancho: String(t.ancho),
            alto: String(t.alto),
            apertura: t.apertura ?? antes[tipo].apertura,
            hojas: t.hojas ?? antes[tipo].hojas,
            marco: t.marco,
          };
        }
        return ahora;
      });
    }
    setRecienPuesta(null);
    // Una herramienta de dibujar muestra sus opciones, no lo que estaba elegido.
    // Pegar y Espejo trabajan sobre lo elegido entre varios; al volver a
    // Seleccionar, lo elegido queda y la copia o la línea se sueltan.
    if (h !== "seleccionar" && h !== "mover" && h !== "pegar" && h !== "espejo") setSeleccion(null);
    else if (h === "seleccionar" || h === "mover") {
      setSeleccion((s) => (s?.tipo === "varios" && (s.copia || s.eje) ? seleccionDePiezas(s.piezas) : s));
    }
    // Las que traen opciones —el espesor del muro, la sección de la viga— las
    // muestran en Propiedades.
    if (h !== "seleccionar" && h !== "mover" && h !== "ambiente") setSolapa("propiedades");
    setEnCurso([]);
    setPuntosDeCapa([]);
    setPunteroDeCapa(null);
    setCursor(null);
    setFantasma(null);
    setFantasmaDeBoca(null);
    setGuias([]);
    setMedicion(null);
    if (h !== "copiar") setCopiado(null);
    if (h !== "repetir") setMoldeDeSuperficie((m) => (m.copia ? { ...m, copia: undefined } : m));
    if (h !== "escala") setReglaMarcada(null);
  };

  /** Pasa de la arquitectura a la estructura, o al revés. Lo elegido se
   *  suelta: del otro lado no se puede tocar. */
  const elegirModo = (nuevo: Modo) => {
    if (nuevo === modo) return;
    setModo(nuevo);
    setSeleccion(null);
    setCaraElegida(null);
    elegirHerramienta("seleccionar");
  };

  // ---- La estructura --------------------------------------------------------

  /** El trazo con una pieza de la estructura cambiada. */
  const conPieza = <K extends ClaseDePieza>(
    clase: K,
    id: string,
    cambios: Partial<Estructura[K][number]>
  ): Trazo => ({
    escala,
    dibujo: {
      ...dibujo,
      estructura: {
        ...estructura,
        [clase]: (estructura[clase] as { id: string }[]).map((pieza) =>
          pieza.id === id ? { ...pieza, ...cambios } : pieza
        ),
      },
    },
  });

  /**
   * Cambia algo de una pieza. El nombre, mientras se tipea, no entra al
   * historial: si no, deshacer iría sacando las letras de a una.
   */
  const cambiarPieza = <K extends ClaseDePieza>(
    clase: K,
    id: string,
    cambios: Partial<Estructura[K][number]>,
    alHistorial = true
  ) => {
    if (alHistorial) {
      cambiar(conPieza(clase, id, cambios));
    } else {
      setTrazo(conPieza(clase, id, cambios));
      setSucio(true);
    }
  };

  /** El mismo cambio en varias piezas de una clase, en un solo paso del historial. */
  const cambiarPiezas = <K extends ClaseDePieza>(
    clase: K,
    ids: string[],
    cambios: Partial<Estructura[K][number]>
  ) => {
    const cuales = new Set(ids);
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        estructura: {
          ...estructura,
          [clase]: (estructura[clase] as Estructura[K][number][]).map((p) =>
            cuales.has(p.id) ? { ...p, ...cambios } : p
          ),
        },
      },
    });
  };

  /**
   * Las piezas de hormigón sin tarea —dibujadas antes de que salieran con la
   * suya—, con la que les sugiere el catálogo por su clase: sin tarea no
   * pasan al cómputo ni se pueden marcar en el avance.
   */
  const sugeridas = {
    columnas: tareaSugerida(tiposDeMuro, "columnas"),
    vigas: tareaSugerida(tiposDeMuro, "vigas"),
    tabiques: tareaSugerida(tiposDeMuro, "tabiques"),
    losas: tareaSugerida(tiposDeMuro, "losas"),
  };
  const piezasSinTarea = {
    columnas: sugeridas.columnas
      ? estructura.columnas.filter((c) => c.material !== "metalica" && c.tarea === null)
      : [],
    vigas: estructura.vigas.filter(
      (v) => v.material !== "metalica" && v.tarea === null && (v.tabique ? sugeridas.tabiques : sugeridas.vigas)
    ),
    losas: sugeridas.losas ? estructura.losas.filter((l) => l.tarea === null) : [],
  };
  const cuantasSinTarea =
    piezasSinTarea.columnas.length + piezasSinTarea.vigas.length + piezasSinTarea.losas.length;
  const ponerTareasSugeridas = () => {
    const con = <T extends { id: string; tarea: string | null }>(
      lista: T[],
      sin: T[],
      tarea: (p: T) => string | null
    ) => {
      const ids = new Set(sin.map((p) => p.id));
      return lista.map((p) => (ids.has(p.id) ? { ...p, tarea: tarea(p) } : p));
    };
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        estructura: {
          ...estructura,
          columnas: con(estructura.columnas, piezasSinTarea.columnas, () => sugeridas.columnas),
          vigas: con(estructura.vigas, piezasSinTarea.vigas, (v) => (v.tabique ? sugeridas.tabiques : sugeridas.vigas)),
          losas: con(estructura.losas, piezasSinTarea.losas, () => sugeridas.losas),
        },
      },
    });
  };

  const agregarAEstructura = (cambios: Partial<Estructura>) =>
    cambiar({ escala, dibujo: { ...dibujo, estructura: { ...estructura, ...cambios } } });

  // Los nombres que saldrían solos. Las columnas llevan dos series, una por
  // material —C01 y CM01—: en la planilla van aparte.
  const proximaColumna = nombreQueSigue(
    moldeDeColumna.material === "metalica" ? "CM" : "C",
    estructura.columnas.filter((c) => c.material === moldeDeColumna.material)
  );
  const proximoTabique = nombreQueSigue(
    "M",
    estructura.vigas.filter((v) => v.tabique)
  );
  const proximaViga = nombreQueSigue(
    moldeDeViga.material === "metalica" ? "VM" : "V",
    estructura.vigas.filter((v) => v.material === moldeDeViga.material)
  );
  const proximaLosa = nombreQueSigue("L", estructura.losas);

  // ---- La electricidad ------------------------------------------------------

  /** El trazo con las bocas cambiadas. */
  const conBocas = (bocas: Boca[]): Trazo => ({
    escala,
    dibujo: { ...dibujo, electricidad: { ...dibujo.electricidad, bocas } },
  });

  /**
   * Las bocas, con los muros como quedaron: una caja no se corre porque su
   * muro se estire (`bocasEnSuLugar`). `de` es el dibujo de antes del cambio;
   * `quieto`, el muro que se movió entero, cuyas bocas van con él.
   */
  const electricidadConMuros = (de: Dibujo, muros: Muro[], quieto?: string) => ({
    ...de.electricidad,
    bocas: bocasEnSuLugar(de.electricidad.bocas, de.muros, muros, mpp, u, quieto),
  });

  /**
   * Dónde queda una caja sobre su muro, `t`, pegada al eje de otra caja del
   * mismo muro si pasa cerca: una toma bajo una llave queda a plomo con ella.
   * Cuentan las de las dos caras —la de espalda, en el ambiente de al lado,
   * también se alinea—. `excepto` es la que se está moviendo.
   */
  const alineadaConOtras = (muro: Pick<Muro, "id" | "a" | "b">, t: number, excepto?: string) => {
    const largo = distancia(muro.a, muro.b);
    if (!(largo > 0)) return t;
    let mejor = t;
    let cerca = IMAN_DE_CAJA * u;
    for (const b of dibujo.electricidad.bocas) {
      if (b.en !== "muro" || b.muroId !== muro.id || b.id === excepto) continue;
      const lejos = Math.abs(b.t - t) * largo;
      if (lejos < cerca) {
        cerca = lejos;
        mejor = b.t;
      }
    }
    return mejor;
  };

  /** Pone una caja sobre la cara del muro que está debajo del puntero, con
   *  el molde de la herramienta. Dice si la puso: lejos de un muro, no. */
  const colocarBoca = (p: Punto): boolean => {
    const molde = moldeEnMuro;
    if (!molde || !vaEn(molde.simbolo, "muro")) return false;
    const muro = muroCercano(p, murosPorSuCuerpo, ALCANCE_ABERTURA * u);
    if (!muro) return false;
    const boca: BocaEnMuro = {
      id: crypto.randomUUID(),
      en: "muro",
      muroId: muro.id,
      t: alineadaConOtras(muro, posicionEnMuro(p, muro, cajaDe(molde).ancho, mpp)),
      lado: ladoDe(p, muro),
      altura: molde.altura,
      caja: molde.caja,
      horizontal: molde.horizontal,
      color: molde.color,
      simbolo: molde.simbolo,
      modulos: molde.modulos,
      tarea: molde.tarea,
      gabinete: molde.gabinete,
    };
    cambiar(conBocas([...dibujo.electricidad.bocas, boca]));
    setRecienPuesta(boca.id);
    return true;
  };

  const colocarCentro = (p: Punto, molde: MoldeDeBoca = moldeDeCentro) => {
    const id = crypto.randomUUID();
    cambiar(conBocas([...dibujo.electricidad.bocas, { id, en: "techo", p, simbolo: molde.simbolo, tarea: molde.tarea }]));
    setRecienPuesta(id);
  };

  const cambiarBoca = (
    id: string,
    cambios: Partial<
      Pick<BocaEnMuro, "tarea" | "caja" | "altura" | "lado" | "simbolo" | "modulos" | "t" | "horizontal" | "color" | "gabinete">
    > & { p?: Punto }
  ) =>
    cambiar(
      conBocas(
        dibujo.electricidad.bocas.map((b): Boca => {
          if (b.id !== id) return b;
          if (b.en === "techo") {
            const { tarea = b.tarea, simbolo = b.simbolo, p = b.p } = cambios;
            return { ...b, tarea, simbolo, p };
          }
          // En una caja más chica no entran todos: quedan los primeros.
          const caja = cambios.caja ?? b.caja;
          return { ...b, ...cambios, modulos: losQueEntran(cambios.modulos ?? b.modulos, caja) };
        })
      )
    );

  const colocarColumna = (p: Punto) => {
    const { ancho, profundidad, ancla, giro, material, perfil, tarea } = moldeDeColumna;
    if (!(ancho > 0) || !(profundidad > 0)) return;
    agregarAEstructura({
      columnas: [
        ...estructura.columnas,
        {
          id: crypto.randomUUID(),
          nombre: moldeDeColumna.nombre.trim() || proximaColumna,
          p,
          ancla,
          giro,
          material,
          perfil: material === "metalica" ? perfil.trim() : "",
          tarea: material === "metalica" ? null : tarea,
          vistas: [],
          ancho,
          profundidad,
          // De la losa de abajo al fondo de la de arriba: lo de casi todas.
          desde: null,
          arriba: null,
          altura: null,
        },
      ],
    });
    // El nombre escrito era de ésta: la que sigue continúa su serie.
    setMoldeDeColumna({ ...moldeDeColumna, nombre: "" });
  };

  /** Con qué sale el próximo cajón: la altura de su fondo y sus capas. */
  const cerrarCajon = (puntos: Punto[]) => {
    if (puntos.length < 3) return;
    const id = crypto.randomUUID();
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        cajones: [
          ...dibujo.cajones,
          {
            id,
            puntos,
            fondo: moldeDeCajon.fondo ?? Math.max(alturaDePlanta - 0.2, 0.1),
            capas: moldeDeCajon.capas,
            pinturas: [],
          },
        ],
      },
    });
    setEnCurso([]);
    elegir({ tipo: "cajon", id });
  };

  const cambiarCajon = (id: string, cambios: Partial<Cajon>) =>
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        cajones: dibujo.cajones.map((c) => (c.id === id ? { ...c, ...cambios } : c)),
      },
    });

  /**
   * Cierra una superficie de venta. La primera de la obra avisa, si hay m²
   * cargados a mano en Datos de obra, que desde ahora mandan las plantas
   * (pedido del usuario: "que avise que anula los datos que se cargan
   * manuales"). Lo de a mano no se borra: vuelve si se quitan todas.
   */
  /** Pone una cochera con su número: la siguiente de la planta. */
  const ponerCochera = (centro: Punto) => {
    if (mpp === null) return;
    void cerrarSuperficie(
      ubicarCochera(centro, mpp, !!moldeDeSuperficie.acostada, verticesMenos(), lineasDeApoyo(), IMAN * u),
      { nombre: NOMBRE_DE_COCHERA, unidad: siguienteCochera(unidadesDeLaPlanta) }
    );
  };

  /** Toma la unidad de una superficie para repetirla: desde ahí sigue al puntero. */
  const tomarUnidad = (tocada: Superficie) => {
    const copia: CopiaDeUnidad = {
      superficies: superficiesDeSuUnidad(tocada, dibujo.superficies),
      giro: 0,
      espejada: false,
    };
    setMoldeDeSuperficie((m) => ({ ...m, copia }));
  };

  /** Repite la unidad tomada donde se hizo clic, con el nombre que sigue. Se
   *  siguen poniendo, como las cocheras: Unidad 2, Unidad 3… */
  const ponerCopia = (centro: Punto) => {
    const { copia } = moldeDeSuperficie;
    if (!copia) return;
    const unidad = siguienteUnidad(copia.superficies[0]?.unidad ?? "", unidadesDeLaPlanta);
    const puestas = ubicarCopia(copia, centro, verticesMenos(), lineasDeApoyo(), IMAN * u).map((s) => ({
      ...s,
      id: crypto.randomUUID(),
      unidad,
    }));
    if (puestas.length === 0) return;
    cambiar({ escala, dibujo: { ...dibujo, superficies: [...dibujo.superficies, ...puestas] } });
  };

  /** Cierra una superficie: la dibujada con el molde, o una cochera con su
   *  nombre y su unidad (y se sigue poniendo cocheras: no se elige). */
  const cerrarSuperficie = async (puntos: Punto[], cochera?: { nombre: string; unidad: string }) => {
    if (puntos.length < 3) return;
    const clase: ClaseDeSuperficie = cochera ? "venta" : (claseDeHerramienta(herramienta) ?? "venta");
    // El lote reemplaza otra cosa (la superficie del terreno, en Lote) y no avisa.
    const primera =
      clase !== "lote" && !venta.hayEnOtras && dibujo.superficies.length === 0 && !yaAvisoManual.current;
    const { manual } = venta;
    if (primera && (manual.venta || manual.obra)) {
      const cargadas = [
        manual.obra ? `${formatM2(manual.obra)} de obra` : null,
        manual.venta ? `${formatM2(manual.venta)} de venta` : null,
      ]
        .filter(Boolean)
        .join(" y ");
      const si = await preguntar(
        `Las superficies marcadas en las plantas reemplazan las cargadas a mano en Datos de obra (${cargadas}). Lo de a mano queda guardado y vuelve si se borran todas las marcadas.`,
        "Marcar igual"
      );
      if (!si) {
        setEnCurso([]);
        return;
      }
      yaAvisoManual.current = true;
    }
    const id = crypto.randomUUID();
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        superficies: [
          ...dibujo.superficies,
          {
            id,
            clase,
            nombre: cochera?.nombre ?? moldeDeSuperficie.nombre.trim(),
            // Una unidad es de lo que se vende: la construcción y el lote no son de ninguna.
            unidad: clase === "venta" ? (cochera?.unidad ?? moldeDeSuperficie.unidad.trim()) : "",
            tipo: clase === "lote" ? "descubierta" : moldeDeSuperficie.tipo,
            puntos,
            porcentaje: null,
          },
        ],
      },
    });
    if (cochera) return;
    // El nombre era de ésta; el tipo y la unidad siguen: se marcan seguidas
    // las de una misma unidad —el depto y su balcón—.
    setMoldeDeSuperficie({ ...moldeDeSuperficie, nombre: "" });
    setEnCurso([]);
    elegir({ tipo: "superficie", id });
  };

  /** Cambia una superficie. El nombre, mientras se tipea, no va al historial. */
  const cambiarSuperficie = (id: string, cambios: Partial<Superficie>, alHistorial = true) => {
    const nuevo: Trazo = {
      escala,
      dibujo: {
        ...dibujo,
        superficies: dibujo.superficies.map((s) => (s.id === id ? { ...s, ...cambios } : s)),
      },
    };
    if (alHistorial) {
      cambiar(nuevo);
    } else {
      setTrazo(nuevo);
      setSucio(true);
    }
  };

  /** La banquina se cierra como el cajón: con lo que sube el molde y sus capas. */
  const cerrarBanquina = (puntos: Punto[]) => {
    if (puntos.length < 3) return;
    const id = crypto.randomUUID();
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        banquinas: [
          ...dibujo.banquinas,
          { id, puntos, alto: moldeDeBanquina.alto, capas: moldeDeBanquina.capas, revestimiento: null },
        ],
      },
    });
    setEnCurso([]);
    elegir({ tipo: "banquina", id });
  };

  // ---- Escaleras ------------------------------------------------------------

  const escaleras = dibujo.escaleras;
  /** Las cuentas de cada escalera, con la altura de piso a piso de su piso. */
  const calcular = (e: Escalera) => calcularEscalera(e, mpp, pisoAPiso, Number(altura) || 0);
  const calculosDeEscaleras = new Map(escaleras.map((e) => [e.id, calcular(e)] as const));
  const conEscaleras = (lista: Escalera[]) => cambiar({ escala, dibujo: { ...dibujo, escaleras: lista } });
  /** Corrige una escalera; lo que se tipea no entra al historial letra por letra. */
  const cambiarEscalera = (id: string, cambios: Partial<Escalera>, alHistorial = true) => {
    const nuevo = { escala, dibujo: { ...dibujo, escaleras: escaleras.map((e) => (e.id === id ? { ...e, ...cambios } : e)) } };
    if (alHistorial) {
      cambiar(nuevo);
    } else {
      setTrazo(nuevo);
      setSucio(true);
    }
  };
  /** Hacia dónde sube, en grados, de un punto a otro del plano. */
  const giroHacia = (desde: Punto, hacia: Punto) =>
    Math.round((Math.atan2(hacia.y - desde.y, hacia.x - desde.x) * 180) / Math.PI * 100) / 100;
  /** La escalera nueva: arranca en `p` y sube hacia `hacia`. */
  const colocarEscalera = (p: Punto, hacia: Punto) => {
    const nueva = escaleraNueva(escaleras, p, giroHacia(p, hacia), moldeDeEscalera);
    conEscaleras([...escaleras, nueva]);
    // El nombre escrito era de ésta: la que sigue continúa su serie.
    setMoldeDeEscalera({ ...moldeDeEscalera, nombre: "" });
    setEnCurso([]);
    elegir({ tipo: "escalera", id: nueva.id });
  };

  // ---- Bases ----------------------------------------------------------------

  const bases = dibujo.bases;
  /** Hasta dónde sube cada tronco —el fondo de la viga de fundación— y qué
   *  columna tiene encima, para el rótulo. */
  // Con las vigas de la planta de arriba —las de fundación, que suelen ir en
  // la suya— llevadas a este plano por el punto guía.
  const cotaDeEstaPlanta = pisosDeLaPlanta[0]?.cota ?? null;
  const vigasEncima = useMemo(
    () => alPlanoDe(vigasDeArriba, { guia: dibujo.guia, giro: dibujo.giro, mpp, cota: cotaDeEstaPlanta }),
    [vigasDeArriba, dibujo.guia, dibujo.giro, mpp, cotaDeEstaPlanta]
  );
  const troncos = useMemo(
    () => troncosHasta(bases, estructura, mpp, alturaDePlanta, pisoAPiso, hormigon, vigasEncima),
    [bases, estructura, mpp, alturaDePlanta, pisoAPiso, hormigon, vigasEncima]
  );
  /** Las cuentas de una base. La que todavía no está —la del molde— busca
   *  la viga que tendría encima ahí donde se la pondría. */
  const calcularLaBase = (b: Base) => {
    if (mpp === null) return null;
    const tronco =
      troncos.get(b.id) ?? troncosHasta([b], estructura, mpp, alturaDePlanta, pisoAPiso, hormigon, vigasEncima).get(b.id);
    return calcularBase(b, mpp, tronco?.hasta ?? b.altura);
  };
  const calculosDeBases = new Map(bases.map((b) => [b.id, calcularLaBase(b)] as const));
  const conBases = (lista: Base[]) => cambiar({ escala, dibujo: { ...dibujo, bases: lista } });
  /** Corrige una base; lo que se tipea no entra al historial letra por letra. */
  const cambiarBase = (id: string, cambios: Partial<Base>, alHistorial = true) => {
    const nuevo = { escala, dibujo: { ...dibujo, bases: bases.map((b) => (b.id === id ? { ...b, ...cambios } : b)) } };
    if (alHistorial) {
      cambiar(nuevo);
    } else {
      setTrazo(nuevo);
      setSucio(true);
    }
  };
  /** La base nueva, con su eje en `p`. */
  const colocarBase = (p: Punto) => {
    const nueva = baseNueva(bases, p, moldeDeBase);
    conBases([...bases, nueva]);
    // El nombre escrito era de ésta: la que sigue continúa su serie.
    setMoldeDeBase({ ...moldeDeBase, nombre: "" });
    elegir({ tipo: "base", id: nueva.id });
  };

  // ---- Herrería -------------------------------------------------------------

  const herreria = dibujo.herreria;
  const conHerreria = (h: Herreria) => cambiar({ escala, dibujo: { ...dibujo, herreria: h } });
  /** Con la baranda se traza, como un muro; la puerta y el portón se montan. */
  const trazandoHerreria = herramienta === "herreria" && moldeDeHerreria.clase === "baranda";
  /** El tipo con que sale la próxima pieza de esa clase: el elegido o el primero. */
  const tipoDelMoldeDeHerreria = (clase: ClaseDeHerreria): TipoDeHerreria | null =>
    herreria.tipos.find((t) => t.clase === clase && t.id === moldeDeHerreria.tipos[clase]) ??
    herreria.tipos.find((t) => t.clase === clase) ??
    null;
  /** El tipo para poner una pieza; sin ninguno de esa clase, uno nuevo en la lista. */
  const asegurarTipo = (clase: ClaseDeHerreria): { tipo: TipoDeHerreria; tipos: TipoDeHerreria[] } => {
    const ya = tipoDelMoldeDeHerreria(clase);
    if (ya) return { tipo: ya, tipos: herreria.tipos };
    const nuevo = tipoNuevo(clase, herreria.tipos);
    setMoldeDeHerreria((m) => ({ ...m, tipos: { ...m.tipos, [clase]: nuevo.id } }));
    return { tipo: nuevo, tipos: [...herreria.tipos, nuevo] };
  };
  const cambiarTipoDeHerreria = (id: string, cambios: Partial<TipoDeHerreria>) =>
    conHerreria({ ...herreria, tipos: herreria.tipos.map((t) => (t.id === id ? { ...t, ...cambios } : t)) });
  /** Tocar una baranda, una puerta o un portón con Seleccionar: se elige. */
  const tocarHerreria = (e: React.PointerEvent, cual: NonNullable<Seleccion>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    lienzo.current?.focus({ preventScroll: true });
    elegir(cual);
    // Pedido del usuario (16/12/2026): "al seleccionar las barandas no las
    // puedo mover". Elegida, ya queda agarrada, como un muro o una boca.
    if (herramienta !== "seleccionar") return;
    agarrar(
      e,
      cual.tipo === "modulo"
        ? { tipo: "moduloDeHerreria", id: cual.id }
        : { tipo: "barandaEntera", id: cual.id, inicio: aPlano(e) }
    );
  };
  /** La puerta o el portón, sobre la baranda más cercana y del lado del clic. */
  const colocarModulo = (p: Punto) => {
    const clase = moldeDeHerreria.clase;
    if (clase === "baranda") return;
    const tramo = tramoCercano(p, herreria.tramos, ALCANCE_ABERTURA * u);
    if (!tramo) return;
    const { tipo, tipos } = asegurarTipo(clase);
    conHerreria({
      ...herreria,
      tipos,
      modulos: [
        ...herreria.modulos,
        {
          id: crypto.randomUUID(),
          tramoId: tramo.id,
          t: posicionEnTramo(p, tramo, tipo.ancho ?? 0, mpp),
          tipo: tipo.id,
          lado: ladoDelTramo(p, tramo),
          mano: "derecha",
        },
      ],
    });
  };

  const cambiarBanquina = (id: string, cambios: Partial<Banquina>) =>
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        banquinas: dibujo.banquinas.map((b) => (b.id === id ? { ...b, ...cambios } : b)),
      },
    });

  /**
   * El trazo con el contorno de una banquina cambiado **y sus lados
   * revestidos corridos** con `rehacer`: sumar o sacar un punto cambia el
   * lugar de los lados, y cada marca tiene que seguir pegada al suyo.
   */
  const conPuntosDeBanquina = (id: string, puntos: Punto[], rehacer: (lados: number[]) => number[]): Trazo => ({
    escala,
    dibujo: {
      ...dibujo,
      banquinas: dibujo.banquinas.map((b) =>
        b.id === id
          ? {
              ...b,
              puntos,
              revestimiento: b.revestimiento
                ? { ...b.revestimiento, lados: rehacer(b.revestimiento.lados) }
                : null,
            }
          : b
      ),
    },
  });

  const cerrarLosa = (puntos: Punto[]) => {
    if (puntos.length < 3) return;
    const id = crypto.randomUUID();
    agregarAEstructura({
      losas: [
        ...estructura.losas,
        {
          id,
          nombre: moldeDeLosa.nombre.trim() || proximaLosa,
          puntos,
          tarea: moldeDeLosa.tarea,
          espesor: moldeDeLosa.espesor,
          bajoNpt: null,
          nivelDesde: "sostiene",
          nivelDe: "arriba",
          nivel: null,
          vistas: [],
          fondoVisto: false,
        },
      ],
    });
    setMoldeDeLosa({ ...moldeDeLosa, nombre: "" });
    setEnCurso([]);
    elegir({ tipo: "losa", id });
  };

  /** El trazo con el contorno de un ambiente o de una losa cambiado. */
  const conPuntos = (
    de: "ambiente" | "losa" | "cajon" | "banquina" | "cielorraso" | "superficie",
    id: string,
    puntos: Punto[]
  ): Trazo =>
    de === "losa"
      ? conPieza("losas", id, { puntos })
      : de === "superficie"
        ? {
            escala,
            dibujo: {
              ...dibujo,
              superficies: dibujo.superficies.map((s) => (s.id === id ? { ...s, puntos } : s)),
            },
          }
      : de === "cielorraso"
        ? {
            escala,
            dibujo: {
              ...dibujo,
              ambientes: dibujo.ambientes.map((a) =>
                a.id === id ? { ...a, contornoCielorraso: puntos } : a
              ),
            },
          }
        : de === "cajon"
        ? {
            escala,
            dibujo: {
              ...dibujo,
              cajones: dibujo.cajones.map((c) => (c.id === id ? { ...c, puntos } : c)),
            },
          }
        : de === "banquina"
        ? {
            escala,
            dibujo: {
              ...dibujo,
              banquinas: dibujo.banquinas.map((b) => (b.id === id ? { ...b, puntos } : b)),
            },
          }
        : {
          escala,
          dibujo: {
            ...dibujo,
            ambientes: dibujo.ambientes.map((a) => (a.id === id ? { ...a, puntos } : a)),
          },
        };

  const borrarSeleccion = () => {
    if (!seleccion) return;
    if (seleccion.tipo === "varios") {
      cambiar({ escala, dibujo: borrarPiezas(dibujo, seleccion.piezas) });
      setSeleccion(null);
      if (herramienta === "pegar" || herramienta === "espejo") elegirHerramienta("seleccionar");
      return;
    }
    const { tipo, id } = seleccion;
    if (tipo === "escalera") {
      conEscaleras(escaleras.filter((e) => e.id !== id));
      setSeleccion(null);
      return;
    }
    if (tipo === "base") {
      conBases(bases.filter((b) => b.id !== id));
      setSeleccion(null);
      return;
    }
    if (tipo === "capa") {
      cambiar({ escala, dibujo: { ...dibujo, capas: dibujo.capas.filter((c) => c.id !== id) } });
      setSeleccion(null);
      return;
    }
    if (tipo === "cajon") {
      cambiar({ escala, dibujo: { ...dibujo, cajones: dibujo.cajones.filter((c) => c.id !== id) } });
      setSeleccion(null);
      return;
    }
    if (tipo === "banquina") {
      cambiar({ escala, dibujo: { ...dibujo, banquinas: dibujo.banquinas.filter((b) => b.id !== id) } });
      setSeleccion(null);
      return;
    }
    if (tipo === "herreria" || tipo === "modulo") {
      // Un tramo se lleva sus puertas y portones.
      conHerreria({
        ...herreria,
        tramos: herreria.tramos.filter((t) => t.id !== id),
        modulos: herreria.modulos.filter((m) => m.id !== id && m.tramoId !== id),
      });
      setSeleccion(null);
      return;
    }
    if (tipo === "superficie") {
      cambiar({ escala, dibujo: { ...dibujo, superficies: dibujo.superficies.filter((s) => s.id !== id) } });
      setSeleccion(null);
      return;
    }
    if (tipo === "boca") {
      cambiar(conBocas(dibujo.electricidad.bocas.filter((b) => b.id !== id)));
      setSeleccion(null);
      return;
    }
    if (tipo === "columna" || tipo === "viga" || tipo === "losa") {
      agregarAEstructura({
        columnas: estructura.columnas.filter((c) => c.id !== id),
        vigas: estructura.vigas.filter((v) => v.id !== id),
        losas: estructura.losas.filter((l) => l.id !== id),
      });
      setSeleccion(null);
      return;
    }
    cambiar({
      escala,
      dibujo:
        tipo === "muro"
          ? {
              ...dibujo,
              muros: dibujo.muros.filter((m) => m.id !== id),
              // Las aberturas del muro se van con él: sin muro no están en
              // ningún lado.
              aberturas: dibujo.aberturas.filter((a) => a.muroId !== id),
              // Lo mismo sus bocas de electricidad.
              electricidad: {
                ...dibujo.electricidad,
                bocas: dibujo.electricidad.bocas.filter((b) => b.en !== "muro" || b.muroId !== id),
              },
              // Y las capas de sus caras: la clave empieza por el muro.
              caras: sinLasCaras((clave) => clave.startsWith(`${id}|`)),
            }
          : tipo === "ambiente"
            ? {
                ...dibujo,
                ambientes: dibujo.ambientes.filter((a) => a.id !== id),
                // Las caras que daban a él pasan a no dar a ninguno: otra clave.
                caras: sinLasCaras((clave) => clave.endsWith(`|${id}`)),
              }
            : { ...dibujo, aberturas: dibujo.aberturas.filter((a) => a.id !== id) },
    });
    setSeleccion(null);
  };

  /** Suma una capa con lo del molde, sobre esos tramos. */
  const ponerCapa = (tramos: TramoDeCapa[]) => {
    if (tramos.length === 0) return;
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        capas: [...dibujo.capas, { id: crypto.randomUUID(), ...moldeDeCapa, tramos }],
      },
    });
  };

  /** Cierra la capa que se marcaba a mano. */
  const terminarCapaAMano = () => {
    ponerCapa(tramosDePolilinea(puntosDeCapa, dibujo.muros));
    setPuntosDeCapa([]);
  };

  const cambiarCapa = (id: string, cambios: Partial<CapaDibujada>) =>
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        capas: dibujo.capas.map((c) => (c.id === id ? { ...c, ...cambios } : c)),
      },
    });

  /** Las capas propias de las caras, menos las de las claves que se piden. */
  const sinLasCaras = (sobra: (clave: string) => boolean) =>
    Object.fromEntries(Object.entries(dibujo.caras).filter(([clave]) => !sobra(clave)));

  /**
   * Le pone sus capas a una cara, o se las saca (`null`) para que vuelva a
   * llevar las de su ambiente. Una lista vacía no es lo mismo: es "esta cara
   * no lleva nada", y así se guarda.
   */
  const ponerCapasDeCara = (clave: string, capas: Capa[] | null) => {
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        caras:
          capas === null
            ? sinLasCaras((otra) => otra === clave)
            : // Sólo lo que es de la capa: las que vienen de una cara medida
              // traen además cuánto miden, que no se guarda.
              { ...dibujo.caras, [clave]: capas.map(soloLaCapa) },
      },
    });
  };

  /**
   * Copiar es copiar las propiedades de un elemento a otros del mismo tipo:
   * el primer clic toma, y cada clic que sigue se las pone a lo que se toque.
   *
   * Sobre un muro: de qué está hecho y lo que lleva encima. Lo de un ambiente
   * o una abertura no le toca a un muro.
   */
  const tocarMuroParaCopiar = (muro: Muro) => {
    if (!copiado) {
      const largo = distancia(muro.a, muro.b);
      // Un centímetro, en fracción del muro: menos que eso es "toda la cara".
      const tolerancia = mpp !== null && largo > 0 ? 0.01 / mpp / largo : 0.01;
      setCopiado({
        de: "muro",
        tarea: muro.tarea,
        tipo: muro.tipo,
        espesor: muro.espesor,
        revestimiento: muro.revestimiento,
        zocalo: muro.zocalo,
        altura: muro.altura,
        capas: dibujo.capas.flatMap((capa) =>
          capa.tramos
            .filter((tr) => tr.muroId === muro.id && (tr.cara === 1 || tr.cara === -1))
            .map((tr) => {
              const cara = tr.cara as 1 | -1;
              const rango = rangoDeLado(muro.id, cara);
              return {
                capaId: capa.id,
                cara,
                desde: tr.desde,
                hasta: tr.hasta,
                entera:
                  rango !== null && tr.desde <= rango[0] + tolerancia && tr.hasta >= rango[1] - tolerancia,
              };
            })
        ),
        afuera: ladoDeAfuera(muro.id),
      });
      return;
    }
    if (copiado.de !== "muro") return;
    // Todo lo que hace a qué es el muro: su tipo —o su mampostería y
    // espesor—, sus zócalos, su altura y sus capas dibujadas. No su línea ni
    // su referencia, que son de dónde está.
    //
    // Las capas van a la misma cara —la exterior a la exterior—, salvo que
    // los dos tengan un solo lado que da afuera y no coincidan: entonces lo de
    // afuera va afuera, aunque se hayan trazado en sentidos contrarios. Una
    // capa que cubría toda su cara cubre toda la de éste; una parcial, la
    // misma fracción. Lo que este muro tenía dibujado se reemplaza.
    const destinoAfuera = ladoDeAfuera(muro.id);
    const invertir =
      copiado.afuera !== null && destinoAfuera !== null && copiado.afuera !== destinoAfuera;
    const nuevos = new Map<string, TramoDeCapa[]>();
    for (const c of copiado.capas) {
      const cara = (invertir ? -c.cara : c.cara) as 1 | -1;
      const rango = rangoDeLado(muro.id, cara);
      if (!rango) continue;
      const [desde, hasta] = c.entera ? rango : [c.desde, c.hasta];
      nuevos.set(c.capaId, [...(nuevos.get(c.capaId) ?? []), { muroId: muro.id, cara, desde, hasta }]);
    }
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        muros: dibujo.muros.map((m) =>
          m.id === muro.id
            ? {
                ...m,
                tarea: copiado.tarea,
                tipo: copiado.tipo,
                espesor: copiado.espesor,
                revestimiento: copiado.revestimiento,
                zocalo: copiado.zocalo,
                altura: copiado.altura,
              }
            : m
        ),
        capas: dibujo.capas
          .map((capa) => ({
            ...capa,
            tramos: [
              ...capa.tramos.filter(
                (tr) => !(tr.muroId === muro.id && (tr.cara === 1 || tr.cara === -1))
              ),
              ...(nuevos.get(capa.id) ?? []),
            ],
          }))
          .filter((capa) => capa.tramos.length > 0),
      },
    });
  };

  /**
   * Desde dónde hasta dónde llega una cara de un muro —lo que queda a la
   * vista—, en fracciones de su línea: lo que cubre una capa de punta a punta.
   */
  const rangoDeLado = (muroId: string, lado: 1 | -1): [number, number] | null => {
    const muro = dibujo.muros.find((m) => m.id === muroId);
    const largo = muro ? distancia(muro.a, muro.b) : 0;
    const caras = (terminaciones?.caras ?? []).filter(
      (c) => c.muroId === muroId && c.punta === null && c.lado === lado
    );
    if (!(largo > 0) || caras.length === 0) return null;
    return [
      Math.min(...caras.map((c) => c.desde)) / largo,
      Math.max(...caras.map((c) => c.hasta)) / largo,
    ];
  };

  /** El lado del muro que da afuera —a ningún ambiente—, si es uno solo. */
  const ladoDeAfuera = (muroId: string): 1 | -1 | null => {
    const afuera = ([1, -1] as const).filter((lado) => {
      const caras = (terminaciones?.caras ?? []).filter(
        (c) => c.muroId === muroId && c.punta === null && c.lado === lado
      );
      return caras.length > 0 && caras.every((c) => c.ambienteId === null);
    });
    return afuera.length === 1 ? afuera[0] : null;
  };

  /** Cambia algo de varios muros a la vez: su tipo, casi siempre. */
  const cambiarMuros = (ids: Set<string>, cambios: Partial<Muro>) => {
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        muros: dibujo.muros.map((m) => (ids.has(m.id) ? { ...m, ...cambios } : m)),
      },
    });
  };

  /** Copiar, sobre un ambiente: lo mismo, con todo lo del ambiente. */
  const tocarAmbienteParaCopiar = (ambiente: Ambiente) => {
    if (!copiado) {
      setCopiado({
        de: "ambiente",
        nombre: ambiente.nombre,
        capas: ambiente.capas,
        piso: ambiente.piso,
        cielorraso: ambiente.cielorraso,
        alturaCielorraso: ambiente.alturaCielorraso,
      });
      return;
    }
    if (copiado.de !== "ambiente") return;
    cambiarAmbiente(ambiente.id, {
      capas: copiado.capas,
      piso: copiado.piso,
      cielorraso: copiado.cielorraso,
      alturaCielorraso: copiado.alturaCielorraso,
    });
  };

  /**
   * Copiar, sobre una abertura: su tipo entero —nombre, medidas, antepecho,
   * cómo abre y su mano—. Se queda en su muro, en su lugar y hacia su lado.
   */
  const tocarAberturaParaCopiar = (ab: Abertura) => {
    if (!copiado) {
      setCopiado({
        de: "abertura",
        tipo: ab.tipo,
        nombre: ab.nombre,
        ancho: ab.ancho,
        alto: ab.alto,
        antepecho: ab.antepecho,
        apertura: ab.apertura,
        hojas: ab.hojas,
        mano: ab.mano,
        marco: ab.marco,
      });
      return;
    }
    if (copiado.de !== "abertura") return;
    const { tipo, nombre, ancho, alto, antepecho, apertura, hojas, mano, marco } = copiado;
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        aberturas: dibujo.aberturas.map((a) =>
          a.id === ab.id ? { ...a, tipo, nombre, ancho, alto, antepecho, apertura, hojas, mano, marco } : a
        ),
      },
    });
  };

  /**
   * Cambia la composición o el nombre de un tipo: al momento en los muros de
   * esta planta —su espesor es la suma de las capas—, y en la base un rato
   * después de dejar de tocarlo, que es cuando llega a las demás plantas.
   */
  const cambiarTipoDeMuro = (
    id: string,
    cambios: Partial<Pick<TipoMuro, "nombre">> & { composicion?: Composicion }
  ) => {
    const anterior = tipos.find((t) => t.id === id);
    if (!anterior) return;
    const nuevo: TipoMuro = { ...anterior, ...(cambios.composicion ?? {}), ...(cambios.nombre !== undefined ? { nombre: cambios.nombre } : {}) };
    setTipos((antes) => antes.map((t) => (t.id === id ? nuevo : t)));

    if (cambios.composicion) {
      const delTipo = medidasDelMuro(nuevo);
      setTrazo((antes) => ({
        ...antes,
        dibujo: {
          ...antes.dibujo,
          muros: antes.dibujo.muros.map((m) => (m.tipo === id ? { ...m, ...delTipo } : m)),
        },
      }));
      if (dibujo.muros.some((m) => m.tipo === id)) setSucio(true);
    }

    const pendiente = guardadosPendientes.current.get(id);
    if (pendiente) clearTimeout(pendiente);
    guardadosPendientes.current.set(
      id,
      setTimeout(async () => {
        guardadosPendientes.current.delete(id);
        if (!nuevo.nombre.trim()) return;
        const r = await guardarTipo({
          id,
          nombre: nuevo.nombre,
          composicion: { nucleo: nuevo.nucleo, exterior: nuevo.exterior, interior: nuevo.interior },
        });
        setErrorDeTipo(r.error ?? "");
      }, 700)
    );
  };

  /**
   * Un tipo nuevo: vacío, o armado desde un muro —su mampostería y su
   * espesor de núcleo—, que pasa a usarlo.
   */
  const crearTipo = async (desde: Muro | null) => {
    // Desde un muro con tipo, el nuevo arranca igual al suyo —con su núcleo y
    // sus capas—, para cambiar sólo lo distinto: es como se separa el tramo de
    // un muro partido. Desde uno sin tipo, con su ladrillo; su espesor es el
    // del muro sin lo que crece de cada lado.
    const base = desde?.tipo ? mapaDeTipos.get(desde.tipo) : undefined;
    const composicion: Composicion = base
      ? { nucleo: { ...base.nucleo }, exterior: [...base.exterior], interior: [...base.interior] }
      : {
          nucleo: {
            tarea: desde?.tarea ?? null,
            espesor: desde
              ? Math.max(desde.espesor - desde.revestimiento.exterior - desde.revestimiento.interior, 0.01)
              : 0.12,
          },
          exterior: [],
          interior: [],
        };
    const nombre = nombreLibre(
      base ? base.nombre : desde ? `Muro ${Math.round(composicion.nucleo.espesor * 100)}` : "Muro",
      tipos.map((t) => t.nombre)
    );
    const r = await guardarTipo({ id: null, nombre, composicion });
    if (r.error || !r.id) {
      setErrorDeTipo(r.error ?? "No se pudo crear el tipo.");
      return;
    }
    setErrorDeTipo("");
    const nuevo: TipoMuro = { id: r.id, nombre, ...composicion };
    setTipos((antes) => [...antes, nuevo]);
    if (desde) cambiarMuros(new Set([desde.id]), { tipo: r.id, ...medidasDelMuro(nuevo) });
    else setTipoMolde(r.id);
  };

  const borrarTipo = async (id: string) => {
    if (dibujo.muros.some((m) => m.tipo === id)) {
      setErrorDeTipo("Lo usan muros de esta planta.");
      return;
    }
    const r = await eliminarTipo(id);
    if (r.error) {
      setErrorDeTipo(r.error);
      return;
    }
    setErrorDeTipo("");
    setTipos((antes) => antes.filter((t) => t.id !== id));
    if (tipoMolde === id) setTipoMolde(null);
  };

  /** Le pone un tipo a un muro: su espesor y su mampostería salen del tipo. */
  const ponerTipo = (muro: Muro, id: string | null) => {
    const tipo = id ? mapaDeTipos.get(id) : undefined;
    cambiarMuros(
      new Set([muro.id]),
      tipo
        ? { tipo: tipo.id, ...medidasDelMuro(tipo) }
        : // Sin tipo, todo el espesor vuelve a ser núcleo.
          { tipo: null, revestimiento: SIN_REVESTIMIENTO }
    );
  };

  /** La altura propia de un muro, o `null` para que vuelva a la de la planta. */
  const ponerAlturaDeMuro = (id: string, altura: number | null) => {
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        muros: dibujo.muros.map((m) => (m.id === id ? { ...m, altura } : m)),
      },
    });
  };

  /** Cambia algo de la terminación de un ambiente: sus paredes, su piso, su
   *  cielorraso. */
  const cambiarAmbiente = (id: string, cambios: Partial<Ambiente>) => {
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        ambientes: dibujo.ambientes.map((a) => (a.id === id ? { ...a, ...cambios } : a)),
      },
    });
  };

  /** Hasta dónde llega el cielorraso de un ambiente: su contorno propio, o el
   *  del ambiente mientras no se le haya dibujado uno. */
  const contornoDelAmbiente = (id: string): Punto[] => {
    const ambiente = dibujo.ambientes.find((a) => a.id === id);
    return ambiente ? contornoDeCielorraso(ambiente) : [];
  };

  /** El anillo de la buña de un ambiente: el suyo, o el borde del cielorraso
   *  mientras no lo hayan tocado. */
  const anilloDelAmbiente = (id: string): VerticeDeBuna[] => {
    const ambiente = dibujo.ambientes.find((a) => a.id === id);
    return ambiente ? anilloDeBuna(ambiente) : [];
  };

  /**
   * El trazo con el anillo de una buña cambiado. Guardarlo es lo que la
   * despega del contorno del ambiente: desde acá en más es suyo.
   */
  const conBuna = (id: string, anillo: VerticeDeBuna[]): Trazo => ({
    escala,
    dibujo: {
      ...dibujo,
      ambientes: dibujo.ambientes.map((a) =>
        a.id === id && a.buna ? { ...a, buna: { ...a.buna, anillo } } : a
      ),
    },
  });

  const cerrarAmbiente = (puntos: Punto[]) => {
    if (puntos.length < 3) return;
    const id = crypto.randomUUID();
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        ambientes: [
          ...dibujo.ambientes,
          {
            id,
            nombre: `Ambiente ${dibujo.ambientes.length + 1}`,
            puntos,
            capas: [],
            alturaCielorraso: null,
            cielorraso: [],
            piso: [],
            contornoCielorraso: null,
            buna: null,
          },
        ],
      },
    });
    setEnCurso([]);
    // Queda seleccionado para ponerle el nombre ahí mismo, a la derecha.
    elegir({ tipo: "ambiente", id });
  };

  const cambiarMolde = (
    campo: "nombre" | "ancho" | "alto" | "antepecho",
    valor: string
  ) => {
    let molde = { ...moldes[tipoAbertura], [campo]: valor };
    if (campo === "nombre") {
      // Un nombre que ya está en la planta es ese tipo de carpintería: trae
      // sus medidas, para que la tercera P1 no haya que medirla de nuevo.
      const igual = tiposDeAberturas.find(
        (a) => a.tipo === tipoAbertura && a.nombre === valor.trim()
      );
      if (igual) {
        molde = {
          ...molde,
          marco: igual.marco,
          ancho: String(igual.ancho),
          alto: String(igual.alto),
          // El antepecho no es del tipo, pero el de la anterior es la mejor
          // primera respuesta: se corrige si esta va a otra altura.
          antepecho: igual.antepecho === null ? molde.antepecho : String(igual.antepecho),
          apertura: igual.apertura ?? molde.apertura,
          hojas: igual.hojas ?? molde.hojas,
          tareas: igual.tareas,
        };
      }
    }
    setMoldes({ ...moldes, [tipoAbertura]: molde });
  };

  /**
   * Dónde queda una abertura en el tramo libre de su muro —de la cara de un
   * muro que llega a la del siguiente, sin los otros vanos, del lado hacia
   * el que abre—: sus jambas y las dos distancias, para acotarla, y la
   * posición que la deja en el medio, a la que se pega. Pedido del usuario
   * (13/12/2026): ver las cotas al colocar una puerta y que detecte el centro
   * del muro.
   *
   * Todo a lo largo del cuerpo estirado del muro, como `tramoLibreDeCara`; `t`
   * es el de siempre, sobre el eje del cuerpo.
   */
  const tramoDeAbertura = (ab: { id?: string; muroId: string; t: number; ancho: number; lado: 1 | -1 }) => {
    if (mpp === null) return null;
    const cuerpo = cuerpos.get(ab.muroId);
    if (!cuerpo) return null;
    const largoDelEje = distancia(cuerpo.ejeA, cuerpo.ejeB);
    const largo = distancia(cuerpo.a, cuerpo.b);
    if (!(largoDelEje > 0) || !(largo > 0)) return null;
    const arranque = arranqueDe(cuerpo);
    const medio = ab.ancho / mpp / 2;
    const vanos = dibujo.aberturas
      .filter((o) => o.muroId === ab.muroId && o.id !== ab.id)
      .map((o): [number, number] => {
        const c = arranque + o.t * largoDelEje;
        return [c - o.ancho / mpp / 2, c + o.ancho / mpp / 2];
      });
    const s = arranque + ab.t * largoDelEje;
    const tramo = tramoLibreDeCara(dibujo.muros, cuerpos, ab.muroId, ab.lado, s, vanos, mpp);
    if (!tramo) return null;
    const d = { x: (cuerpo.b.x - cuerpo.a.x) / largo, y: (cuerpo.b.y - cuerpo.a.y) / largo };
    const normal = { x: -d.y * ab.lado, y: d.x * ab.lado };
    const enLaCara = (k: number): Punto => ({
      x: cuerpo.a.x + d.x * k + (normal.x * cuerpo.grosor) / 2,
      y: cuerpo.a.y + d.y * k + (normal.y * cuerpo.grosor) / 2,
    });
    const aT = (k: number) => Math.min(1, Math.max(0, (k - arranque) / largoDelEje));
    return {
      desde: enLaCara(tramo.desde),
      hasta: enLaCara(tramo.hasta),
      jambaA: enLaCara(s - medio),
      jambaB: enLaCara(s + medio),
      normal,
      metrosA: (s - medio - tramo.desde) * mpp,
      metrosB: (tramo.hasta - s - medio) * mpp,
      /** Si entra en el tramo: si no, no hay medio al que pegarla. */
      entra: tramo.hasta - tramo.desde >= 2 * medio,
      alMedio: aT((tramo.desde + tramo.hasta) / 2),
      cercaDelMedio: Math.abs(s - (tramo.desde + tramo.hasta) / 2) <= IMAN * u,
      /** La posición que la deja a `metros` de la cara de ese lado. */
      aDistancia: (borde: "a" | "b", metros: number) =>
        aT(borde === "a" ? tramo.desde + metros / mpp + medio : tramo.hasta - metros / mpp - medio),
    };
  };

  /** Una abertura que se coloca o se arrastra se pega al medio de su tramo
   *  libre cuando pasa cerca. */
  const pegadaAlMedio = (ab: { id?: string; muroId: string; t: number; ancho: number; lado: 1 | -1 }) => {
    const tramo = tramoDeAbertura(ab);
    return tramo && tramo.entra && tramo.cercaDelMedio ? tramo.alMedio : ab.t;
  };

  const colocarAbertura = (p: Punto) => {
    // Un nombre que ya es un tipo de la planta se pone con las medidas del
    // tipo: dos P1 distintas son un error de carga.
    const delTipo = tiposDeAberturas.find(
      (x) => x.tipo === tipoAbertura && x.nombre === moldes[tipoAbertura].nombre.trim()
    );
    const molde = delTipo
      ? {
          ...moldes[tipoAbertura],
          ancho: String(delTipo.ancho),
          alto: String(delTipo.alto),
          apertura: delTipo.apertura ?? moldes[tipoAbertura].apertura,
          hojas: delTipo.hojas ?? moldes[tipoAbertura].hojas,
          marco: delTipo.marco,
          tareas: delTipo.tareas,
        }
      : moldes[tipoAbertura];
    const ancho = Number(molde.ancho);
    const alto = Number(molde.alto);
    if (!(ancho > 0) || !(alto > 0)) return;

    const muro = muroCercano(p, murosPorSuCuerpo, ALCANCE_ABERTURA * u);
    if (!muro) return;

    // Un tipo nuevo —o uno que era sólo de esta planta— queda en la obra al
    // ponerlo: no hay que acordarse de guardarlo.
    const nombre = molde.nombre.trim();
    if (nombre && !tiposDeObra.some((t) => t.tipo === tipoAbertura && t.nombre === nombre)) {
      guardarEnLaObra({
        tipo: tipoAbertura,
        nombre,
        ancho,
        alto,
        antepecho:
          tipoAbertura === "ventana" && molde.antepecho !== "" && Number(molde.antepecho) >= 0
            ? Number(molde.antepecho)
            : null,
        apertura: tipoAbertura === "ventana" ? molde.apertura : null,
        hojas: tipoAbertura === "ventana" ? molde.hojas : null,
        marco: tipoAbertura === "puerta" ? molde.marco : null,
        tareas: molde.tareas,
      });
    }

    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        aberturas: [
          ...dibujo.aberturas,
          {
            id: crypto.randomUUID(),
            muroId: muro.id,
            t: pegadaAlMedio({ muroId: muro.id, t: posicionEnMuro(p, muro, ancho, mpp), ancho, lado: ladoDe(p, muro) }),
            tipo: tipoAbertura,
            nombre: molde.nombre.trim(),
            ancho,
            alto,
            mano: tipoAbertura === "puerta" ? molde.mano : null,
            antepecho:
              tipoAbertura === "ventana" && molde.antepecho !== "" && Number(molde.antepecho) >= 0
                ? Number(molde.antepecho)
                : null,
            apertura: tipoAbertura === "ventana" ? molde.apertura : null,
            hojas: tipoAbertura === "ventana" ? molde.hojas : null,
            marco: tipoAbertura === "puerta" ? molde.marco : null,
            tareas: molde.tareas,
            // Abre hacia el lado del muro donde se hizo clic.
            lado: ladoDe(p, muro),
          },
        ],
      },
    });
  };

  /** Cambia algo de una sola abertura: su mano, hacia dónde abre. */
  const cambiarAbertura = (id: string, cambios: Partial<Abertura>) => {
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        aberturas: dibujo.aberturas.map((a) => (a.id === id ? { ...a, ...cambios } : a)),
      },
    });
  };

  /**
   * Cambia algo que es del tipo —cómo abre, cuántas hojas, el marco— en todas
   * las suyas y en el tipo guardado.
   */
  const cambiarTipo = (de: { tipo: TipoAbertura; nombre: string }, cambios: Partial<TipoDeAbertura>) => {
    const delTipo = (a: { tipo: TipoAbertura; nombre: string }) =>
      a.tipo === de.tipo && a.nombre === de.nombre;
    // El tipo queda en la obra, aunque hasta ahora fuera sólo de esta planta.
    const actual = de.nombre.trim() ? tiposDeAberturas.find(delTipo) : undefined;
    if (actual) guardarEnLaObra({ ...actual, ...cambios });
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        aberturas: dibujo.aberturas.map((a) => (delTipo(a) ? { ...a, ...cambios } : a)),
        tiposDeAbertura: dibujo.tiposDeAbertura.map((t) => (delTipo(t) ? { ...t, ...cambios } : t)),
      },
    });
  };

  /** Cambia una medida de la abertura elegida y de todas las de su tipo. */
  const medirTipo = (de: Abertura, campo: "ancho" | "alto", valor: number) =>
    cambiarTipo(de, { [campo]: valor });

  /**
   * Los tipos de abertura de la planta: los guardados y los que ya están
   * colocados —éstos mandan: son los que se ven—, por nombre.
   */
  const tiposDeAberturas = (() => {
    const porNombre = new Map<string, TipoDeAbertura>();
    for (const t of dibujo.tiposDeAbertura) porNombre.set(`${t.tipo}|${t.nombre}`, t);
    for (const a of dibujo.aberturas) {
      if (!a.nombre.trim()) continue;
      const { tipo, nombre, ancho, alto, antepecho, apertura, hojas, marco, tareas } = a;
      porNombre.set(`${tipo}|${nombre}`, { tipo, nombre, ancho, alto, antepecho, apertura, hojas, marco, tareas });
    }
    // Los de la obra son la definición: valen en todas las plantas.
    for (const t of tiposDeObra) porNombre.set(`${t.tipo}|${t.nombre}`, t);
    return Array.from(porNombre.values()).sort((x, y) =>
      x.nombre.localeCompare(y.nombre, "es", { numeric: true })
    );
  })();

  /**
   * Guarda un tipo de abertura en la obra: al momento en la lista, y en la
   * base un rato después de dejar de tocarlo —ahí llega a las otras plantas—.
   */
  const guardarEnLaObra = (tipo: TipoDeAbertura) => {
    const clave = `${tipo.tipo}|${tipo.nombre}`;
    setTiposDeObra((antes) => [
      ...antes.filter((t) => `${t.tipo}|${t.nombre}` !== clave),
      tipo,
    ]);
    const pendientes = aberturasPendientes.current;
    clearTimeout(pendientes.get(clave));
    pendientes.set(
      clave,
      setTimeout(async () => {
        pendientes.delete(clave);
        const r = await guardarTipoDeAberturaEnLaObra(tipo);
        if (r.error) setError(r.error);
      }, 700)
    );
  };

  /** Pone en el molde un tipo de la lista, para colocarlo. */
  const usarTipoDeAbertura = (t: TipoDeAbertura) =>
    setMoldes({
      ...moldes,
      [t.tipo]: {
        ...moldes[t.tipo],
        nombre: t.nombre,
        ancho: String(t.ancho),
        alto: String(t.alto),
        antepecho: t.antepecho === null ? moldes[t.tipo].antepecho : String(t.antepecho),
        apertura: t.apertura ?? moldes[t.tipo].apertura,
        hojas: t.hojas ?? moldes[t.tipo].hojas,
        marco: t.marco,
        tareas: t.tareas,
      },
    });

  /** El tipo de la lista que está en el molde, si es uno guardado. */
  const aberturaDelMolde = tiposDeAberturas.find(
    (t) => t.tipo === tipoAbertura && t.nombre === moldes[tipoAbertura].nombre.trim()
  );

  /**
   * Un tipo nuevo en el molde, con el nombre que sigue —P03 después de P02—
   * y las medidas de siempre.
   */
  const nuevoTipoDeAbertura = () => {
    const letra = tipoAbertura === "puerta" ? "P" : "V";
    let mayor = 0;
    let cifras = 2;
    for (const t of tiposDeAberturas) {
      const m = t.tipo === tipoAbertura ? /^[A-Za-z]+0*(\d+)$/.exec(t.nombre.trim()) : null;
      if (!m || Number(m[1]) < mayor) continue;
      mayor = Number(m[1]);
      cifras = t.nombre.trim().length - t.nombre.trim().search(/\d/);
    }
    setMoldes({
      ...moldes,
      [tipoAbertura]: {
        ...aMolde(ABERTURA_INICIAL[tipoAbertura]),
        mano: moldes[tipoAbertura].mano,
        nombre: letra + String(mayor + 1).padStart(cifras, "0"),
      },
    });
  };

  /**
   * Una medida del molde. Si el molde es un tipo guardado, cambia el tipo: en
   * la obra y en todas las suyas.
   */
  const medirMolde = (campo: "ancho" | "alto", valor: string) => {
    setMoldes({ ...moldes, [tipoAbertura]: { ...moldes[tipoAbertura], [campo]: valor } });
    if (aberturaDelMolde && Number(valor) > 0) cambiarTipo(aberturaDelMolde, { [campo]: Number(valor) });
  };

  /** Algo del tipo —marco, cómo abre, hojas— en el molde y en el tipo. */
  const cambiarDelMolde = (cambios: Partial<Pick<TipoDeAbertura, "marco" | "apertura" | "hojas" | "tareas">>) => {
    setMoldes({ ...moldes, [tipoAbertura]: { ...moldes[tipoAbertura], ...cambios } });
    if (aberturaDelMolde) cambiarTipo(aberturaDelMolde, cambios);
  };

  const renombrarAbertura = (de: Abertura, nombre: string) => {
    // Si el nombre nuevo ya existe —colocado o guardado—, pasa a ser de ese
    // tipo y toma sus medidas.
    const igual =
      dibujo.aberturas.find((a) => a.id !== de.id && a.tipo === de.tipo && a.nombre === nombre.trim()) ??
      dibujo.tiposDeAbertura.find((t) => t.tipo === de.tipo && t.nombre === nombre.trim());
    setTrazo({
      escala,
      dibujo: {
        ...dibujo,
        aberturas: dibujo.aberturas.map((a) =>
          a.id === de.id
            ? {
                ...a,
                nombre,
                ...(igual
                  ? {
                      ancho: igual.ancho,
                      alto: igual.alto,
                      apertura: igual.apertura,
                      hojas: igual.hojas,
                      marco: igual.marco,
                      tareas: igual.tareas,
                    }
                  : {}),
              }
            : a
        ),
      },
    });
    setSucio(true);
  };

  /** Deja un muro horizontal o vertical, lo que tenga más cerca, girándolo
   *  sobre su primer punto. Los muros que llegan a la punta que se mueve van
   *  con ella. */
  const escuadrarMuro = (m: Muro) => {
    const horizontal = Math.abs(m.b.x - m.a.x) >= Math.abs(m.b.y - m.a.y);
    const destino = horizontal ? { x: m.b.x, y: m.a.y } : { x: m.a.x, y: m.b.y };
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        muros: dibujo.muros.map((otro) => ({
          ...otro,
          a: otro.id !== m.id && mismoPunto(otro.a, m.b) ? destino : otro.a,
          b: mismoPunto(otro.b, m.b) ? destino : otro.b,
        })),
      },
    });
  };

  const aplicarEscala = () => {
    const metros = Number(metrosDeRegla.replace(",", "."));
    if (!reglaMarcada || !(metros > 0)) return;
    cambiar({ dibujo, escala: { ...reglaMarcada, metros } });
    setReglaMarcada(null);
    setMetrosDeRegla("");
    // Con la escala puesta, lo que sigue es dibujar.
    elegirHerramienta("muro");
  };

  // ---- El puntero -----------------------------------------------------------

  const aPlano = (e: { clientX: number; clientY: number }): Punto => {
    const caja = svg.current?.getBoundingClientRect();
    if (!caja) return { x: 0, y: 0 };
    return {
      x: v.x + (e.clientX - caja.left) / v.k,
      y: v.y + (e.clientY - caja.top) / v.k,
    };
  };

  /**
   * Todo punto ya puesto, que es a lo que se pega uno nuevo: las puntas de los
   * muros, las esquinas de sus cuerpos y de sus aberturas, y los puntos de los
   * ambientes.
   *
   * `sinBordesDe` son los muros que se están moviendo: sus bordes van con
   * ellos, y si atrajeran a la punta que se arrastra el muro se perseguiría a
   * sí mismo.
   */
  const verticesMenos = (
    excluido?: Punto,
    sinBordesDe?: Set<string>,
    sinAuxiliar?: string
  ): Punto[] => {
    const todos = [
      // El punto guía: de ahí se arranca a dibujar, para que lo que sigue
      // quede en el mismo lugar que en las otras plantas.
      ...(dibujo.guia ? [dibujo.guia] : []),
      ...crucesDeAuxiliares(sinBordesDe, sinAuxiliar),
      // Las puntas, vértices y cruces de las líneas del DWG de fondo.
      ...(fondoDelIman && ve("plano") ? fondoDelIman.puntos : []),
      ...dibujo.muros.flatMap((m) => [
        m.a,
        m.b,
        ...(sinBordesDe?.has(m.id) ? [] : bordes.get(m.id)?.esquinas ?? []),
      ]),
      ...rincones
        .filter((r) => !sinBordesDe?.has(r.de[0]) && !sinBordesDe?.has(r.de[1]))
        .map((r) => r.punto),
      ...dibujo.ambientes.flatMap((a) => a.puntos),
      // Los cajones y las banquinas: uno se arma contra el otro, y contra el
      // muro (pedido del usuario, 13/12/2026).
      ...[...dibujo.cajones, ...dibujo.banquinas].flatMap((c) =>
        sinBordesDe?.has(c.id) ? [] : c.puntos
      ),
      // Las superficies de venta: una cochera se pega a la de al lado, y el
      // balcón a su departamento.
      ...dibujo.superficies.flatMap((s) => (sinBordesDe?.has(s.id) ? [] : s.puntos)),
      ...puntosDeEstructura(sinBordesDe),
      // Las esquinas de afuera de las capas dibujadas: la cara terminada.
      ...(terminaciones?.piezas ?? [])
        .filter((p) => !sinBordesDe?.has(p.cara.muroId))
        .flatMap((p) => [p.puntos[2], p.puntos[3]]),
    ];
    return excluido ? todos.filter((p) => !mismoPunto(p, excluido)) : todos;
  };

  /**
   * Los puntos de la estructura: las esquinas de las columnas y de las vigas,
   * las puntas de las vigas y los puntos de las losas. Atraen también al
   * dibujar la arquitectura: un muro va de columna a columna.
   */
  const puntosDeEstructura = (sinLasDe?: Set<string>): Punto[] => [
    ...estructura.columnas.flatMap((c) => (sinLasDe?.has(c.id) ? [] : huellas.get(c.id) ?? [])),
    ...estructura.vigas.flatMap((v) =>
      sinLasDe?.has(v.id) ? [] : [v.a, v.b, ...(huellas.get(v.id) ?? [])]
    ),
    ...estructura.losas.flatMap((l) => (sinLasDe?.has(l.id) ? [] : l.puntos)),
  ];

  /** Las líneas sobre las que se apoya un punto: lo dibujado y las líneas
   *  auxiliares. */
  const lineasDeApoyo = (sinLasDe?: Set<string>): { a: Punto; b: Punto }[] => [
    ...lineasDibujadas(sinLasDe),
    ...dibujo.auxiliares.map(rectaDeAuxiliar),
    ...(fondoDelIman && ve("plano") ? fondoDelIman.lineas : []),
  ];

  /**
   * Dónde se cruzan las líneas auxiliares entre sí y con lo dibujado: son
   * esquinas como cualquier otra, y el punto se pega ahí. `sinAuxiliar` es la
   * que se está arrastrando, que no se puede pegar a sus propios cruces.
   */
  const crucesDeAuxiliares = (sinLasDe?: Set<string>, sinAuxiliar?: string): Punto[] => {
    const auxiliares = dibujo.auxiliares.filter((l) => l.id !== sinAuxiliar);
    if (auxiliares.length === 0) return [];
    const cruces: Punto[] = [];
    for (const h of auxiliares) {
      if (!h.horizontal) continue;
      for (const v of auxiliares) if (!v.horizontal) cruces.push({ x: v.en, y: h.en });
    }
    for (const { a, b } of lineasDibujadas(sinLasDe)) {
      for (const l of auxiliares) {
        // La coordenada que la auxiliar deja fija, y la que corre por ella.
        const [fa, fb, la, lb] = l.horizontal ? [a.y, b.y, a.x, b.x] : [a.x, b.x, a.y, b.y];
        if (fa === fb || (fa - l.en) * (fb - l.en) > 0) continue;
        const libre = la + ((l.en - fa) / (fb - fa)) * (lb - la);
        cruces.push(l.horizontal ? { x: libre, y: l.en } : { x: l.en, y: libre });
      }
    }
    return cruces;
  };

  /**
   * Dónde queda una línea auxiliar que se arrastra: pasando por la esquina que
   * tenga cerca —el punto guía, la punta de un muro— o sobre la cara paralela
   * que tenga cerca. Si no, donde esté el puntero.
   */
  const ajustarAuxiliar = (crudo: Punto, horizontal: boolean, id: string): number => {
    const tolerancia = IMAN * u;
    let mejor: number | null = null;
    let menor = tolerancia;
    for (const p of verticesMenos(undefined, undefined, id)) {
      const d = distancia(crudo, p);
      if (d <= menor) {
        menor = d;
        mejor = horizontal ? p.y : p.x;
      }
    }
    if (mejor !== null) return mejor;
    menor = tolerancia;
    for (const { a, b } of lineasDibujadas()) {
      const paralela = horizontal ? Math.abs(a.y - b.y) < 0.01 : Math.abs(a.x - b.x) < 0.01;
      if (!paralela) continue;
      const d = distancia(crudo, proyectar(crudo, a, b));
      if (d <= menor) {
        menor = d;
        mejor = horizontal ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
      }
    }
    return mejor ?? (horizontal ? crudo.y : crudo.x);
  };

  /** Lo dibujado sobre lo que se apoya un punto: cada muro por su línea
   *  marcada y por sus dos caras, y los lados de las columnas y las vigas. */
  const lineasDibujadas = (sinLasDe?: Set<string>): { a: Punto; b: Punto }[] => [
    ...dibujo.muros.flatMap((m) =>
      sinLasDe?.has(m.id) ? [] : [m, ...(bordes.get(m.id)?.caras ?? [])]
    ),
    ...[...estructura.columnas, ...estructura.vigas].flatMap((pieza) =>
      sinLasDe?.has(pieza.id) ? [] : ladosDe(huellas.get(pieza.id) ?? [])
    ),
    // El borde de afuera de cada capa dibujada: la cara terminada.
    ...(terminaciones?.piezas ?? [])
      .filter((p) => !sinLasDe?.has(p.cara.muroId))
      .map((p) => ({ a: p.puntos[3], b: p.puntos[2] })),
  ];

  /**
   * Estirar: mientras el puntero sigue la línea del tramo que se agarró, su
   * punta va **por esa línea**, y se alarga o se acorta sin torcerse. Es lo
   * que se quiere casi siempre al tocar una punta; arrastrada a pulso, quedaba
   * unos centímetros al costado y el muro entero cambiaba de dirección.
   *
   * La línea es la que tenía al agarrarlo, no la de ahora: si fuera la de
   * ahora, una vez torcido seguiría torcido. Lejos de ella (`ESTIRAR`) la
   * punta queda libre, que es como se lo gira a propósito.
   *
   * Devuelve además dónde esa línea cruza a los muros y a sus caras, para que
   * la punta se frene justo ahí —el encuentro en T, sin puntería—, y la línea
   * misma como apoyo.
   */
  const estirar = (
    crudo: Punto,
    eje: { a: Punto; b: Punto } | null,
    sinLasDe?: Set<string>
  ): { punto: Punto; cruces: Punto[]; lineas: { a: Punto; b: Punto }[] } => {
    const enEje = eje ? proyectar(crudo, eje.a, eje.b) : null;
    if (!eje || !enEje || distancia(crudo, enEje) > ESTIRAR * u) {
      return { punto: crudo, cruces: [], lineas: [] };
    }
    return {
      punto: enEje,
      cruces: crucesDeCaras([eje], lineasDeApoyo(sinLasDe)),
      lineas: [eje],
    };
  };

  /**
   * A qué se pega un punto de una escalera que se mueve: las esquinas y las
   * líneas de los muros, de la estructura —con los bordes de las losas— y de
   * las otras escaleras, las auxiliares, y donde dos de esas líneas se cruzan
   * cerca —la cara de un muro con la de una viga—, que no es esquina de nada.
   */
  const imanDeEscalera = (id: string) => {
    const otras = escaleras.filter((e) => e.id !== id).map((e) => calculosDeEscaleras.get(e.id));
    const vertices = [...verticesMenos(), ...otras.flatMap((c) => c?.vertices ?? [])];
    const lineas = [
      ...lineasDeApoyo(),
      ...estructura.losas.flatMap((l) => ladosDe(l.puntos)),
      ...otras.flatMap((c) => (c?.contornos ?? []).flatMap((x) => ladosDe(x.puntos))),
    ];
    const tolerancia = IMAN * u;
    const pegar = (punto: Punto, guias: boolean): Ajuste => {
      const cerca = lineas.filter((l) => distancia(punto, proyectar(punto, l.a, l.b)) <= tolerancia);
      return ajustar(punto, {
        previo: null,
        ortogonal: false,
        tolerancia,
        vertices: [...vertices, ...crucesDeCaras(cerca, cerca)],
        muros: cerca,
        guias,
      });
    };
    return { pegar, aDosLineas: (puntos: Punto[]) => correrADosLineas(puntos, lineas, tolerancia) };
  };

  /**
   * Dónde queda el eje de una base que se pone o se mueve entera, con su eje
   * en `crudo`: se pega por sus bordes, que es como se arma una planta de
   * bases —una contra la medianera, otra contra la de al lado—.
   *
   * Contra dos líneas a la vez si las tiene cerca, cada una por la esquina que
   * la toque; si no, por el eje o la esquina que menos haya que corregir. La
   * atraen lo de siempre, las otras bases, los bordes de las losas y donde se
   * cruzan dos líneas que pasan cerca. `sinLaBase` es la que se mueve, que no
   * se pega a sí misma; `esquinas`, las suyas, medidas desde el eje.
   */
  const ubicarBase = (crudo: Punto, esquinas: Punto[], sinLaBase: string | null): Ajuste & { punto: Punto } => {
    const otras = bases.filter((b) => b.id !== sinLaBase).map((b) => calculosDeBases.get(b.id));
    const vertices = [...verticesMenos(), ...otras.flatMap((c) => c?.contorno ?? [])];
    const lineas = [
      ...lineasDeApoyo(),
      ...estructura.losas.flatMap((l) => ladosDe(l.puntos)),
      ...otras.flatMap((c) => (c ? ladosDe(c.contorno) : [])),
    ];
    const tolerancia = IMAN * u;
    const pegar = (punto: Punto, guias: boolean): Ajuste => {
      const cerca = lineas.filter((l) => distancia(punto, proyectar(punto, l.a, l.b)) <= tolerancia);
      return ajustar(punto, {
        previo: null,
        ortogonal: false,
        tolerancia,
        vertices: [...vertices, ...crucesDeCaras(cerca, cerca)],
        muros: cerca,
        guias,
      });
    };
    const corrida = correrADosLineas(
      esquinas.map((q) => ({ x: crudo.x + q.x, y: crudo.y + q.y })),
      lineas,
      tolerancia
    );
    if (corrida) return { punto: { x: crudo.x + corrida.x, y: crudo.y + corrida.y }, iman: true, guias: [] };
    let mejor: { desde: Punto; corre: number } | null = null;
    for (const desde of [{ x: 0, y: 0 }, ...esquinas]) {
      const objetivo = { x: crudo.x + desde.x, y: crudo.y + desde.y };
      const prueba = pegar(objetivo, false);
      if (!prueba.iman) continue;
      const corre = distancia(objetivo, prueba.punto);
      if (!mejor || corre < mejor.corre) mejor = { desde, corre };
    }
    // Alinearse de lejos con una guía, sólo el eje: con todas las esquinas
    // siempre habría alguna que tira.
    const desde = mejor?.desde ?? { x: 0, y: 0 };
    const ajuste = pegar({ x: crudo.x + desde.x, y: crudo.y + desde.y }, mejor ? false : conGuias);
    return { ...ajuste, punto: { x: ajuste.punto.x - desde.x, y: ajuste.punto.y - desde.y } };
  };
  /** Las esquinas de una base medidas desde su eje, en el plano. */
  const esquinasDesdeElEje = (b: Pick<Base, "p">, c: CalculoDeBase | null) =>
    (c?.contorno ?? []).map((q) => ({ x: q.x - b.p.x, y: q.y - b.p.y }));
  /** La base que saldría con el molde, con su eje en `p`. */
  const baseDelMolde = (p: Punto): Base => ({
    ...moldeDeBase,
    id: "",
    nombre: moldeDeBase.nombre.trim() || proximaBase(bases),
    p,
  });

  const ajustarAlDibujar = (crudo: Punto) =>
    ajustar(crudo, {
      previo: enCurso[enCurso.length - 1] ?? null,
      // Para enderezar, la línea tiene que salir como está en el plano: la
      // escuadra y las alineaciones la dejarían derecha de antemano.
      ortogonal: herramienta === "enderezar" ? false : ortogonal,
      tolerancia: IMAN * u,
      // El primer punto de un ambiente a medio dibujar también atrae: es
      // adonde hay que volver para cerrarlo.
      vertices: [...verticesMenos(), ...enCurso],
      muros: lineasDeApoyo(),
      guias: herramienta === "enderezar" ? false : conGuias,
    });

  const ponerPunto = (p: Punto) => {
    const ultimo = enCurso[enCurso.length - 1];

    if (herramienta === "escala") {
      if (!ultimo) {
        setReglaMarcada(null);
        setEnCurso([p]);
      } else if (!mismoPunto(ultimo, p)) {
        setReglaMarcada({ a: ultimo, b: p });
        setEnCurso([]);
        // Ahí está el campo donde se escriben los metros.
        setSolapa("propiedades");
      }
      return;
    }

    // Uno solo por planta: marcarlo de nuevo lo corre.
    if (herramienta === "guia") {
      cambiar({ escala, dibujo: { ...dibujo, guia: p } });
      setSolapa("propiedades");
      return;
    }

    // Dos puntos sobre lo que tendría que ser derecho —una medianera—: el
    // plano gira lo justo para dejarlo horizontal o vertical.
    if (herramienta === "enderezar") {
      if (!ultimo) setEnCurso([p]);
      else if (!mismoPunto(ultimo, p)) {
        setEnCurso([]);
        void enderezarPorLinea(ultimo, p);
      }
      return;
    }

    if (herramienta === "medir") {
      if (!ultimo) {
        // Un clic con una medida ya tomada empieza otra.
        setMedicion(null);
        setEnCurso([p]);
      } else if (!mismoPunto(ultimo, p)) {
        setMedicion({ a: ultimo, b: p });
        setEnCurso([]);
      }
      return;
    }

    if (herramienta === "muro") {
      // Un muro termina donde empieza el siguiente: así se recorre una pared
      // quebrada sin volver a hacer clic en cada esquina.
      if (ultimo && !mismoPunto(ultimo, p)) {
        cambiar({
          escala,
          dibujo: {
            ...dibujo,
            muros: [
              ...dibujo.muros,
              {
                id: crypto.randomUUID(),
                a: ultimo,
                b: p,
                referencia,
                altura: null,
                ...(tipoDelMolde
                  ? medidasDelMuro(tipoDelMolde)
                  : { espesor, tarea: tipoDeMuro, revestimiento: SIN_REVESTIMIENTO }),
                tipo: tipoDelMolde?.id ?? null,
                zocalo: { exterior: null, interior: null },
              },
            ],
          },
        });
      }
      setEnCurso([p]);
      return;
    }

    if (herramienta === "escalera") {
      // Dos clics: donde arranca —el medio del primer escalón— y hacia dónde
      // sube. Con la escuadra, el segundo va derecho.
      if (!ultimo) setEnCurso([p]);
      else if (!mismoPunto(ultimo, p)) colocarEscalera(ultimo, p);
      return;
    }

    if (herramienta === "herreria") {
      // Como un muro: el tramo que sigue arranca donde terminó éste.
      if (ultimo && !mismoPunto(ultimo, p)) {
        const { tipo, tipos } = asegurarTipo("baranda");
        conHerreria({
          ...herreria,
          tipos,
          tramos: [...herreria.tramos, { id: crypto.randomUUID(), a: ultimo, b: p, tipo: tipo.id }],
        });
      }
      setEnCurso([p]);
      return;
    }

    if (herramienta === "tabique") {
      // Como una viga: el que sigue arranca donde terminó este.
      if (ultimo && !mismoPunto(ultimo, p)) {
        agregarAEstructura({
          vigas: [
            ...estructura.vigas,
            {
              id: crypto.randomUUID(),
              nombre: moldeDeTabique.nombre.trim() || proximoTabique,
              a: ultimo,
              b: p,
              referencia: moldeDeTabique.referencia,
              material: "hormigon",
              perfil: "",
              tarea: moldeDeTabique.tarea,
              ancho: moldeDeTabique.ancho,
              alto: VIGA_INICIAL.alto,
              nivel: null,
              nivelDe: "arriba",
              tabique: true,
              desde: null,
              altura: null,
              vistas: [],
              fondoVisto: false,
            },
          ],
        });
        setMoldeDeTabique({ ...moldeDeTabique, nombre: "" });
      }
      setEnCurso([p]);
      return;
    }

    if (herramienta === "viga") {
      // Como los muros: la que sigue arranca donde terminó esta.
      if (ultimo && !mismoPunto(ultimo, p)) {
        agregarAEstructura({
          vigas: [
            ...estructura.vigas,
            {
              id: crypto.randomUUID(),
              nombre: moldeDeViga.nombre.trim() || proximaViga,
              a: ultimo,
              b: p,
              referencia: moldeDeViga.referencia,
              material: moldeDeViga.material,
              perfil: moldeDeViga.material === "metalica" ? moldeDeViga.perfil.trim() : "",
              tarea: moldeDeViga.material === "metalica" ? null : moldeDeViga.tarea,
              ancho: moldeDeViga.ancho,
              alto: moldeDeViga.alto,
              nivel: null,
              nivelDe: "arriba",
              tabique: false,
              desde: null,
              altura: null,
              vistas: [],
              fondoVisto: false,
            },
          ],
        });
        setMoldeDeViga({ ...moldeDeViga, nombre: "" });
      }
      setEnCurso([p]);
      return;
    }

    if (
      herramienta === "ambiente" ||
      herramienta === "losa" ||
      herramienta === "cajon" ||
      herramienta === "banquina" ||
      claseDeHerramienta(herramienta) !== null
    ) {
      if (enCurso.length >= 3 && mismoPunto(enCurso[0], p)) {
        if (herramienta === "losa") cerrarLosa(enCurso);
        else if (herramienta === "cajon") cerrarCajon(enCurso);
        else if (herramienta === "banquina") cerrarBanquina(enCurso);
        else if (claseDeHerramienta(herramienta) !== null) void cerrarSuperficie(enCurso);
        else cerrarAmbiente(enCurso);
      } else if (!ultimo || !mismoPunto(ultimo, p)) {
        setEnCurso([...enCurso, p]);
      }
    }
  };

  const alBajar = (e: React.PointerEvent<SVGSVGElement>) => {
    // El foco va al lienzo para sacarlo del campo donde se estaba escribiendo.
    // Sin `preventScroll` el navegador corre la página para mostrar el lienzo
    // entero, y el plano salta debajo del puntero justo al hacer clic.
    lienzo.current?.focus({ preventScroll: true });

    if (e.button === 1 || (e.button === 0 && herramienta === "mover")) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      paneo.current = { x0: e.clientX, y0: e.clientY, vista: v };
      return;
    }

    if (e.button !== 0) return;

    // Calcando, el clic agarra el calco entero: arrastrarlo corre el punto
    // guía de esta planta. Si se suelta sin mover, es un clic (`alSoltar`).
    if (herramienta === "guia" && calco) {
      e.currentTarget.setPointerCapture(e.pointerId);
      // Cerca de la mira del calco, se lo lleva de ahí: lo que se quiere es
      // poner su punto guía sobre el mismo lugar de este plano.
      const enLaMira = distancia(aPlano(e), guiaDelCalco) * v.k <= RADIO_DE_LA_MIRA;
      calcoAgarrado.current = {
        x0: e.clientX,
        y0: e.clientY,
        guia0: guiaDelCalco,
        antes: trazo,
        movido: false,
        porLaGuia: enLaMira,
      };
      return;
    }

    if (herramienta === "seleccionar") {
      // Llegó hasta acá: no se tocó ninguna figura. En el modo cielorraso lo
      // elegido se queda: soltarlo apagaría el modo de rebote.
      if (enCielorraso) return;
      // Desde un lugar vacío se tira un rectángulo que elige todo lo que
      // agarra (`alSoltar`); con Shift, lo suma a lo que ya estaba. Un clic
      // sin arrastrar suelta lo elegido.
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = aPlano(e);
      setSeleccion({
        tipo: "varios",
        id: "",
        piezas: e.shiftKey ? piezasDeLaSeleccion(seleccion) : [],
        rectangulo: { a: p, b: p, x0: e.clientX, y0: e.clientY, movido: false, sumar: e.shiftKey },
      });
      return;
    }

    if (herramienta === "pegar") {
      ponerCopiaDeVarios(aPlano(e));
      return;
    }

    if (herramienta === "espejo") {
      marcarEje(ajustarAlDibujar(aPlano(e)).punto);
      return;
    }

    if (herramienta === "abertura") {
      colocarAbertura(aPlano(e));
      return;
    }

    if (herramienta === "herreria" && moldeDeHerreria.clase !== "baranda") {
      colocarModulo(aPlano(e));
      return;
    }

    if (herramienta === "esquina" && modo === "estructura") {
      // Lo mismo con las vigas y los tabiques: una, después la otra.
      const p = aPlano(e);
      let tocada: Viga | null = null;
      let mejor = Infinity;
      for (const v of estructura.vigas) {
        const d = distancia(p, proyectar(p, v.a, v.b));
        const alcance = (mpp !== null ? v.ancho / mpp / 2 : 0) + ALCANCE_ABERTURA * u;
        if (d <= alcance && d < mejor) {
          mejor = d;
          tocada = v;
        }
      }
      if (!tocada) return;
      if (!primeroDeEsquina || primeroDeEsquina === tocada.id) {
        setPrimeroDeEsquina(tocada.id);
        setAvisoDeEsquina("");
        return;
      }
      const vigas = unirEnEsquina(estructura.vigas, primeroDeEsquina, tocada.id);
      setPrimeroDeEsquina(null);
      if (!vigas) {
        setAvisoDeEsquina("Son paralelas: no tienen esquina.");
        return;
      }
      setAvisoDeEsquina("");
      agregarAEstructura({ vigas });
      return;
    }

    if (herramienta === "esquina") {
      // Un muro, después el otro: se unen en escuadra.
      const tocado = muroCercano(aPlano(e), murosPorSuCuerpo, ALCANCE_ABERTURA * u);
      if (!tocado) return;
      if (!primeroDeEsquina || primeroDeEsquina === tocado.id) {
        setPrimeroDeEsquina(tocado.id);
        setAvisoDeEsquina("");
        return;
      }
      const muros = unirEnEsquina(dibujo.muros, primeroDeEsquina, tocado.id);
      setPrimeroDeEsquina(null);
      if (!muros) {
        setAvisoDeEsquina("Son paralelos: no tienen esquina.");
        return;
      }
      setAvisoDeEsquina("");
      cambiar({
        escala,
        dibujo: {
          ...dibujo,
          muros,
          aberturas: aberturasEnSuLugar(dibujo.aberturas, dibujo.muros, muros, mpp, u),
          electricidad: electricidadConMuros(dibujo, muros),
        },
      });
      return;
    }

    if (herramienta === "cortar") {
      const muro = corte ? dibujo.muros.find((m) => m.id === corte.muroId) : undefined;
      if (muro && corte && corte.t > 0 && corte.t < 1) {
        partirEn(muro, {
          x: muro.a.x + (muro.b.x - muro.a.x) * corte.t,
          y: muro.a.y + (muro.b.y - muro.a.y) * corte.t,
        });
        setCorte(null);
      }
      return;
    }

    if (herramienta === "columna") {
      colocarColumna(ajustarAlDibujar(aPlano(e)).punto);
      return;
    }

    if (herramienta === "base") {
      // Un clic en el eje de la columna; la base se pega por sus bordes.
      const crudo = aPlano(e);
      const molde = baseDelMolde(crudo);
      colocarBase(ubicarBase(crudo, esquinasDesdeElEje(molde, calcularLaBase(molde)), null).punto);
      return;
    }

    if (herramienta === "cochera") {
      ponerCochera(aPlano(e));
      return;
    }

    // Con una unidad tomada, el clic la pone; si no, toma la de la superficie
    // tocada (las de venta no se tocan solas fuera de Seleccionar).
    if (herramienta === "repetir") {
      const p = aPlano(e);
      if (moldeDeSuperficie.copia) {
        ponerCopia(p);
      } else {
        const tocada = [...dibujo.superficies].reverse().find((s) => adentro(p, s.puntos));
        if (tocada) {
          tomarUnidad(tocada);
          setCursor({ punto: p, iman: false });
        }
      }
      return;
    }

    if (herramienta === "boca" || herramienta === "tablero") {
      colocarBoca(aPlano(e));
      return;
    }

    // Lo débil va al muro si cae en uno y puede; si no, al cielorraso.
    if (herramienta === "debiles") {
      if (!colocarBoca(aPlano(e)) && vaEn(moldeDeDebil.simbolo, "techo")) {
        colocarCentro(ajustarAlDibujar(aPlano(e)).punto, moldeDeDebil);
      }
      return;
    }

    if (herramienta === "centro") {
      colocarCentro(ajustarAlDibujar(aPlano(e)).punto);
      return;
    }

    if (herramienta === "capa") {
      if (mpp === null) return;
      const p = aPlano(e);
      const caras = terminaciones?.caras ?? [];
      if (capaAMano) {
        const enCara = puntoEnCara(p, caras, ALCANCE_ABERTURA * u);
        if (enCara) setPuntosDeCapa([...puntosDeCapa, enCara]);
      } else {
        // Adentro de un ambiente, todo su perímetro; afuera de todos, las
        // caras de afuera.
        const ambiente = dibujo.ambientes.find((a) => adentro(p, a.puntos));
        ponerCapa(tramosDeAmbiente(caras, ambiente?.id ?? null, dibujo.muros));
      }
      return;
    }

    // Con Copiar sólo cuentan las caras y los ambientes, que se tocan solos.
    if (herramienta === "copiar") return;

    ponerPunto(ajustarAlDibujar(aPlano(e)).punto);
  };

  const alMover = (e: React.PointerEvent<SVGSVGElement>) => {
    // El rectángulo que elige: recién cuenta cuando el puntero se fue un poco.
    if (seleccion?.tipo === "varios" && seleccion.rectangulo) {
      const r = seleccion.rectangulo;
      if (!r.movido && Math.hypot(e.clientX - r.x0, e.clientY - r.y0) < UMBRAL_DE_ARRASTRE) return;
      setSeleccion({ ...seleccion, rectangulo: { ...r, b: aPlano(e), movido: true } });
      return;
    }

    const auxiliar = auxiliarAgarrada.current;
    if (auxiliar) {
      if (!auxiliar.movido) {
        if (Math.hypot(e.clientX - auxiliar.x0, e.clientY - auxiliar.y0) < UMBRAL_DE_ARRASTRE) return;
        auxiliar.movido = true;
        setPasado((p) => [...p.slice(-99), auxiliar.antes]);
      }
      // Afuera del plano se va: es como se la borra, devolviéndola al borde.
      const caja = e.currentTarget.getBoundingClientRect();
      const afuera =
        e.clientX < caja.left || e.clientX > caja.right || e.clientY < caja.top || e.clientY > caja.bottom;
      const linea: Auxiliar = {
        id: auxiliar.id,
        horizontal: auxiliar.horizontal,
        en: ajustarAuxiliar(aPlano(e), auxiliar.horizontal, auxiliar.id),
      };
      setTrazo((t) => {
        const ya = t.dibujo.auxiliares.some((l) => l.id === linea.id);
        const auxiliares = afuera
          ? t.dibujo.auxiliares.filter((l) => l.id !== linea.id)
          : ya
            ? t.dibujo.auxiliares.map((l) => (l.id === linea.id ? linea : l))
            : [...t.dibujo.auxiliares, linea];
        return { ...t, dibujo: { ...t.dibujo, auxiliares } };
      });
      setSucio(true);
      return;
    }

    const conCalco = calcoAgarrado.current;
    if (conCalco) {
      const dx = e.clientX - conCalco.x0;
      const dy = e.clientY - conCalco.y0;
      if (!conCalco.movido) {
        if (Math.hypot(dx, dy) < UMBRAL_DE_ARRASTRE) return;
        // Una sola entrada en el historial por arrastre.
        conCalco.movido = true;
        setPasado((p) => [...p.slice(-99), conCalco.antes]);
      }
      let guia: Punto;
      if (conCalco.porLaGuia) {
        // La mira va al puntero, y se pega a las esquinas y los bordes de
        // este plano como cualquier punto que se marca.
        const ajuste = ajustarAlDibujar(aPlano(e));
        setCursor(ajuste);
        setGuias(ajuste.guias);
        guia = ajuste.punto;
      } else {
        guia = { x: conCalco.guia0.x + dx / v.k, y: conCalco.guia0.y + dy / v.k };
      }
      setTrazo((t) => ({ ...t, dibujo: { ...t.dibujo, guia } }));
      setSucio(true);
      return;
    }

    if (paneo.current) {
      const { x0, y0, vista: inicial } = paneo.current;
      setVista({
        k: inicial.k,
        x: inicial.x - (e.clientX - x0) / inicial.k,
        y: inicial.y - (e.clientY - y0) / inicial.k,
      });
      return;
    }

    const agarrado = arrastre.current;
    if (agarrado) {
      // Recién acá, con el primer movimiento de verdad, el arrastre empieza y
      // entra al historial.
      const inicio = antesDeArrastrar.current;
      if (inicio) {
        const desde = dondeSeAgarro.current;
        if (
          desde &&
          Math.hypot(e.clientX - desde.x, e.clientY - desde.y) < UMBRAL_DE_ARRASTRE
        ) {
          return;
        }
        // Lo que se arrastró no es la primera mitad de un doble clic.
        ultimoToque.current = null;
        setPasado((p) => [...p.slice(-99), inicio]);
        antesDeArrastrar.current = null;
      }

      // Pedido del usuario (15/12/2026): "al seleccionar un área no la puedo
      // mover; se mueven sus bordes pero no la figura entera".
      if (agarrado.tipo === "superficieEntera") {
        const base = alAgarrar.current?.dibujo ?? dibujo;
        const antes = base.superficies.find((s) => s.id === agarrado.id);
        if (!antes) return;
        const p = aPlano(e);
        // Se pega como una cochera: esquina con esquina —la de la unidad de
        // al lado—, o sus lados contra las líneas guía y las caras derechas.
        const llevada = correr(antes.puntos, { x: p.x - agarrado.inicio.x, y: p.y - agarrado.inicio.y });
        const puntos = correr(
          llevada,
          corrimientoParaPegar(llevada, verticesMenos(undefined, new Set([antes.id])), lineasDeApoyo(), IMAN * u)
        );
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            superficies: dibujo.superficies.map((s) => (s.id === antes.id ? { ...s, puntos } : s)),
          },
        });
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "muroEntero") {
        const base = alAgarrar.current?.dibujo ?? dibujo;
        const muro = base.muros.find((m) => m.id === agarrado.id);
        if (!muro) return;
        const p = aPlano(e);
        let dx = p.x - agarrado.inicio.x;
        let dy = p.y - agarrado.inicio.y;

        // Los que se mueven: el muro, y con las puntas unidas también las
        // puntas de los que llegan a él.
        const propio = new Set([muro.id]);
        const pegadaAlMuro = (q: Punto) => mismoPunto(q, muro.a) || mismoPunto(q, muro.b);

        // Primero, apoyarlo: si una de sus caras —o la línea con que se lo
        // marcó— pasa cerca de una línea casi paralela —una auxiliar, la cara
        // de otro muro—, el muro se asienta entero sobre ella, girando lo poco
        // que le falte. Pedido del usuario (13/12/2026): correrlo de a un
        // vértice para llevarlo a una guía era difícil, y un muro apenas
        // torcido nunca terminaba de quedar sobre la línea.
        const cuerpo = cuerpoDeMuro(muro, base.muros, mpp, u);
        const largoDelEje = distancia(cuerpo.ejeA, cuerpo.ejeB);
        const propias: Eje[] = [{ a: muro.a, b: muro.b }];
        if (largoDelEje > 0) {
          const nx = (-(cuerpo.ejeB.y - cuerpo.ejeA.y) / largoDelEje) * (cuerpo.grosor / 2);
          const ny = ((cuerpo.ejeB.x - cuerpo.ejeA.x) / largoDelEje) * (cuerpo.grosor / 2);
          for (const s of [1, -1]) {
            propias.push({
              a: { x: cuerpo.ejeA.x + s * nx, y: cuerpo.ejeA.y + s * ny },
              b: { x: cuerpo.ejeB.x + s * nx, y: cuerpo.ejeB.y + s * ny },
            });
          }
        }
        // No se apoya en sí mismo ni, con las puntas unidas, en los que se
        // mueven con él: sus caras cambian con el arrastre.
        const quietos = new Set(propio);
        if (puntasJuntas) {
          for (const m of base.muros) if (pegadaAlMuro(m.a) || pegadaAlMuro(m.b)) quietos.add(m.id);
        }
        let apoyo: { giro: number; pivote: Punto; corre: Punto; distancia: number; guia: Guia } | null = null;
        for (const propia of agarrado.esquina ? [] : propias) {
          const pa = { x: propia.a.x + dx, y: propia.a.y + dy };
          const pb = { x: propia.b.x + dx, y: propia.b.y + dy };
          const mitad = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
          const suAngulo = Math.atan2(pb.y - pa.y, pb.x - pa.x);
          for (const l of lineasDeApoyo(quietos)) {
            const lx = l.b.x - l.a.x;
            const ly = l.b.y - l.a.y;
            const largo2 = lx * lx + ly * ly;
            if (!(largo2 > 0)) continue;
            // Las líneas no tienen sentido: el giro va entre -90° y 90°.
            let giro = Math.atan2(ly, lx) - suAngulo;
            while (giro > Math.PI / 2) giro -= Math.PI;
            while (giro <= -Math.PI / 2) giro += Math.PI;
            if (Math.abs(giro) > GIRO_PARA_APOYAR) continue;
            // Cerca del tramo, no de su prolongación: un muro lejano en la
            // misma línea no lo agarra.
            const d = distancia(mitad, proyectar(mitad, l.a, l.b));
            if (d > IMAN * u || (apoyo && d >= apoyo.distancia)) continue;
            const t = ((mitad.x - l.a.x) * lx + (mitad.y - l.a.y) * ly) / largo2;
            const pie = { x: l.a.x + t * lx, y: l.a.y + t * ly };
            const medioLargo = distancia(pa, pb) / 2;
            const ux = lx / Math.sqrt(largo2);
            const uy = ly / Math.sqrt(largo2);
            apoyo = {
              giro,
              pivote: mitad,
              corre: { x: pie.x - mitad.x, y: pie.y - mitad.y },
              distancia: d,
              guia: {
                desde: { x: pie.x - ux * medioLargo, y: pie.y - uy * medioLargo },
                hasta: { x: pie.x + ux * medioLargo, y: pie.y + uy * medioLargo },
              },
            };
          }
        }

        // Si no se apoya, se prueba pegar cada punta y el medio de su línea
        // a lo que haya cerca —una cara, una esquina, la línea de otro muro—
        // y gana el que menos tiene que corregirse: así se lo alinea por la
        // línea de la que se lo agarra.
        const medio = { x: (muro.a.x + muro.b.x) / 2, y: (muro.a.y + muro.b.y) / 2 };
        let mejor: { cx: number; cy: number; guias: Guia[] } | null = null;
        for (const q of apoyo ? [] : agarrado.esquina ? [agarrado.esquina] : [muro.a, muro.b, medio]) {
          const objetivo = { x: q.x + dx, y: q.y + dy };
          const ajuste = ajustar(objetivo, {
            previo: null,
            ortogonal: false,
            tolerancia: IMAN * u,
            vertices: verticesMenos(undefined, propio).filter(
              (v) => !mismoPunto(v, muro.a) && !mismoPunto(v, muro.b)
            ),
            muros: lineasDeApoyo(propio),
            guias: conGuias,
          });
          if (!ajuste.iman) continue;
          const cx = ajuste.punto.x - objetivo.x;
          const cy = ajuste.punto.y - objetivo.y;
          if (!mejor || Math.hypot(cx, cy) < Math.hypot(mejor.cx, mejor.cy)) {
            mejor = { cx, cy, guias: ajuste.guias };
          }
        }
        if (mejor) {
          dx += mejor.cx;
          dy += mejor.cy;
        }
        setGuias(apoyo ? [apoyo.guia] : mejor?.guias ?? []);

        // Corrido y, si se apoyó, girado sobre el medio de la línea que se
        // apoya y llevado hasta ella.
        const corrido = (q: Punto): Punto => {
          const p = { x: q.x + dx, y: q.y + dy };
          if (!apoyo) return p;
          const { giro, pivote, corre } = apoyo;
          const cos = Math.cos(giro);
          const sin = Math.sin(giro);
          const rx = p.x - pivote.x;
          const ry = p.y - pivote.y;
          return {
            x: pivote.x + rx * cos - ry * sin + corre.x,
            y: pivote.y + rx * sin + ry * cos + corre.y,
          };
        };
        const muros = base.muros.map((m) => {
          if (m.id === muro.id) return { ...m, a: corrido(m.a), b: corrido(m.b) };
          if (!puntasJuntas) return m;
          return {
            ...m,
            a: pegadaAlMuro(m.a) ? corrido(m.a) : m.a,
            b: pegadaAlMuro(m.b) ? corrido(m.b) : m.b,
          };
        });
        // Las aberturas del muro van con él; las de los vecinos que se
        // estiraron se quedan donde estaban en el plano.
        const enSuLugar = aberturasEnSuLugar(base.aberturas, base.muros, muros, mpp, u);
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            muros,
            aberturas: enSuLugar.map((ab, i) =>
              ab.muroId === muro.id ? base.aberturas[i] : ab
            ),
            electricidad: electricidadConMuros(base, muros, muro.id),
          },
        });
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "esquina") {
        const abertura = dibujo.aberturas.find((a) => a.id === agarrado.id);
        const muro = murosPorSuCuerpo.find((m) => m.id === abertura?.muroId);
        const cuerpo = abertura ? cuerpos.get(abertura.muroId) : undefined;
        if (!abertura || !muro || !cuerpo) return;
        const largo = distancia(muro.a, muro.b);
        if (!(largo > 0)) return;

        // Sus propias esquinas van con ella: si atrajeran, se perseguiría.
        const forma = formaDeAbertura(muro, abertura.t, abertura.ancho, mpp, u);
        const propias = ESQUINAS_DE_ABERTURA.map(([l, a]) =>
          forma.en(l * forma.medio, (a * cuerpo.grosor) / 2)
        );
        const ajuste = ajustar(aPlano(e), {
          previo: null,
          ortogonal: false,
          tolerancia: IMAN * u,
          vertices: verticesMenos().filter((p) => !propias.some((q) => mismoPunto(p, q))),
          muros: lineasDeApoyo(),
          guias: conGuias,
        });

        // Dónde cae la esquina a lo largo del muro, y de ahí dónde va el
        // centro: medio ancho más acá o más allá, según qué jamba se agarró.
        const dx = (muro.b.x - muro.a.x) / largo;
        const dy = (muro.b.y - muro.a.y) / largo;
        const dondeLaEsquina =
          (ajuste.punto.x - muro.a.x) * dx + (ajuste.punto.y - muro.a.y) * dy;
        const centro = dondeLaEsquina - agarrado.alLargo * forma.medio;
        // Sin asomar por las puntas del muro, como al deslizarla.
        const medio = forma.medio / largo;
        const t = medio >= 0.5 ? 0.5 : Math.min(1 - medio, Math.max(medio, centro / largo));

        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            aberturas: dibujo.aberturas.map((a) => (a.id === abertura.id ? { ...a, t } : a)),
          },
        });
        setGuias(ajuste.guias);
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "puntaDeCapa") {
        const capa = dibujo.capas.find((c) => c.id === agarrado.capaId);
        const muro = dibujo.muros.find((m) => m.id === agarrado.cara.muroId);
        const tramo = capa?.tramos[agarrado.tramo];
        const { cara } = agarrado;
        const largo = muro ? distancia(muro.a, muro.b) : 0;
        if (!capa || !muro || !tramo || !(largo > 0) || !(cara.largo > 0)) return;
        const dx = (cara.b.x - cara.a.x) / cara.largo;
        const dy = (cara.b.y - cara.a.y) / cara.largo;
        const p = aPlano(e);
        let s = cara.desde + (p.x - cara.a.x) * dx + (p.y - cara.a.y) * dy;
        // Se pega a donde llegan otros muros, a las jambas de las aberturas y
        // a las puntas de la cara.
        const enganches = [
          cara.desde,
          cara.hasta,
          ...cortesDeMuro(muro, dibujo.muros, mpp).map((t) => t * largo),
          ...(mpp === null
            ? []
            : dibujo.aberturas
                .filter((ab) => ab.muroId === muro.id)
                .flatMap((ab) => [ab.t * largo - ab.ancho / mpp / 2, ab.t * largo + ab.ancho / mpp / 2])),
        ];
        const cerca = enganches.reduce<number | null>(
          (mejor, x) =>
            Math.abs(x - s) < IMAN * u && (mejor === null || Math.abs(x - s) < Math.abs(mejor - s)) ? x : mejor,
          null
        );
        s = Math.min(cara.hasta, Math.max(cara.desde, cerca ?? s));
        // Sin pasar la otra punta: un tramo de al menos un centímetro.
        const minimo = mpp !== null ? 0.01 / mpp : 1;
        s =
          agarrado.fin === "desde"
            ? Math.min(s, tramo.hasta * largo - minimo)
            : Math.max(s, tramo.desde * largo + minimo);
        const nuevo = { ...tramo, [agarrado.fin]: s / largo };
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            capas: dibujo.capas.map((c) =>
              c.id === capa.id
                ? { ...c, tramos: c.tramos.map((t, i) => (i === agarrado.tramo ? nuevo : t)) }
                : c
            ),
          },
        });
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "abertura") {
        const abertura = dibujo.aberturas.find((a) => a.id === agarrado.id);
        const muro = murosPorSuCuerpo.find((m) => m.id === abertura?.muroId);
        if (!abertura || !muro) return;
        const t = pegadaAlMedio({ ...abertura, t: posicionEnMuro(aPlano(e), muro, abertura.ancho, mpp) });
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            aberturas: dibujo.aberturas.map((a) => (a.id === abertura.id ? { ...a, t } : a)),
          },
        });
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "boca") {
        const boca = dibujo.electricidad.bocas.find((b) => b.id === agarrado.id);
        if (!boca) return;
        let movida: Boca;
        if (boca.en === "techo") {
          // El centro se pega a lo que tenga cerca, como un punto que se marca.
          const ajuste = ajustarAlDibujar(aPlano(e));
          setGuias(ajuste.guias);
          movida = { ...boca, p: ajuste.punto };
        } else {
          // La caja va por su muro, y de la cara de donde esté el puntero.
          const muro = murosPorSuCuerpo.find((m) => m.id === boca.muroId);
          if (!muro) return;
          const p = aPlano(e);
          movida = {
            ...boca,
            t: alineadaConOtras(muro, posicionEnMuro(p, muro, cajaDe(boca).ancho, mpp), boca.id),
            lado: ladoDe(p, muro),
          };
        }
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            electricidad: {
              ...dibujo.electricidad,
              bocas: dibujo.electricidad.bocas.map((b) => (b.id === boca.id ? movida : b)),
            },
          },
        });
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "lado") {
        const { puntos, indice, inicio } = agarrado;
        const a = puntos[indice];
        const b = puntos[(indice + 1) % puntos.length];
        const largo = distancia(a, b);
        if (!(largo > 0)) return;

        // Cuánto se corrió el puntero, medido de costado al lado.
        const nx = -(b.y - a.y) / largo;
        const ny = (b.x - a.x) / largo;
        const p = aPlano(e);
        let cuanto = (p.x - inicio.x) * nx + (p.y - inicio.y) * ny;

        // El lado se frena a la altura de cualquier otra esquina: así una
        // pared del ambiente queda en línea con la cara de un muro. Son las
        // mismas que atraen al dibujar —la cara terminada con sus capas y la
        // de la punta de un muro, los cajones, las banquinas, los cruces de
        // las auxiliares—: antes eran sólo las del ladrillo y no se podía
        // llevar un cajón hasta el revoque de la punta (13/12/2026).
        let alineadoCon: Punto | null = null;
        if (conGuias) {
          let menor = IMAN * u * 0.6;
          const delLado = (q: Punto) => mismoPunto(q, a) || mismoPunto(q, b);
          // Una auxiliar paralela al lado también lo frena: un punto de ella
          // a la altura del lado.
          const enAuxiliares = dibujo.auxiliares.flatMap((l) => {
            const paralela = l.horizontal ? Math.abs(ny) > 0.999 : Math.abs(nx) > 0.999;
            return paralela ? [l.horizontal ? { x: a.x, y: l.en } : { x: l.en, y: a.y }] : [];
          });
          const otros = [
            ...verticesMenos(undefined, new Set([agarrado.id])).filter((q) => !delLado(q)),
            ...enAuxiliares,
            ...puntos.filter((_, k) => k !== indice && k !== (indice + 1) % puntos.length),
          ];
          for (const otro of otros) {
            const aSuAltura = (otro.x - a.x) * nx + (otro.y - a.y) * ny;
            if (Math.abs(aSuAltura - cuanto) <= menor) {
              menor = Math.abs(aSuAltura - cuanto);
              alineadoCon = otro;
            }
          }
          if (alineadoCon) cuanto = (alineadoCon.x - a.x) * nx + (alineadoCon.y - a.y) * ny;
        }

        const corrido = moverLado(puntos, indice, cuanto);
        if (agarrado.de === "buna") {
          setTrazo(conBuna(agarrado.id, anilloCorrido(agarrado.lleva ?? [], indice, corrido)));
          setGuias(alineadoCon ? [{ desde: alineadoCon, hasta: corrido.a }] : []);
          setSucio(true);
          return;
        }
        const lados = agarrado.lados;
        setTrazo(
          agarrado.de === "banquina" && lados
            ? conPuntosDeBanquina(agarrado.id, corrido.puntos, () => ladosCorridos(lados, indice, corrido.origen))
            : agarrado.de === "losa" && lados
              ? conPieza("losas", agarrado.id, {
                  puntos: corrido.puntos,
                  vistas: ladosCorridos(lados, indice, corrido.origen),
                })
              : conPuntos(agarrado.de, agarrado.id, corrido.puntos)
        );
        setGuias(alineadoCon ? [{ desde: alineadoCon, hasta: corrido.a }] : []);
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "barandaEntera") {
        const base = alAgarrar.current?.dibujo ?? dibujo;
        const antes = base.herreria.tramos.find((t) => t.id === agarrado.id);
        if (!antes) return;
        const p = aPlano(e);
        // Se pega como una superficie entera: una punta contra una esquina —la
        // de otra baranda, un muro—, o de costado contra las líneas guía.
        const llevada = correr([antes.a, antes.b], { x: p.x - agarrado.inicio.x, y: p.y - agarrado.inicio.y });
        const [a, b] = correr(
          llevada,
          corrimientoParaPegar(
            llevada,
            [...verticesMenos(), ...puntasDeOtrasBarandas(base.herreria, antes.id)],
            lineasDeApoyo(),
            IMAN * u
          )
        );
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            herreria: {
              ...dibujo.herreria,
              tramos: dibujo.herreria.tramos.map((t) => (t.id === antes.id ? { ...t, a, b } : t)),
            },
          },
        });
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "puntaDeBaranda") {
        const base = alAgarrar.current?.dibujo ?? dibujo;
        const antes = base.herreria.tramos.find((t) => t.id === agarrado.id);
        if (!antes) return;
        const fija = agarrado.punta === "a" ? antes.b : antes.a;
        const ajuste = ajustar(aPlano(e), {
          previo: null,
          ortogonal: false,
          tolerancia: IMAN * u,
          // Su otra punta atrae: es contra la que se la deja a escuadra.
          vertices: [...verticesMenos(), ...puntasDeOtrasBarandas(base.herreria, antes.id), fija],
          muros: lineasDeApoyo(),
          guias: conGuias,
        });
        const movida = { ...antes, [agarrado.punta]: ajuste.punto };
        // Las puertas y portones quedan a la misma distancia de la punta que
        // no se mueve: estirar la baranda no los corre.
        const largoAntes = distancia(antes.a, antes.b);
        const largoAhora = distancia(movida.a, movida.b);
        const escalar = (t: number) => {
          if (!(largoAntes > 0) || !(largoAhora > 0)) return t;
          const r = largoAntes / largoAhora;
          const nuevo = agarrado.punta === "b" ? t * r : 1 - (1 - t) * r;
          return Math.min(1, Math.max(0, nuevo));
        };
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            herreria: {
              ...dibujo.herreria,
              tramos: dibujo.herreria.tramos.map((t) => (t.id === antes.id ? movida : t)),
              modulos: dibujo.herreria.modulos.map((m) => {
                if (m.tramoId !== antes.id) return m;
                const original = base.herreria.modulos.find((o) => o.id === m.id);
                return original ? { ...m, t: escalar(original.t) } : m;
              }),
            },
          },
        });
        setGuias(ajuste.guias);
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "moduloDeHerreria") {
        const modulo = dibujo.herreria.modulos.find((m) => m.id === agarrado.id);
        const tramo = modulo && dibujo.herreria.tramos.find((t) => t.id === modulo.tramoId);
        if (!modulo || !tramo) return;
        const ancho = dibujo.herreria.tipos.find((t) => t.id === modulo.tipo)?.ancho ?? 0;
        const t = posicionEnTramo(aPlano(e), tramo, ancho, mpp);
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            herreria: {
              ...dibujo.herreria,
              modulos: dibujo.herreria.modulos.map((m) => (m.id === modulo.id ? { ...m, t } : m)),
            },
          },
        });
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "base") {
        const base = bases.find((x) => x.id === agarrado.id);
        if (!base) return;
        const puntero = aPlano(e);
        const crudo = { x: puntero.x - agarrado.corrida.x, y: puntero.y - agarrado.corrida.y };
        let destino: Punto;
        let guiasDelAjuste: Guia[];
        if (agarrado.alAncla) {
          // De una esquina: es ésa la que se pega, como cualquier punto.
          const ajuste = ajustar(crudo, {
            previo: null,
            ortogonal: false,
            tolerancia: IMAN * u,
            vertices: [
              ...verticesMenos(),
              ...bases.filter((b) => b.id !== base.id).flatMap((b) => calculosDeBases.get(b.id)?.contorno ?? []),
            ],
            muros: [
              ...lineasDeApoyo(),
              ...bases
                .filter((b) => b.id !== base.id)
                .flatMap((b) => {
                  const c = calculosDeBases.get(b.id);
                  return c ? ladosDe(c.contorno) : [];
                }),
            ],
            guias: conGuias,
          });
          destino = { x: ajuste.punto.x + agarrado.alAncla.x, y: ajuste.punto.y + agarrado.alAncla.y };
          guiasDelAjuste = ajuste.guias;
        } else {
          const ajuste = ubicarBase(crudo, esquinasDesdeElEje(base, calculosDeBases.get(base.id) ?? null), base.id);
          destino = ajuste.punto;
          guiasDelAjuste = ajuste.guias;
        }
        setTrazo({
          escala,
          dibujo: { ...dibujo, bases: dibujo.bases.map((x) => (x.id === base.id ? { ...x, p: destino } : x)) },
        });
        setGuias(guiasDelAjuste);
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "escalera") {
        const escalera = escaleras.find((x) => x.id === agarrado.id);
        if (!escalera) return;
        const puntero = aPlano(e);
        const crudo = { x: puntero.x - agarrado.corrida.x, y: puntero.y - agarrado.corrida.y };
        const { pegar, aDosLineas } = imanDeEscalera(escalera.id);
        let destino: Punto;
        let ajuste: Ajuste;
        if (agarrado.alAncla) {
          ajuste = pegar(crudo, conGuias);
          destino = { x: ajuste.punto.x + agarrado.alAncla.x, y: ajuste.punto.y + agarrado.alAncla.y };
        } else {
          // Del cuerpo: primero, contra dos líneas a la vez, cada una por la
          // esquina que la tenga cerca. Si no, de su arranque y sus esquinas,
          // la que menos tenga que corregirse para quedar contra algo
          // dibujado. Alinearse de lejos, sólo el arranque: con todas, siempre
          // habría una guía que tira.
          const esquinas = (calculosDeEscaleras.get(escalera.id)?.vertices ?? []).map((q) => ({
            x: q.x - escalera.p.x,
            y: q.y - escalera.p.y,
          }));
          let mejor: { desde: Punto; corre: number } | null = null;
          for (const desde of [{ x: 0, y: 0 }, ...esquinas]) {
            const objetivo = { x: crudo.x + desde.x, y: crudo.y + desde.y };
            const prueba = pegar(objetivo, false);
            if (!prueba.iman) continue;
            const corre = distancia(objetivo, prueba.punto);
            if (!mejor || corre < mejor.corre) mejor = { desde, corre };
          }
          const corrida = aDosLineas(esquinas.map((q) => ({ x: crudo.x + q.x, y: crudo.y + q.y })));
          const desde = mejor?.desde ?? { x: 0, y: 0 };
          ajuste = corrida
            ? { punto: crudo, iman: true, guias: [] }
            : pegar({ x: crudo.x + desde.x, y: crudo.y + desde.y }, conGuias);
          destino = corrida
            ? { x: crudo.x + corrida.x, y: crudo.y + corrida.y }
            : { x: ajuste.punto.x - desde.x, y: ajuste.punto.y - desde.y };
        }
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            escaleras: dibujo.escaleras.map((x) => (x.id === escalera.id ? { ...x, p: destino } : x)),
          },
        });
        setGuias(ajuste.guias);
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "columna") {
        // La columna va entera; lo que se pega a una esquina o se alinea es
        // su punto marcado —el centro o la esquina de la que se agarra—.
        const propia = new Set([agarrado.id]);
        const p = aPlano(e);
        const ajuste = ajustar(
          { x: p.x - agarrado.corrida.x, y: p.y - agarrado.corrida.y },
          {
            previo: null,
            ortogonal: false,
            tolerancia: IMAN * u,
            vertices: verticesMenos(undefined, propia),
            muros: lineasDeApoyo(propia),
            guias: conGuias,
          }
        );
        const alAncla = agarrado.alAncla ?? { x: 0, y: 0 };
        setTrazo(
          conPieza("columnas", agarrado.id, {
            p: { x: ajuste.punto.x + alAncla.x, y: ajuste.punto.y + alAncla.y },
          })
        );
        setGuias(ajuste.guias);
        setSucio(true);
        return;
      }

      // Pedido del usuario (30/12/2026): "las vigas se deberían poder mover
      // desde el centro también, para no mover cada vértice".
      if (agarrado.tipo === "vigaEntera") {
        const base = alAgarrar.current?.dibujo ?? dibujo;
        const antes = base.estructura.vigas.find((v) => v.id === agarrado.id);
        if (!antes) return;
        const p = aPlano(e);
        const d = { x: p.x - agarrado.inicio.x, y: p.y - agarrado.inicio.y };
        // Se pega por sus puntas y por las esquinas de su cuerpo: a las
        // esquinas de lo demás, a las líneas guía y a las caras derechas.
        const propia = new Set([antes.id]);
        const llevada = correr(
          [antes.a, antes.b, ...(mpp === null ? [] : huellaDeViga(antes, mpp))],
          d
        );
        const pegar = corrimientoParaPegar(llevada, verticesMenos(undefined, propia), lineasDeApoyo(propia), IMAN * u);
        setTrazo(
          conPieza("vigas", antes.id, {
            a: { x: antes.a.x + d.x + pegar.x, y: antes.a.y + d.y + pegar.y },
            b: { x: antes.b.x + d.x + pegar.x, y: antes.b.y + d.y + pegar.y },
          })
        );
        setSucio(true);
        return;
      }

      if (agarrado.tipo === "viga") {
        const viga = estructura.vigas.find((v) => v.id === agarrado.id);
        if (!viga) return;
        const propia = new Set([viga.id]);
        const estirada = estirar(aPlano(e), agarrado.eje, propia);
        const ajuste = ajustar(estirada.punto, {
          previo: null,
          ortogonal: false,
          tolerancia: IMAN * u,
          // Su otra punta sí atrae: es contra la que se la deja a escuadra.
          vertices: [
            ...verticesMenos(undefined, propia),
            agarrado.punta === "a" ? viga.b : viga.a,
            ...estirada.cruces,
          ],
          muros: [...lineasDeApoyo(propia), ...estirada.lineas],
          guias: conGuias,
        });
        setTrazo(conPieza("vigas", viga.id, { [agarrado.punta]: ajuste.punto }));
        setGuias(ajuste.guias);
        setSucio(true);
        return;
      }

      const losaAgarrada =
        agarrado.tipo === "losa" ? estructura.losas.find((l) => l.id === agarrado.id) : undefined;
      const origen =
        agarrado.tipo === "muro"
          ? agarrado.desde
          : agarrado.tipo === "losa"
            ? losaAgarrada?.puntos[agarrado.indice]
            : agarrado.tipo === "cajon"
              ? dibujo.cajones.find((c) => c.id === agarrado.id)?.puntos[agarrado.indice]
              : agarrado.tipo === "banquina"
              ? dibujo.banquinas.find((b) => b.id === agarrado.id)?.puntos[agarrado.indice]
              : agarrado.tipo === "superficie"
              ? dibujo.superficies.find((s) => s.id === agarrado.id)?.puntos[agarrado.indice]
              : agarrado.tipo === "buna"
                ? anilloDelAmbiente(agarrado.id)[agarrado.indice]
                : agarrado.tipo === "cielorraso"
                  ? contornoDelAmbiente(agarrado.id)[agarrado.indice]
                  : dibujo.ambientes.find((a) => a.id === agarrado.id)?.puntos[agarrado.indice];

      // Los muros que se mueven con esta punta: el elegido, y con las puntas
      // unidas todos los que llegan a ella.
      const enMovimiento =
        agarrado.tipo === "muro"
          ? new Set(
              puntasJuntas
                ? dibujo.muros
                    .filter(
                      (m) => mismoPunto(m.a, agarrado.desde) || mismoPunto(m.b, agarrado.desde)
                    )
                    .map((m) => m.id)
                : [agarrado.id]
            )
          : undefined;

      // Una esquina de otro muro a mano manda sobre todo lo demás: es lo que
      // se quiere cuando se acerca la punta a ella, aunque quede unos
      // milímetros fuera de la línea del muro —alinear la cara de un muro con
      // la de otro—. Sin esto, "estirar" ataba la punta a su línea y no la
      // dejaba llegar.
      const crudo = aPlano(e);
      const esquina =
        agarrado.tipo === "muro"
          ? verticesMenos(origen, enMovimiento).reduce<{ p: Punto; d: number } | null>(
              (mejor, v) => {
                const d = distancia(v, crudo);
                return d <= IMAN * u && (!mejor || d < mejor.d) ? { p: v, d } : mejor;
              },
              null
            )
          : null;

      // Un muro solo se estira; una esquina de varios no tiene una línea que
      // seguir, y un punto de un contorno tampoco.
      const estirada = estirar(
        crudo,
        agarrado.tipo === "muro" && enMovimiento?.size === 1 && !esquina ? agarrado.eje : null,
        enMovimiento
      );
      const ajuste = esquina
        ? { punto: esquina.p, iman: true, guias: [] as Guia[] }
        : ajustar(estirada.punto, {
            previo: null,
            ortogonal: false,
            tolerancia: IMAN * u,
            vertices: [...verticesMenos(origen, enMovimiento), ...estirada.cruces],
            muros: [...lineasDeApoyo(enMovimiento), ...estirada.lineas],
            guias: conGuias,
          });
      const destino = ajuste.punto;
      setGuias(ajuste.guias);

      if (agarrado.tipo === "muro") {
        const desde = agarrado.desde;
        /** Si esa punta de ese muro es de las que se mueven. */
        const seMueve = (m: Muro, punta: "a" | "b") =>
          puntasJuntas
            ? mismoPunto(m[punta], desde)
            : m.id === agarrado.id && punta === agarrado.punta;
        const muros = dibujo.muros.map((m) => ({
          ...m,
          a: seMueve(m, "a") ? destino : m.a,
          b: seMueve(m, "b") ? destino : m.b,
        }));
        // Las puertas y las ventanas se quedan donde están en el plano: no se
        // corren porque el muro siga más allá. Contra el dibujo de cuando
        // empezó el arrastre, para que la que la punta empujó al acortar
        // vuelva a su lugar si el muro se alarga de nuevo.
        const alEmpezar = alAgarrar.current?.dibujo ?? dibujo;
        setTrazo({
          escala,
          dibujo: {
            ...dibujo,
            muros,
            aberturas: aberturasEnSuLugar(alEmpezar.aberturas, alEmpezar.muros, muros, mpp, u),
            electricidad: electricidadConMuros(alEmpezar, muros),
          },
        });
        agarrado.desde = destino;
      } else {
        if (agarrado.tipo === "buna") {
          const anillo = anilloDelAmbiente(agarrado.id);
          if (anillo.length === 0) return;
          setTrazo(conBuna(agarrado.id, conPuntoMovido(anillo, agarrado.indice, destino)));
          setSucio(true);
          return;
        }
        const contorno =
          agarrado.tipo === "losa"
            ? losaAgarrada?.puntos
            : agarrado.tipo === "cajon"
              ? dibujo.cajones.find((c) => c.id === agarrado.id)?.puntos
              : agarrado.tipo === "banquina"
              ? dibujo.banquinas.find((b) => b.id === agarrado.id)?.puntos
              : agarrado.tipo === "superficie"
              ? dibujo.superficies.find((s) => s.id === agarrado.id)?.puntos
              : agarrado.tipo === "cielorraso"
                ? contornoDelAmbiente(agarrado.id)
                : dibujo.ambientes.find((a) => a.id === agarrado.id)?.puntos;
        if (!contorno) return;
        setTrazo(
          conPuntos(
            agarrado.tipo,
            agarrado.id,
            contorno.map((p, i) => (i === agarrado.indice ? destino : p))
          )
        );
      }
      setSucio(true);
      return;
    }

    // La cochera sigue al puntero por su centro; lo que se pega son sus
    // esquinas (ubicarCochera), no el puntero. La unidad repetida, igual.
    if (herramienta === "cochera" || herramienta === "repetir" || herramienta === "pegar") {
      setCursor({ punto: aPlano(e), iman: false });
      setGuias([]);
      return;
    }

    // La base que se va a poner sigue al puntero por su eje, y se pega por
    // sus bordes (`ubicarBase`).
    if (herramienta === "base") {
      const crudo = aPlano(e);
      const molde = baseDelMolde(crudo);
      const ajuste = ubicarBase(crudo, esquinasDesdeElEje(molde, calcularLaBase(molde)), null);
      setCursor(ajuste);
      setGuias(ajuste.guias);
      return;
    }

    if (
      herramienta === "escala" ||
      herramienta === "guia" ||
      herramienta === "espejo" ||
      herramienta === "muro" ||
      herramienta === "ambiente" ||
      herramienta === "medir" ||
      herramienta === "enderezar" ||
      herramienta === "columna" ||
      herramienta === "centro" ||
      herramienta === "viga" ||
      herramienta === "tabique" ||
      herramienta === "losa" ||
      herramienta === "cajon" ||
      herramienta === "banquina" ||
      herramienta === "escalera" ||
      claseDeHerramienta(herramienta) !== null ||
      trazandoHerreria
    ) {
      const ajuste = ajustarAlDibujar(aPlano(e));
      setCursor(ajuste);
      setGuias(ajuste.guias);
    } else if (moldeEnMuro) {
      const p = aPlano(e);
      const muro = vaEn(moldeEnMuro.simbolo, "muro") ? muroCercano(p, murosPorSuCuerpo, ALCANCE_ABERTURA * u) : null;
      setFantasmaDeBoca(
        muro
          ? {
              muroId: muro.id,
              t: alineadaConOtras(muro, posicionEnMuro(p, muro, cajaDe(moldeEnMuro).ancho, mpp)),
              lado: ladoDe(p, muro),
            }
          : null
      );
      // Lo débil que no cae en un muro va al cielorraso: se ve dónde.
      if (herramienta === "debiles") {
        const ajuste = !muro && vaEn(moldeEnMuro.simbolo, "techo") ? ajustarAlDibujar(p) : null;
        setCursor(ajuste);
        setGuias(ajuste?.guias ?? []);
      }
    } else if (herramienta === "capa") {
      setPunteroDeCapa(aPlano(e));
    } else if (herramienta === "cortar") {
      // El muro que está debajo del puntero y dónde se lo cortaría: en la
      // línea de otro muro, si pasa cerca; si no, donde está el puntero.
      const p = aPlano(e);
      const cercano = muroCercano(p, murosPorSuCuerpo, ALCANCE_ABERTURA * u);
      const muro = cercano ? dibujo.muros.find((m) => m.id === cercano.id) : undefined;
      if (!muro) {
        setCorte(null);
        return;
      }
      const largo = distancia(muro.a, muro.b);
      const enLinea = proyectar(p, muro.a, muro.b);
      const crudo = largo > 0 ? distancia(muro.a, enLinea) / largo : 0.5;
      const posibles = cortesDeMuro(muro, dibujo.muros, mpp);
      const cerca = posibles.reduce<number | null>(
        (mejor, t) =>
          Math.abs(t - crudo) * largo < IMAN * u &&
          (mejor === null || Math.abs(t - crudo) < Math.abs(mejor - crudo))
            ? t
            : mejor,
        null
      );
      setCorte({ muroId: muro.id, t: cerca ?? crudo, posibles, enganchado: cerca !== null });
    } else if (herramienta === "herreria") {
      const p = aPlano(e);
      const tramo = tramoCercano(p, herreria.tramos, ALCANCE_ABERTURA * u);
      const ancho = tipoDelMoldeDeHerreria(moldeDeHerreria.clase)?.ancho ?? TIPO_INICIAL[moldeDeHerreria.clase].ancho ?? 0;
      setFantasmaDeModulo(
        tramo ? { tramoId: tramo.id, t: posicionEnTramo(p, tramo, ancho, mpp), lado: ladoDelTramo(p, tramo) } : null
      );
    } else if (herramienta === "abertura") {
      const p = aPlano(e);
      const muro = muroCercano(p, murosPorSuCuerpo, ALCANCE_ABERTURA * u);
      const ancho = Number(moldes[tipoAbertura].ancho);
      setFantasma(
        muro && ancho > 0
          ? {
              muroId: muro.id,
              t: pegadaAlMedio({ muroId: muro.id, t: posicionEnMuro(p, muro, ancho, mpp), ancho, lado: ladoDe(p, muro) }),
              lado: ladoDe(p, muro),
            }
          : null
      );
    }
  };

  const alSoltar = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    // El rectángulo soltado: de izquierda a derecha elige lo que quedó entero
    // adentro; de derecha a izquierda, lo que toca. Lo oculto no se elige.
    if (seleccion?.tipo === "varios" && seleccion.rectangulo) {
      const { a, b, movido } = seleccion.rectangulo;
      let piezas = seleccion.piezas;
      if (movido) {
        const caja = {
          min: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) },
          max: { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) },
        };
        // Las bases se miran por su contorno, como las columnas por su huella.
        const conBases = new Map(huellas);
        for (const base of bases) conBases.set(base.id, calculosDeBases.get(base.id)?.contorno ?? [base.p]);
        const tomadas = piezasEnRectangulo(dibujo, caja, b.x >= a.x, seVePieza, conBases).filter(
          (t) => !piezas.some((p) => p.tipo === t.tipo && p.id === t.id)
        );
        piezas = [...piezas, ...tomadas];
      }
      setSeleccion(seleccionDePiezas(piezas));
      if (piezas.length > 0) setSolapa("propiedades");
    }
    // El calco soltado sin moverlo fue un clic: el punto guía va ahí, con el
    // imán, y el calco lo sigue.
    if (calcoAgarrado.current && !calcoAgarrado.current.movido) {
      ponerPunto(ajustarAlDibujar(aPlano(e)).punto);
    }
    calcoAgarrado.current = null;
    auxiliarAgarrada.current = null;
    paneo.current = null;
    arrastre.current = null;
    antesDeArrastrar.current = null;
    alAgarrar.current = null;
    setGuias([]);
  };

  /**
   * Agarra una línea auxiliar para moverla, o saca una nueva de un borde del
   * plano (sin `id`): de arriba o de abajo sale horizontal, de los costados
   * vertical. La nueva aparece recién al moverse.
   */
  const agarrarAuxiliar = (e: React.PointerEvent, horizontal: boolean, id?: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    auxiliarAgarrada.current = {
      id: id ?? crypto.randomUUID(),
      horizontal,
      x0: e.clientX,
      y0: e.clientY,
      antes: trazo,
      movido: false,
    };
  };

  /** Agarra un vértice de lo seleccionado, o una abertura, para moverlo. */
  const agarrar = (e: React.PointerEvent, cual: Agarre) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    // Una sola entrada en el historial por arrastre, no una por píxel movido,
    // y recién cuando se mueve (`alMover`).
    antesDeArrastrar.current = trazo;
    alAgarrar.current = trazo;
    dondeSeAgarro.current = { x: e.clientX, y: e.clientY };
    arrastre.current = cual;
  };

  /**
   * Si este toque es el segundo de un doble clic sobre lo mismo. La hora es la
   * del evento, no la del reloj: es la del toque, y no cambia si se vuelve a
   * preguntar.
   */
  const esDobleToque = (clave: string, ahora: number) => {
    const anterior = ultimoToque.current;
    if (anterior && anterior.clave === clave && ahora - anterior.cuando < DOBLE_TOQUE) {
      ultimoToque.current = null;
      return true;
    }
    ultimoToque.current = { clave, cuando: ahora };
    return false;
  };

  /**
   * Parte un muro en dos, en el punto donde se hizo doble clic.
   *
   * Es el "agregar un punto" de un muro: de ahí en más cada mitad se mueve, se
   * acorta o cambia de espesor por su cuenta. Las dos heredan todo del
   * original, y cada abertura se queda en la mitad donde estaba, en el mismo
   * lugar: partir no mueve nada.
   */
  const partirMuro = (m: Muro, crudo: Punto) => {
    const acomodado = ajustar(crudo, {
      previo: null,
      ortogonal: false,
      tolerancia: IMAN * u,
      vertices: verticesMenos(),
      muros: [],
      guias: conGuias,
    }).punto;
    partirEn(m, proyectar(acomodado, m.a, m.b));
  };

  /** Parte un muro en un punto de su línea. */
  const partirEn = (m: Muro, corte: Punto) => {
    // En una punta no hay nada que partir.
    if (mismoPunto(corte, m.a) || mismoPunto(corte, m.b)) return;

    const dondeCorta = distancia(m.a, corte) / distancia(m.a, m.b);
    const segundo: Muro = { ...m, id: crypto.randomUUID(), a: corte };

    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        muros: dibujo.muros.flatMap((otro) =>
          otro.id === m.id ? [{ ...m, b: corte }, segundo] : [otro]
        ),
        // Las capas dibujadas sobre el original: cada tramo, en la mitad que
        // le toca —o en las dos, partido—, con sus fracciones rehechas.
        capas: dibujo.capas.map((capa) => ({
          ...capa,
          tramos: capa.tramos.flatMap((t): TramoDeCapa[] => {
            if (t.muroId !== m.id) return [t];
            if (t.cara === "a") return [t];
            if (t.cara === "b") return [{ ...t, muroId: segundo.id }];
            const partes: TramoDeCapa[] = [];
            if (t.desde < dondeCorta) {
              partes.push({ ...t, desde: t.desde / dondeCorta, hasta: Math.min(t.hasta, dondeCorta) / dondeCorta });
            }
            if (t.hasta > dondeCorta) {
              partes.push({
                ...t,
                muroId: segundo.id,
                desde: (Math.max(t.desde, dondeCorta) - dondeCorta) / (1 - dondeCorta),
                hasta: (t.hasta - dondeCorta) / (1 - dondeCorta),
              });
            }
            return partes;
          }),
        })),
        // Las capas de las caras del original valen para las dos mitades.
        caras: {
          ...dibujo.caras,
          ...Object.fromEntries(
            Object.entries(dibujo.caras)
              .filter(([clave]) => clave.startsWith(`${m.id}|`))
              .map(([clave, capas]) => [segundo.id + clave.slice(m.id.length), capas])
          ),
        },
        aberturas: dibujo.aberturas.map((ab) => {
          if (ab.muroId !== m.id) return ab;
          // La fracción se rehace sobre la mitad que le tocó.
          return ab.t <= dondeCorta
            ? { ...ab, t: ab.t / dondeCorta }
            : { ...ab, muroId: segundo.id, t: (ab.t - dondeCorta) / (1 - dondeCorta) };
        }),
        // Lo mismo las bocas: cada una a la mitad donde estaba.
        electricidad: {
          ...dibujo.electricidad,
          bocas: dibujo.electricidad.bocas.map((b) => {
            if (b.en !== "muro" || b.muroId !== m.id) return b;
            return b.t <= dondeCorta
              ? { ...b, t: b.t / dondeCorta }
              : { ...b, muroId: segundo.id, t: (b.t - dondeCorta) / (1 - dondeCorta) };
          }),
        },
      },
    });
  };

  /**
   * Suma un punto a un ambiente, sobre uno de sus lados.
   *
   * El punto cae **sobre el lado**, no donde se hizo clic: agregarlo no puede
   * cambiar la forma, eso viene después, al moverlo. A lo largo del lado sí
   * se acomoda —se pega a un vértice cercano o se alinea con otra esquina—,
   * porque casi siempre se lo quiere a la altura de algo: donde arranca un
   * placard, donde termina un muro.
   */
  const agregarPunto = (
    amb: { id: string; puntos: Punto[] },
    indice: number,
    crudo: Punto,
    de: "ambiente" | "losa" | "cajon" | "banquina" | "cielorraso" | "buna" | "superficie" = "ambiente"
  ) => {
    const a = amb.puntos[indice];
    const b = amb.puntos[(indice + 1) % amb.puntos.length];
    const acomodado = ajustar(crudo, {
      previo: null,
      ortogonal: false,
      tolerancia: IMAN * u,
      vertices: verticesMenos(),
      muros: [],
      guias: conGuias,
    }).punto;
    const nuevo = proyectar(acomodado, a, b);
    // Sobre una esquina no hay nada que agregar.
    if (mismoPunto(nuevo, a) || mismoPunto(nuevo, b)) return;

    if (de === "buna") {
      // Partir un lado deja dos, y los dos llevan lo que llevaba el entero.
      const anillo = anilloDelAmbiente(amb.id);
      if (anillo.length === 0) return;
      cambiar(
        conBuna(amb.id, [
          ...anillo.slice(0, indice + 1),
          { x: nuevo.x, y: nuevo.y, lleva: anillo[indice].lleva },
          ...anillo.slice(indice + 1),
        ])
      );
      return;
    }

    const puntos = [...amb.puntos.slice(0, indice + 1), nuevo, ...amb.puntos.slice(indice + 1)];
    const losa = de === "losa" ? estructura.losas.find((l) => l.id === amb.id) : undefined;
    cambiar(
      de === "banquina"
        ? conPuntosDeBanquina(amb.id, puntos, (lados) => ladosConPuntoAgregado(lados, indice))
        : losa
          ? conPieza("losas", amb.id, { puntos, vistas: ladosConPuntoAgregado(losa.vistas, indice) })
          : conPuntos(de, amb.id, puntos)
    );
  };

  /** Saca un punto de un ambiente o de una losa. Con tres ya no: dos puntos no
   *  encierran nada. */
  const quitarPunto = (
    amb: { id: string; puntos: Punto[] },
    indice: number,
    de: "ambiente" | "losa" | "cajon" | "banquina" | "cielorraso" | "buna" | "superficie" = "ambiente"
  ) => {
    if (amb.puntos.length <= 3) return;
    if (de === "buna") {
      const anillo = anilloDelAmbiente(amb.id);
      if (anillo.length <= 3) return;
      cambiar(conBuna(amb.id, anillo.filter((_, k) => k !== indice)));
      return;
    }
    const puntos = amb.puntos.filter((_, k) => k !== indice);
    const losa = de === "losa" ? estructura.losas.find((l) => l.id === amb.id) : undefined;
    cambiar(
      de === "banquina"
        ? conPuntosDeBanquina(amb.id, puntos, (lados) => ladosConPuntoQuitado(lados, indice))
        : losa
          ? conPieza("losas", amb.id, { puntos, vistas: ladosConPuntoQuitado(losa.vistas, indice) })
          : conPuntos(de, amb.id, puntos)
    );
  };

  /**
   * Los atajos del editor. Se escuchan en la ventana y no en el lienzo: con el
   * foco en el lienzo dejaban de andar apenas se tocaba un botón del panel
   * —Escuadrar, por ejemplo—, y el Ctrl+Z de después no deshacía nada.
   */
  /**
   * Corre un muro entero, en el plano. Con las puntas unidas, las de los que
   * llegan a él lo acompañan. Sus aberturas van con él; las de los vecinos
   * quedan donde estaban.
   */
  const correrMuro = (muro: Muro, dx: number, dy: number) => {
    const corrido = (q: Punto) => ({ x: q.x + dx, y: q.y + dy });
    const pegada = (q: Punto) => mismoPunto(q, muro.a) || mismoPunto(q, muro.b);
    const muros = dibujo.muros.map((m) =>
      m.id === muro.id
        ? { ...m, a: corrido(m.a), b: corrido(m.b) }
        : puntasJuntas
          ? { ...m, a: pegada(m.a) ? corrido(m.a) : m.a, b: pegada(m.b) ? corrido(m.b) : m.b }
          : m
    );
    const enSuLugar = aberturasEnSuLugar(dibujo.aberturas, dibujo.muros, muros, mpp, u);
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        muros,
        aberturas: enSuLugar.map((ab, i) => (ab.muroId === muro.id ? dibujo.aberturas[i] : ab)),
        electricidad: electricidadConMuros(dibujo, muros, muro.id),
      },
    });
  };

  const alTeclear = useEffectEvent((e: KeyboardEvent) => {
    // Con la definición de pisos abierta las teclas son de ella: Supr no
    // puede borrar un muro que está detrás.
    if (definiendoPisos) return;
    const donde = e.target instanceof HTMLElement ? e.target : null;
    // Escribiendo en un campo, las teclas son del campo: Supr borra una letra
    // y Ctrl+Z deshace lo tipeado, no un muro.
    if (donde && (donde.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(donde.tagName))) {
      return;
    }
    // Enter sobre un botón es apretarlo, no cerrar lo que se está dibujando.
    if (e.key === "Enter" && donde?.tagName === "BUTTON") return;

    if (e.key === "Escape") {
      // La línea del espejo empezada se suelta; si no, Pegar o Espejo
      // vuelven a Seleccionar con lo elegido.
      if (herramienta === "espejo" && seleccion?.tipo === "varios" && seleccion.eje?.a) {
        setSeleccion({ ...seleccion, eje: { ...seleccion.eje, a: null } });
      } else if (herramienta === "pegar" || herramienta === "espejo") elegirHerramienta("seleccionar");
      else if (puntosDeCapa.length > 0) setPuntosDeCapa([]);
      else if (enCurso.length > 0) setEnCurso([]);
      else if (herramienta === "enderezar") elegirHerramienta(calcoDe ? "guia" : "seleccionar");
      else if (reglaMarcada) setReglaMarcada(null);
      else if (medicion) setMedicion(null);
      else if (copiado) setCopiado(null);
      else if (moldeDeSuperficie.copia) setMoldeDeSuperficie({ ...moldeDeSuperficie, copia: undefined });
      else if (primeroDeEsquina) setPrimeroDeEsquina(null);
      // Primero se sale del modo cielorraso y recién después se suelta lo
      // elegido: salir es lo que se busca con Escape estando adentro.
      else if (verCielorraso) setVerCielorraso(false);
      else setSeleccion(null);
    } else if (e.key === "Enter") {
      // Sin esto, si cerrar abre una pregunta —la primera superficie de
      // venta—, el mismo Enter aprieta su Cancelar, que ya tiene el foco.
      e.preventDefault();
      if (herramienta === "ambiente") cerrarAmbiente(enCurso);
      else if (herramienta === "losa") cerrarLosa(enCurso);
      else if (herramienta === "cajon") cerrarCajon(enCurso);
      else if (herramienta === "banquina") cerrarBanquina(enCurso);
      else if (claseDeHerramienta(herramienta) !== null) void cerrarSuperficie(enCurso);
      else if (herramienta === "capa") terminarCapaAMano();
      else setEnCurso([]);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      borrarSeleccion();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      deshacer();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
      // Copiar y pegar lo elegido, una cosa o varias: la copia sigue al
      // puntero como con el botón del panel.
      const piezas = piezasDeLaSeleccion(seleccion);
      if (piezas.length > 0) guardarEnPortapapeles(piezas);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
      if (portapapeles.length > 0) {
        e.preventDefault();
        empezarCopia(portapapeles);
      }
    } else if (
      e.key.startsWith("Arrow") &&
      seleccion?.tipo === "muro" &&
      herramienta === "seleccionar"
    ) {
      const elegido = dibujo.muros.find((m) => m.id === seleccion.id);
      if (!elegido) return;
      // El ajuste fino: un centímetro por tecla, diez con Shift.
      e.preventDefault();
      const paso = (e.shiftKey ? 0.1 : 0.01) / (mpp ?? 0.01);
      const [dx, dy] =
        e.key === "ArrowLeft"
          ? [-paso, 0]
          : e.key === "ArrowRight"
            ? [paso, 0]
            : e.key === "ArrowUp"
              ? [0, -paso]
              : [0, paso];
      correrMuro(elegido, dx, dy);
    }
  });

  useEffect(() => {
    const escuchar = (e: KeyboardEvent) => alTeclear(e);
    window.addEventListener("keydown", escuchar);
    return () => window.removeEventListener("keydown", escuchar);
  }, []);

  const guardarTodo = () => {
    iniciarGuardado(async () => {
      let resultado: Awaited<ReturnType<typeof guardar>>;
      try {
        resultado = await guardar(slug, planta.id, {
          nombre,
          altura: Number(altura),
          // Con pisos asignados, son ellos los que cuentan.
          repeticiones: pisosDeLaPlanta.length > 0 ? pisosDeLaPlanta.length : Number(repeticiones),
          escala,
          dibujo,
        });
      } catch {
        // Si el servidor no contestó como se esperaba —la sesión se venció y
        // el pedido terminó en el login, o se cortó la red—, lo dibujado
        // sigue en pantalla y sin guardar: sin esto el error rompía el editor
        // y se perdía (pasó al guardar una base, 29/12/2026).
        setError(
          "No se pudo guardar: se cortó la conexión o se venció la sesión. Lo dibujado sigue acá. Abrí la app en otra pestaña, entrá de nuevo si te lo pide, y volvé a tocar Guardar."
        );
        return;
      }

      if (resultado.error) {
        setError(resultado.error);
      } else {
        // Guardada está: el aviso dice lo que no llegó, sin dejarla sucia.
        setError(resultado.aviso ?? null);
        setSucio(false);
      }
    });
  };

  /**
   * Pasa una columna a otra planta de la obra: la que se dibujó en Vigas de
   * Fundación y era de Planta Baja (pedido del usuario, 30/12/2026). Cae en
   * el mismo lugar del edificio, por el punto guía de las dos.
   *
   * Primero se la suma allá y recién después se la saca de acá y se guarda:
   * si algo falla a mitad de camino queda en las dos, que se ve y se borra,
   * y nunca en ninguna. Deshacer después la trae de vuelta acá, pero no la
   * saca de la otra.
   */
  const pasarColumnaA = async (columna: Columna, destinoId: string) => {
    const destino = plantasDeObra.find((p) => p.id === destinoId);
    const enObra = columnaAlEdificio(columna, { guia: dibujo.guia, giro: dibujo.giro, mpp });
    if (!destino || !enObra) {
      setError("Para pasarla a otra planta, ésta necesita la escala y el punto guía.");
      return;
    }
    const si = await preguntar(
      `${columna.nombre || "La columna"} pasa a "${destino.nombre}", en el mismo lugar del edificio, y sale de esta planta. Sus niveles pasan a medirse desde el piso de esa planta. Se guarda en el momento.`,
      "Pasarla"
    );
    if (!si) return;
    const sinElla = {
      ...dibujo,
      estructura: { ...estructura, columnas: estructura.columnas.filter((c) => c.id !== columna.id) },
    };
    iniciarGuardado(async () => {
      try {
        const sumada = await sumarColumnaA(destinoId, enObra);
        if (sumada.error) {
          setError(sumada.error);
          return;
        }
        cambiar({ escala, dibujo: sinElla });
        setSeleccion(null);
        const guardado = await guardar(slug, planta.id, {
          nombre,
          altura: Number(altura),
          repeticiones: pisosDeLaPlanta.length > 0 ? pisosDeLaPlanta.length : Number(repeticiones),
          escala,
          dibujo: sinElla,
        });
        if (guardado.error) {
          setError(`La columna ya está en "${destino.nombre}", pero esta planta no se pudo guardar: ${guardado.error}`);
        } else {
          setError(guardado.aviso ?? null);
          setSucio(false);
        }
      } catch {
        setError(
          "Se cortó la conexión o se venció la sesión mientras se pasaba la columna. Fijate si quedó en la otra planta antes de volver a intentarlo."
        );
      }
    });
  };

  /**
   * Gira el plano de esta planta un cuarto, con todo lo dibujado encima, para
   * dejarlo como está el edificio —el calco queda quieto y el plano gira
   * debajo—. Si la planta tenía un giro guardado (`Dibujo.giro`, de cuando se
   * giraba el calco), se lo suma: lo que queda girado es el plano, y su giro
   * vuelve a 0.
   *
   * Se guarda en el momento, con lo que hubiera sin guardar: la imagen nueva
   * reemplaza a la vieja, y la página se vuelve a abrir con ella.
   */
  const [girandoPlano, setGirandoPlano] = useState(false);
  /**
   * `grados`: cuánto se gira el plano, horario. `giroQueQueda`: el
   * `Dibujo.giro` con que queda la planta, que decide si sigue alineada con
   * las demás. La planta va al edificio girando su plano `giro`: girar el
   * plano `grados` y dejar `giro − grados` la deja donde estaba.
   *
   * - Solapa Planta: el plano gira y **la alineación se mantiene** (`giro −
   *   grados`): es para dibujar cómodo, como las otras plantas.
   * - Al calcar, ↺/↻: el plano gira contra el calco, que queda quieto —**la
   *   alineación cambia** eso—, y el giro queda en 0.
   * - "Enderezar": el plano gira su giro guardado y queda en 0; alineado igual.
   */
  const girarElPlano = async (grados: number, giroQueQueda: number) => {
    const cuanto = ((grados % 360) + 360) % 360;
    const giroFinal = ((giroQueQueda % 360) + 360) % 360;
    if (cuanto === 0) {
      // El plano ya está así: alcanza con el giro.
      cambiar({ escala, dibujo: { ...dibujo, giro: giroFinal } });
      return;
    }
    if (urlDeLineas && !fondoCad) {
      // Girar sin ellas las dejaría derechas debajo del plano girado.
      setError("Esperá a que carguen las líneas del DWG para girar el plano.");
      return;
    }
    setGirandoPlano(true);
    setError(null);
    try {
      // Lo de la solapa Planta que no se guardó, antes de recargar.
      if (sucio) {
        const guardado = await guardar(slug, planta.id, {
          nombre,
          altura: Number(altura),
          repeticiones: pisosDeLaPlanta.length > 0 ? pisosDeLaPlanta.length : Number(repeticiones),
          escala,
          dibujo,
        });
        if (guardado.error) throw new Error(guardado.error);
      }
      const original = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("No se pudo abrir el plano para girarlo."));
        img.src = imagen.url;
      });
      const girado = planoGirado(dibujo, escala, imagen.ancho, imagen.alto, cuanto);
      const lienzo2d = document.createElement("canvas");
      lienzo2d.width = girado.ancho;
      lienzo2d.height = girado.alto;
      const ctx = lienzo2d.getContext("2d");
      if (!ctx) throw new Error("El navegador no dejó girar el plano.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, girado.ancho, girado.alto);
      // El mismo giro que `planoGirado`: alrededor del 0,0 y corrido para que
      // la imagen vuelva a arrancar en 0,0. Enderezando, lo que queda en las
      // esquinas de la imagen más grande va en blanco.
      const { corrimiento } = marcoGirado(imagen.ancho, imagen.alto, cuanto);
      ctx.translate(corrimiento.x, corrimiento.y);
      ctx.rotate((cuanto * Math.PI) / 180);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(original, 0, 0, imagen.ancho, imagen.alto);
      const archivo = await new Promise<File>((resolve, reject) =>
        lienzo2d.toBlob(
          (blob) =>
            blob ? resolve(new File([blob], "plano-girado.jpg", { type: "image/jpeg" })) : reject(new Error("No se pudo armar el plano girado.")),
          "image/jpeg",
          0.9
        )
      );
      const datos = new FormData();
      datos.set("imagen", archivo);
      datos.set("imagen_ancho", String(girado.ancho));
      datos.set("imagen_alto", String(girado.alto));
      datos.set("escala", JSON.stringify(girado.escala));
      datos.set("dibujo", JSON.stringify({ ...girado.dibujo, giro: giroFinal }));
      if (fondoCad) {
        // Las líneas del DWG, giradas igual que el dibujo.
        const giradas = fondoGirado(fondoCad, imagen.ancho, imagen.alto, cuanto);
        const comprimidas = await new Response(
          new Blob([JSON.stringify(giradas)]).stream().pipeThrough(new CompressionStream("gzip"))
        ).blob();
        datos.set("lineas", new File([comprimidas], "lineas-giradas.json.gz", { type: "application/gzip" }));
      }
      const resultado = await girarPlano(datos);
      if (resultado.error) throw new Error(resultado.error);
      // Todo lo de la pantalla está en coordenadas del plano viejo: se vuelve
      // a abrir con el nuevo. Ya está guardado, así que no hay nada que perder.
      recargandoGuardado.current = true;
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo girar el plano.");
      setGirandoPlano(false);
    }
  };

  /** Elige la planta contra la que se calca y, si salió de un DWG, baja sus
   *  líneas. Mientras llegan, y si no se pueden abrir, se ve su imagen. */
  const calcarContra = (id: string | null) => {
    setCalcoDe(id);
    const url = plantasDeObra.find((p) => p.id === id)?.calco?.lineas ?? null;
    if (!url || lineasDelCalco?.url === url) return;
    void bajarFondoCad(url)
      .then((fondo) =>
        setLineasDelCalco({
          url,
          conTextos: !!fondo.textos,
          dibujo: dibujarFondoCad(fondo, CALCO, CALCO),
        })
      )
      .catch(() => {});
  };

  /**
   * Endereza el plano por una línea que tendría que ser derecha: lo gira lo
   * que le falta para quedar horizontal o vertical —la más cercana—, con todo
   * lo dibujado encima, y se guarda como un giro de a cuartos
   * (`girarElPlano`). Es para un plano que vino torcido unas décimas de
   * grado, que de a cuartos no se arregla: la planta gira eso en el edificio,
   * y su giro guardado (`Dibujo.giro`) queda como estaba.
   */
  const enderezarPorLinea = async (a: Punto, b: Punto) => {
    // Si los dos puntos caen sobre una misma línea del plano —del DWG o un
    // muro—, manda la línea: de lejos el imán puede pegar cada punta a otra
    // cosa, y unas décimas de grado es justo lo que se quiere corregir. Las
    // auxiliares no, que son derechas siempre.
    const cerca = IMAN * u;
    const largoDelClic = distancia(a, b);
    const linea = [...lineasDibujadas(), ...(fondoDelIman && ve("plano") ? fondoDelIman.lineas : [])]
      .filter((l) => {
        const largo = distancia(l.a, l.b);
        if (largo < largoDelClic / 2) return false;
        const alLado = (q: Punto) =>
          Math.abs((l.b.x - l.a.x) * (q.y - l.a.y) - (l.b.y - l.a.y) * (q.x - l.a.x)) / largo;
        return alLado(a) <= cerca && alLado(b) <= cerca;
      })
      .sort((x, y) => distancia(y.a, y.b) - distancia(x.a, x.b))[0];
    const [desde, hasta] = linea ? [linea.a, linea.b] : [a, b];
    const angulo = (Math.atan2(hasta.y - desde.y, hasta.x - desde.x) * 180) / Math.PI;
    const derecho = Math.round(angulo / 90) * 90;
    const falta = Math.round((derecho - angulo) * 1e4) / 1e4;
    const grados = `${Math.abs(falta).toLocaleString("es-AR", { maximumFractionDigits: 2 })}°`;
    if (Math.abs(falta) < 0.01) {
      setError("Esa línea ya está derecha: no hay nada que enderezar.");
      return;
    }
    const si = await preguntar(
      `La línea${linea ? " del plano" : ""} está torcida ${grados}. ¿Girar el plano ${grados} ${
        falta > 0 ? "a favor del reloj" : "en contra del reloj"
      } para dejarla ${derecho % 180 === 0 ? "horizontal" : "vertical"}? Gira con todo lo dibujado encima y se guarda en el momento.`,
      "Enderezar"
    );
    if (!si) return;
    await girarElPlano(falta, dibujo.giro);
  };

  /**
   * Los botones para girar el plano. En la solapa Planta (`"planta"`) giran
   * el plano **sin perder la alineación** con las otras plantas: para dibujar
   * en la misma orientación que otra. Al calcar (`"calco"`) giran el plano
   * contra el calco, que queda quieto: para alinearlo.
   */
  const controlesDeGiro = (modo: "planta" | "calco") => (
    <>
      {/* Un giro guardado de cuando se giraba el calco: ya está alineado,
          sólo falta pasarlo al plano. */}
      {modo === "calco" && dibujo.giro !== 0 && (
        <button
          type="button"
          disabled={girandoPlano}
          onClick={() => girarElPlano(dibujo.giro, 0)}
          style={{ ...ui.button, opacity: girandoPlano ? 0.5 : 1 }}
        >
          Enderezar el plano ({dibujo.giro}°)
        </button>
      )}
      <div style={{ display: "flex", gap: "8px" }}>
        {([-90, 90] as const).map((paso) => (
          <button
            key={paso}
            type="button"
            disabled={girandoPlano}
            onClick={() =>
              modo === "planta" ? girarElPlano(paso, dibujo.giro - paso) : girarElPlano(dibujo.giro + paso, 0)
            }
            style={{ ...ui.secondaryButton, flex: 1, opacity: girandoPlano ? 0.5 : 1 }}
          >
            {paso < 0 ? "↺ Girar 90°" : "↻ Girar 90°"}
          </button>
        ))}
      </div>
      {/* Para el que vino torcido unas décimas: de a cuartos no se arregla. */}
      <button
        type="button"
        disabled={girandoPlano}
        onClick={() => {
          setEnCurso([]);
          elegirHerramienta("enderezar");
        }}
        style={{ ...ui.secondaryButton, opacity: girandoPlano ? 0.5 : 1 }}
      >
        Enderezar con una línea
      </button>
      <p style={nota}>
        {girandoPlano
          ? "Girando el plano y lo dibujado…"
          : modo === "planta"
            ? "Gira el PDF con todo lo dibujado encima, y se guarda en el momento. Sigue alineada con las otras plantas: es para dibujar en la orientación que te quede cómoda."
            : dibujo.giro === 0
              ? "Gira el PDF contra el calco, que queda quieto: girá hasta que el plano quede como él. Se guarda en el momento."
              : `Esta planta quedó alineada con un giro de ${dibujo.giro}° del calco. "Enderezar" gira el PDF y lo dibujado eso mismo, y queda como el calco, sin perder la alineación.`}
      </p>
    </>
  );

  // ---- Lo seleccionado ------------------------------------------------------

  const muroElegido =
    seleccion?.tipo === "muro"
      ? dibujo.muros.find((m) => m.id === seleccion.id) ?? null
      : null;
  const capaElegida =
    seleccion?.tipo === "capa" ? dibujo.capas.find((c) => c.id === seleccion.id) ?? null : null;
  const cajonElegido =
    seleccion?.tipo === "cajon" ? dibujo.cajones.find((c) => c.id === seleccion.id) ?? null : null;
  const medidaDelCajon = cajonElegido
    ? terminaciones?.cajones.find((c) => c.id === cajonElegido.id) ?? null
    : null;
  const escaleraElegida =
    seleccion?.tipo === "escalera" ? escaleras.find((e) => e.id === seleccion.id) ?? null : null;
  const baseElegida = seleccion?.tipo === "base" ? bases.find((b) => b.id === seleccion.id) ?? null : null;
  const banquinaElegida =
    seleccion?.tipo === "banquina" ? dibujo.banquinas.find((b) => b.id === seleccion.id) ?? null : null;
  const tiposDeHerreria = new Map(herreria.tipos.map((t) => [t.id, t]));
  const tramoElegido =
    seleccion?.tipo === "herreria" ? herreria.tramos.find((t) => t.id === seleccion.id) ?? null : null;
  const moduloElegido =
    seleccion?.tipo === "modulo" ? herreria.modulos.find((m) => m.id === seleccion.id) ?? null : null;
  const medidasDeHerreria = medirHerreria(herreria, mpp);
  /** El tipo de una clase, para elegir y corregir: el mismo bloque en lo nuevo y en lo elegido. */
  const camposDeTipoDeHerreria = (
    clase: ClaseDeHerreria,
    tipo: TipoDeHerreria | null,
    alElegir: (id: string, tipos: TipoDeHerreria[]) => void
  ) => {
    const deLaClase = herreria.tipos.filter((x) => x.clase === clase);
    const medida = tipo ? medidasDeHerreria.find((m) => m.tipo.id === tipo.id) : undefined;
    return (
      <>
        <Seccion titulo="Tipo" cuenta={deLaClase.length}>
          <Fila icono="tipo" nombre="Tipo">
            <Desplegable
              valor={tipo?.id ?? ""}
              opciones={[
                ...(tipo ? [] : [{ valor: "", nombre: "—" }]),
                ...deLaClase.map((x) => ({ valor: x.id, nombre: x.nombre.trim() || "Sin nombre" })),
                { valor: NUEVO_TIPO, nombre: "Nuevo tipo…" },
              ]}
              alCambiar={(id) => {
                if (id === "") return;
                if (id !== NUEVO_TIPO) return alElegir(id, herreria.tipos);
                const nuevo = tipoNuevo(clase, herreria.tipos);
                alElegir(nuevo.id, [...herreria.tipos, nuevo]);
              }}
            />
          </Fila>
          {tipo && (
            <>
              <Fila icono="nombre" nombre="Nombre">
                <input
                  key={tipo.id}
                  type="text"
                  value={tipo.nombre}
                  onChange={(e) => cambiarTipoDeHerreria(tipo.id, { nombre: e.target.value })}
                  aria-label="Nombre del tipo"
                  style={textoEnPastilla}
                />
              </Fila>
              <Fila icono="altura" nombre="Alto">
                <CampoNumero
                  key={`alto-${tipo.id}`}
                  valor={tipo.alto}
                  unidad="m"
                  paso={0.05}
                  alCambiar={(alto) => alto !== null && alto > 0 && cambiarTipoDeHerreria(tipo.id, { alto })}
                />
              </Fila>
              {clase !== "baranda" && (
                <Fila icono="espesor" nombre="Ancho">
                  <CampoNumero
                    key={`ancho-${tipo.id}`}
                    valor={tipo.ancho}
                    unidad="m"
                    paso={0.05}
                    alCambiar={(ancho) => ancho !== null && ancho > 0 && cambiarTipoDeHerreria(tipo.id, { ancho })}
                  />
                </Fila>
              )}
              <Fila icono="tarea" nombre="Tarea">
                <SelectorDeTarea
                  valor={tipo.tarea}
                  tareas={tareasDelCatalogo}
                  primero={RUBROS_DE_HERRERIA}
                  alCambiar={(tarea) => cambiarTipoDeHerreria(tipo.id, { tarea })}
                />
              </Fila>
            </>
          )}
        </Seccion>
        {medida && (
          <Medidas
            valores={[
              { valor: `${medida.cuantas} u`, nombre: clase === "baranda" ? "barandas" : clase === "puerta" ? "puertas" : "portones" },
              { valor: formatMetros(medida.metros), nombre: "de largo" },
              { valor: formatM2(medida.superficie), nombre: "de paño" },
            ]}
          />
        )}
      </>
    );
  };
  const superficieElegida =
    seleccion?.tipo === "superficie" ? dibujo.superficies.find((s) => s.id === seleccion.id) ?? null : null;
  /** Lo que se vende de esta planta, por un piso. Sin escala no mide. */
  const medidasDeVenta = mpp !== null ? medirSuperficies(dibujo.superficies, mpp, venta.porcentajes) : null;
  const medidaDeLaSuperficie = superficieElegida
    ? medidasDeVenta?.superficies.find((m) => m.id === superficieElegida.id) ?? null
    : null;
  /** Las unidades ya escritas en esta planta, para elegir sin tipear. */
  const unidadesDeLaPlanta = [
    ...new Map(
      dibujo.superficies.filter((s) => s.unidad.trim()).map((s) => [claveDeUnidad(s.unidad), s.unidad.trim()])
    ).values(),
  ].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  /**
   * Para elegir: las de esta planta y las de las otras de la obra (una casa
   * en dúplex es la misma unidad abajo y arriba). Repetir y la cochera
   * siguen contando sólo las de esta planta.
   */
  const unidadesDeLaObra = [
    ...new Map(
      [...(venta.unidades ?? []), ...unidadesDeLaPlanta].map((u) => [claveDeUnidad(u), u.trim()])
    ).values(),
  ].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  /** Lo que se vende de la unidad de la superficie elegida, en un piso. */
  const ventaDeSuUnidad =
    superficieElegida && superficieElegida.unidad.trim() && medidasDeVenta
      ? dibujo.superficies
          .filter((s) => claveDeUnidad(s.unidad) === claveDeUnidad(superficieElegida.unidad))
          .reduce((t, s) => t + (medidasDeVenta.superficies.find((m) => m.id === s.id)?.venta ?? 0), 0)
      : null;
  /** Cuántos pisos son esta planta: lo que multiplica lo que se vende. */
  const pisosDeVenta =
    pisosDeLaPlanta.length > 0 ? pisosDeLaPlanta.length : Math.max(1, Number(repeticiones) || 1);
  const medidaDeLaBanquina = banquinaElegida
    ? terminaciones?.banquinas.find((b) => b.id === banquinaElegida.id) ?? null
    : null;
  /** Lo que mide la capa elegida, sumando todas sus piezas. */
  const superficieDeLaCapa = capaElegida
    ? (terminaciones?.caras ?? []).reduce(
        (t, cara) =>
          t + cara.capas.filter((c) => c.capaId === capaElegida.id).reduce((s, c) => s + c.superficie, 0),
        0
      )
    : 0;
  /**
   * La pila donde está la capa elegida: ella y las capas que pisa o que la
   * pisan —en alguna cara, tramo y franja de altura—, de la de contra el muro
   * a la de afuera.
   */
  const pilaDeLaCapa = useMemo(() => {
    if (!capaElegida || !terminaciones) return [];
    const suyas = terminaciones.piezas.filter((p) => p.capa.id === capaElegida.id);
    const pisa = (a: PiezaDeCapa, b: PiezaDeCapa) =>
      a.cara.muroId === b.cara.muroId &&
      (a.cara.punta ?? a.cara.lado) === (b.cara.punta ?? b.cara.lado) &&
      Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) > 1e-6 &&
      Math.min(a.arriba, b.arriba) - Math.max(a.abajo, b.abajo) > 1e-6;
    const ids = new Set(
      terminaciones.piezas.filter((p) => suyas.some((q) => pisa(p, q))).map((p) => p.capa.id)
    );
    ids.add(capaElegida.id);
    return dibujo.capas.filter((c) => ids.has(c.id));
  }, [capaElegida, terminaciones, dibujo.capas]);

  /**
   * Lleva una capa al lugar de otra en la lista —antes si sube, después si
   * baja—: es lo que decide quién se apoya en quién.
   */
  const moverCapaA = (id: string, destino: string) => {
    const desde = dibujo.capas.findIndex((c) => c.id === id);
    const hasta = dibujo.capas.findIndex((c) => c.id === destino);
    if (desde < 0 || hasta < 0 || desde === hasta) return;
    const capas = [...dibujo.capas];
    const [capa] = capas.splice(desde, 1);
    capas.splice(hasta, 0, capa);
    cambiar({ escala, dibujo: { ...dibujo, capas } });
  };

  /** Las piezas de la capa elegida y cuánto mide a lo largo, por su línea media. */
  const piezasDeLaElegida = capaElegida
    ? (terminaciones?.piezas ?? []).filter((p) => p.capa.id === capaElegida.id)
    : [];
  const largoDeLaCapa = piezasDeLaElegida.reduce(
    (t, p) => t + (p.s1 - p.s0) * (mpp ?? 0) * proporcionAlLargo(p),
    0
  );
  /** Los muros en corte, para el fondo de la planta chiquita. */
  const fondoDePlanta = useMemo(
    () => Array.from(franjas.values()).flatMap((fs) => fs.map((f) => f.puntos)),
    [franjas]
  );

  /**
   * Las puntas de los tramos de la capa elegida, para correrlas a lo largo de
   * su cara. Sólo donde termina el tramo, no donde lo corta otro muro.
   */
  const puntasDeLaCapa =
    herramienta === "seleccionar" && capaElegida
      ? (terminaciones?.piezas ?? [])
          .filter((p) => p.capa.id === capaElegida.id && p.cara.punta === null)
          .flatMap((p) => {
            const muro = dibujo.muros.find((m) => m.id === p.cara.muroId);
            const tramo = capaElegida.tramos[p.tramo];
            if (!muro || !tramo) return [];
            const largo = distancia(muro.a, muro.b);
            const [a, b, c, d] = p.puntos;
            return (["desde", "hasta"] as const)
              .filter((fin) => Math.abs((fin === "desde" ? p.s0 : p.s1) - tramo[fin] * largo) < 0.5)
              .map((fin) => {
                // En la punta, un poco hacia adentro del tramo: en un rincón
                // las puntas de los dos muros caen en el mismo lugar, y así
                // cada una se agarra sin tapar a la otra.
                const inicio = { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 };
                const final = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
                const [desde, hacia] = fin === "desde" ? [inicio, final] : [final, inicio];
                const largoDePieza = distancia(desde, hacia);
                const adentro = largoDePieza > 0 ? Math.min(12 * u, largoDePieza / 3) / largoDePieza : 0;
                return {
                  clave: `${p.tramo}-${fin}-${p.s0}`,
                  punto: {
                    x: desde.x + (hacia.x - desde.x) * adentro,
                    y: desde.y + (hacia.y - desde.y) * adentro,
                  },
                  capaId: capaElegida.id,
                  tramo: p.tramo,
                  fin,
                  cara: p.cara,
                };
              });
          })
      : [];

  /**
   * Tocar una pieza de capa: la elige, con su tramo; con Copiar, es tocar su
   * muro.
   */
  const tocarPiezaDeCapa = (e: React.PointerEvent, p: PiezaDeCapa) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    lienzo.current?.focus({ preventScroll: true });
    if (herramienta === "copiar") {
      const muro = dibujo.muros.find((m) => m.id === p.cara.muroId);
      if (muro) tocarMuroParaCopiar(muro);
      return;
    }
    setMuroDeOrigen(null);
    elegir({ tipo: "capa", id: p.capa.id, tramo: p.tramo });
  };

  /** Agarra la punta de un tramo de una capa para correrla. */
  const agarrarPuntaDeCapa = (
    e: React.PointerEvent,
    capaId: string,
    tramo: number,
    fin: "desde" | "hasta",
    cara: Cara
  ) => {
    lienzo.current?.focus({ preventScroll: true });
    setSeleccion({ tipo: "capa", id: capaId, tramo });
    agarrar(e, { tipo: "puntaDeCapa", capaId, tramo, fin, cara });
  };

  /** Saca de la capa elegida el tramo que se tocó. */
  const quitarTramo = () => {
    const tramo = seleccion?.tramo;
    if (!capaElegida || tramo === undefined) return;
    cambiarCapa(capaElegida.id, { tramos: capaElegida.tramos.filter((_, i) => i !== tramo) });
    setSeleccion({ tipo: "capa", id: capaElegida.id });
  };

  /** Si la obra tiene capas de las de antes: de los tipos, de los ambientes o de las caras. */
  const hayCapasDeAntes = useMemo(() => tieneCapasDeAntes(dibujo, mapaDeTipos), [dibujo, mapaDeTipos]);

  const pasarCapasDeLaObra = async () => {
    const si = await preguntar(
      "Las capas de los tipos de muro y de los ambientes pasan a dibujarse sobre las caras, en todas las plantas de la obra. Los tipos quedan sólo con el ladrillo.",
      "Pasar las capas"
    );
    if (!si) return;
    iniciarPaseDeCapas(async () => {
      const r = await pasarCapas();
      if (r.error) setError(r.error);
      // El dibujo cambió en la base: se lo vuelve a leer entero.
      else window.location.reload();
    });
  };

  /** La capa que saldría con un clic, para verla antes de ponerla. */
  const piezasDeLaPrevia = useMemo(() => {
    if (herramienta !== "capa" || !terminaciones) return [];
    const caras = terminaciones.caras;
    let tramos: TramoDeCapa[] = [];
    if (capaAMano) {
      const proximo = punteroDeCapa ? puntoEnCara(punteroDeCapa, caras, ALCANCE_ABERTURA * u) : null;
      tramos = tramosDePolilinea(proximo ? [...puntosDeCapa, proximo] : puntosDeCapa, dibujo.muros);
    } else if (punteroDeCapa) {
      const ambiente = dibujo.ambientes.find((a) => adentro(punteroDeCapa, a.puntos));
      tramos = tramosDeAmbiente(caras, ambiente?.id ?? null, dibujo.muros);
    }
    if (tramos.length === 0) return [];
    const previa: CapaDibujada = { id: "previa", ...moldeDeCapa, tramos };
    return piezasDeCapas(
      { ...dibujo, capas: [...dibujo.capas, previa] },
      caras,
      mpp,
      alturaDePlanta
    ).filter((p) => p.capa.id === "previa");
  }, [herramienta, terminaciones, capaAMano, punteroDeCapa, puntosDeCapa, dibujo, moldeDeCapa, mpp, alturaDePlanta, u]);
  // Elegir la buña es elegir su ambiente: el panel es el mismo —la buña se
  // pone en la caja del cielorraso— y lo único que cambia es cuál de los dos
  // anillos se agarra en el plano.
  const ambienteElegido =
    seleccion?.tipo === "ambiente" || seleccion?.tipo === "buna"
      ? dibujo.ambientes.find((a) => a.id === seleccion.id) ?? null
      : null;
  const bunaElegida = seleccion?.tipo === "buna" ? ambienteElegido : null;
  /** La buña del ambiente elegido, aparte para no perderla de vista adentro
   *  de los `onChange` del panel. */
  const bunaDelAmbiente = ambienteElegido?.buna ?? null;
  /** El modo cielorraso vale mientras haya un ambiente elegido: sin él no hay
   *  cielorraso que dibujar. */
  const enCielorraso = verCielorraso && ambienteElegido !== null;
  const contornoDelCielorraso = ambienteElegido ? contornoDeCielorraso(ambienteElegido) : [];

  const aberturaElegida =
    seleccion?.tipo === "abertura"
      ? dibujo.aberturas.find((a) => a.id === seleccion.id) ?? null
      : null;
  const cotasDeLaAberturaElegida = aberturaElegida ? tramoDeAbertura(aberturaElegida) : null;
  const cotasDeAberturaPrevia =
    herramienta === "abertura" && fantasma
      ? tramoDeAbertura({ ...fantasma, ancho: Number(moldes[tipoAbertura].ancho) || 0 })
      : null;
  // Las cuatro esquinas de la abertura elegida, sobre las dos caras de su
  // muro: de ahí se la agarra para alinearla.
  const muroDeLaElegida = aberturaElegida
    ? murosPorSuCuerpo.find((m) => m.id === aberturaElegida.muroId) ?? null
    : null;
  const formaDeLaElegida =
    aberturaElegida && muroDeLaElegida
      ? formaDeAbertura(muroDeLaElegida, aberturaElegida.t, aberturaElegida.ancho, mpp, u)
      : null;
  const grosorDeLaElegida = aberturaElegida
    ? cuerpos.get(aberturaElegida.muroId)?.grosor ?? 0
    : 0;

  /** De piso a techo en el muro de la abertura elegida: la suya o la de la planta. */
  const alturaDeSuMuro = aberturaElegida
    ? dibujo.muros.find((m) => m.id === aberturaElegida.muroId)?.altura ?? alturaDePlanta
    : 0;
  /** Cuántas hay de su tipo, ella incluida: cambian de medida juntas. */
  const delMismoTipo = aberturaElegida
    ? dibujo.aberturas.filter(
        (a) => a.tipo === aberturaElegida.tipo && a.nombre === aberturaElegida.nombre
      ).length
    : 0;
  const molde = moldes[tipoAbertura];
  const muroDelFantasma = fantasma
    ? murosPorSuCuerpo.find((m) => m.id === fantasma.muroId) ?? null
    : null;
  const formaDelFantasma =
    herramienta === "abertura" && fantasma && muroDelFantasma
      ? formaDeAbertura(muroDelFantasma, fantasma.t, Number(molde.ancho) || 0, mpp, u)
      : null;

  // Medir entra acá aunque no deje nada: marca puntos igual que las otras, con
  // el mismo imán y la misma escuadra, que es lo que la hace exacta.
  const dibujando =
    herramienta === "escala" ||
    herramienta === "muro" ||
    herramienta === "ambiente" ||
    herramienta === "medir" ||
    herramienta === "enderezar" ||
    herramienta === "viga" ||
    herramienta === "tabique" ||
    herramienta === "losa" ||
    herramienta === "cajon" ||
    herramienta === "banquina" ||
    herramienta === "escalera" ||
    claseDeHerramienta(herramienta) !== null ||
    trazandoHerreria;
  // La columna y el punto guía no trazan nada, pero su punto se marca con el
  // mismo imán: el guía se clava en la esquina exacta.
  const marcando =
    dibujando ||
    herramienta === "columna" ||
    herramienta === "base" ||
    herramienta === "centro" ||
    herramienta === "guia" ||
    herramienta === "espejo";
  // Las figuras sólo se dejan tocar con Seleccionar: dibujando, un clic sobre
  // un muro es un punto nuevo que se le pega, no una selección. Y sólo las del
  // modo en que se está: las del otro se ven, pero no se tocan.
  const enElPlano = herramienta === "seleccionar" && modo === "arquitectura";
  /** En el modo cielorraso el resto del plano no se toca: el clic es siempre
   *  para el cielorraso o su buña. */
  const tocable = enElPlano && !enCielorraso ? "auto" : "none";
  const tocableDelCielorraso = enElPlano ? "auto" : "none";
  const tocableDeEstructura =
    herramienta === "seleccionar" && modo === "estructura" ? "auto" : "none";
  const tocableDeVenta = herramienta === "seleccionar" && modo === "venta" ? "auto" : "none";

  // ---- La electricidad, para dibujar y para el panel ----
  const bocas = dibujo.electricidad.bocas;
  const posicionesDeLasBocas = posicionesDeBocas(bocas, cuerpos);
  /** Dónde caería la caja que se está por poner, si cae en algún muro. */
  const posicionDelFantasma = (() => {
    if (!moldeEnMuro || !fantasmaDeBoca) return null;
    const cuerpo = cuerpos.get(fantasmaDeBoca.muroId);
    return cuerpo ? puntoDeBoca(fantasmaDeBoca, cuerpo.ejeA, cuerpo.ejeB, cuerpo.grosor) : null;
  })();
  // Las cajas que caen en el mismo lugar del muro a distinta altura se
  // escalonan hacia afuera. La que se está por poner entra en la cuenta: se
  // ve dónde va a quedar antes del clic.
  const cajasParaEscalonar: CajaParaEscalonar[] = bocas.flatMap((b) => {
    const posicion = b.en === "muro" ? posicionesDeLasBocas.get(b.id) : undefined;
    return b.en === "muro" && posicion ? [{ id: b.id, muroId: b.muroId, lado: b.lado, altura: b.altura, posicion }] : [];
  });
  if (fantasmaDeBoca && posicionDelFantasma && moldeEnMuro) {
    cajasParaEscalonar.push({
      id: "fantasma",
      muroId: fantasmaDeBoca.muroId,
      lado: fantasmaDeBoca.lado,
      altura: moldeEnMuro.altura,
      posicion: posicionDelFantasma,
    });
  }
  const escalones = escalonesDeBocas(cajasParaEscalonar, u);
  /** Hasta dónde llegan los símbolos de una cara: las cotas van más afuera. */
  const escalonDeCara = (muroId: string, lado: 1 | -1) =>
    Math.max(0, ...cajasParaEscalonar.filter((c) => c.muroId === muroId && c.lado === lado).map((c) => escalones.get(c.id) ?? 0));
  const bocaElegida = seleccion?.tipo === "boca" ? bocas.find((b) => b.id === seleccion.id) ?? null : null;
  /**
   * Las cotas de una caja en muro: su eje sobre la cara y los dos bordes del
   * tramo libre de esa cara —las esquinas, los muros que llegan, los vanos
   * del mismo muro—. Sin escala no hay qué medir.
   */
  const cotasDeCaja = (caja: Pick<BocaEnMuro, "muroId" | "t" | "lado">) => {
    if (mpp === null) return null;
    const cuerpo = cuerpos.get(caja.muroId);
    if (!cuerpo) return null;
    const largoDelEje = distancia(cuerpo.ejeA, cuerpo.ejeB);
    const largo = distancia(cuerpo.a, cuerpo.b);
    if (!(largoDelEje > 0) || !(largo > 0)) return null;
    // Todo a lo largo del cuerpo estirado, desde su punta: es como mide
    // `tramoLibreDeCara`.
    const arranque = arranqueDe(cuerpo);
    const vanos = dibujo.aberturas
      .filter((ab) => ab.muroId === caja.muroId)
      .map((ab): [number, number] => {
        const centro = arranque + ab.t * largoDelEje;
        return [centro - ab.ancho / mpp / 2, centro + ab.ancho / mpp / 2];
      });
    const tramo = tramoLibreDeCara(dibujo.muros, cuerpos, caja.muroId, caja.lado, arranque + caja.t * largoDelEje, vanos, mpp);
    if (!tramo) return null;
    const { punto, normal } = puntoDeBoca(caja, cuerpo.ejeA, cuerpo.ejeB, cuerpo.grosor);
    const d = { x: (cuerpo.b.x - cuerpo.a.x) / largo, y: (cuerpo.b.y - cuerpo.a.y) / largo };
    const enLaCara = (k: number) => ({
      x: cuerpo.a.x + d.x * k + (normal.x * cuerpo.grosor) / 2,
      y: cuerpo.a.y + d.y * k + (normal.y * cuerpo.grosor) / 2,
    });
    /** La fracción del muro que deja la caja a `metros` de un borde. */
    const aDistancia = (borde: "a" | "b", metros: number) => {
      const k = borde === "a" ? tramo.desde + metros / mpp : tramo.hasta - metros / mpp;
      return Math.min(1, Math.max(0, (k - arranque) / largoDelEje));
    };
    return { caja: punto, a: enLaCara(tramo.desde), b: enLaCara(tramo.hasta), normal, aDistancia };
  };
  const cotasDeLaElegida =
    bocaElegida?.en === "muro" && modo === "electricidad" ? cotasDeCaja(bocaElegida) : null;
  const laRecienPuesta =
    moldeEnMuro ? bocas.find((b): b is BocaEnMuro => b.id === recienPuesta && b.en === "muro") ?? null : null;
  const cotasDeLaRecienPuesta = laRecienPuesta ? cotasDeCaja(laRecienPuesta) : null;
  const cotasDelFantasma = moldeEnMuro && fantasmaDeBoca ? cotasDeCaja(fantasmaDeBoca) : null;
  /** Con qué sale lo que va al techo con la herramienta elegida: el centro, o
   *  lo débil que no cae en un muro. Null si no va al techo. */
  const moldeEnTecho =
    herramienta === "centro"
      ? moldeDeCentro
      : herramienta === "debiles" && !fantasmaDeBoca && vaEn(moldeDeDebil.simbolo, "techo")
        ? moldeDeDebil
        : null;

  /** Las caras de todos los muros: hasta donde se acota un centro. */
  const carasDeMuros = [...bordes.values()].flatMap((b) => b.caras);
  /** El centro elegido, o el recién puesto con la herramienta, con sus cotas a
   *  las paredes; y las del que se está por poner, que sólo se miran. */
  const centroAcotado =
    modo === "electricidad" && mpp !== null
      ? bocaElegida?.en === "techo"
        ? bocaElegida
        : herramienta === "centro" || herramienta === "debiles"
          ? bocas.find((b): b is Centro => b.id === recienPuesta && b.en === "techo") ?? null
          : null
      : null;
  const cortesDelCentro = centroAcotado ? cortesDeCentro(centroAcotado.p, carasDeMuros) : [];
  const cortesDelFantasmaDeCentro =
    moldeEnTecho && cursor && mpp !== null ? cortesDeCentro(cursor.punto, carasDeMuros) : [];

  /** A qué altura queda un centro: el cielorraso suspendido de su ambiente, o el techo. */
  const alturaDeCentro = (p: Punto) => {
    const ambiente = dibujo.ambientes.find((a) => adentro(p, a.puntos));
    const techo = Number(altura);
    if (ambiente?.alturaCielorraso != null) {
      return `A ${formatMetros(ambiente.alturaCielorraso)}: el cielorraso suspendido de ${ambiente.nombre || "su ambiente"}.`;
    }
    return techo > 0 ? `A ${formatMetros(techo)}: el techo de la planta.` : "Al techo de la planta.";
  };

  const columnaElegida =
    seleccion?.tipo === "columna"
      ? estructura.columnas.find((c) => c.id === seleccion.id) ?? null
      : null;
  const vigaElegida =
    seleccion?.tipo === "viga" ? estructura.vigas.find((v) => v.id === seleccion.id) ?? null : null;
  const losaElegida =
    seleccion?.tipo === "losa" ? estructura.losas.find((l) => l.id === seleccion.id) ?? null : null;
  // A qué alturas va la losa de la planta, desde su piso terminado, para
  // mostrarlo: con el espesor de la primera que haya, o el que se va a usar.
  const espesorDeReferencia = estructura.losas[0]?.espesor ?? moldeDeLosa.espesor;
  const nivelesDeLaLosa = nivelesDeLosa(
    espesorDeReferencia,
    estructura.bajoNpt,
    alturaDePlanta,
    pisoAPiso
  );
  const medidaDeLaColumna = columnaElegida
    ? hormigon?.columnas.find((c) => c.id === columnaElegida.id) ?? null
    : null;

  // Las cotas del muro o de la columna elegidos a lo que tienen al lado: la
  // cara de otro muro, el lado de otra columna, una línea auxiliar. Se ven
  // mientras se lo arrastra, y escribiendo la medida se lo deja justo ahí.
  // Sólo contra lo que se ve: la columna oculta no se mide.
  const cotasDeLoElegido = ((): CotaAlLado[] => {
    if (mpp === null || herramienta !== "seleccionar") return [];
    const sinElegido = seleccion?.id;
    const lineas = [
      ...dibujo.muros.flatMap((m) => (m.id === sinElegido ? [] : bordes.get(m.id)?.caras ?? [])),
      ...(hayEstructura && ve("estructura") ? estructura.columnas : []).flatMap((c) =>
        c.id === sinElegido ? [] : ladosDe(huellas.get(c.id) ?? [])
      ),
      ...dibujo.auxiliares.map(rectaDeAuxiliar),
    ];
    if (muroElegido) {
      const cuerpo = cuerpos.get(muroElegido.id);
      const caras = bordes.get(muroElegido.id)?.caras ?? [];
      if (!cuerpo) return [];
      const centro = { x: (cuerpo.ejeA.x + cuerpo.ejeB.x) / 2, y: (cuerpo.ejeA.y + cuerpo.ejeB.y) / 2 };
      // A un cuarto del largo: en el medio está la cota de su largo.
      return cotasAlLado(caras, centro, lineas, 0.25, 0.005 / mpp);
    }
    if (columnaElegida && tocableDeEstructura === "auto") {
      const huella = huellas.get(columnaElegida.id) ?? [];
      if (huella.length === 0) return [];
      const centro = {
        x: huella.reduce((s, p) => s + p.x, 0) / huella.length,
        y: huella.reduce((s, p) => s + p.y, 0) / huella.length,
      };
      return cotasAlLado(ladosDe(huella), centro, lineas, 0.5, 0.005 / mpp);
    }
    return [];
  })();

  /** Corre lo elegido sobre la cota hasta que mida `metros`. */
  const llevarACota = (cota: CotaAlLado, metros: number) => {
    if (mpp === null) return;
    const k = cota.largo - metros / mpp;
    const dx = cota.normal.x * k;
    const dy = cota.normal.y * k;
    if (muroElegido) correrMuro(muroElegido, dx, dy);
    else if (columnaElegida) {
      cambiarPieza("columnas", columnaElegida.id, {
        p: { x: columnaElegida.p.x + dx, y: columnaElegida.p.y + dy },
      });
    }
  };
  // El contorno que se está editando: el de un ambiente o el de una losa. Se
  // corrigen igual —se arrastra un punto, se corre un lado, doble clic suma o
  // saca un punto—, así que comparten los mismos agarres.
  /** Cuánto suman las capas de piso del ambiente elegido: el paquete que va
   *  sobre la losa. */
  const paqueteDePiso = ambienteElegido
    ? ambienteElegido.piso.reduce((t, capa) => t + (capa.espesor ?? 0), 0)
    : 0;
  /** Si Propiedades no tiene nada que mostrar: ni algo elegido ni una
   *  herramienta con opciones. */
  const sinPropiedades =
    seleccion === null &&
    (herramienta === "seleccionar" || herramienta === "mover" || herramienta === "ambiente");
  const anilloElegido = bunaElegida ? anilloDeBuna(bunaElegida) : [];
  const contorno = bunaElegida && anilloElegido.length >= 3
    ? {
        de: "buna" as const,
        id: bunaElegida.id,
        puntos: anilloElegido.map((p) => ({ x: p.x, y: p.y })),
      }
    : // En el modo cielorraso lo que se agarra es su borde, no el del
      // ambiente, que ahí ni siquiera se deja tocar.
      enCielorraso && ambienteElegido
    ? { de: "cielorraso" as const, id: ambienteElegido.id, puntos: contornoDelCielorraso }
    : ambienteElegido
    ? { de: "ambiente" as const, id: ambienteElegido.id, puntos: ambienteElegido.puntos }
    : losaElegida
      ? { de: "losa" as const, id: losaElegida.id, puntos: losaElegida.puntos }
      : cajonElegido
        ? { de: "cajon" as const, id: cajonElegido.id, puntos: cajonElegido.puntos }
        : banquinaElegida
          ? { de: "banquina" as const, id: banquinaElegida.id, puntos: banquinaElegida.puntos }
          : superficieElegida
            ? { de: "superficie" as const, id: superficieElegida.id, puntos: superficieElegida.puntos }
            : null;

  /** De qué color van las agarraderas de lo que se está editando: la buña en
   *  el suyo, porque su anillo nace encima de otro contorno y hay que poder
   *  saber cuál de los dos se agarra. */
  const colorDelContorno = contorno?.de === "buna" ? BUNA : ACENTO;

  // Lo que saldría si se hiciera clic ahora: la columna en el punto marcado, o
  // la viga con su ancho hacia el lado que le toca.
  const cocheraFantasma =
    herramienta === "cochera" && cursor && mpp !== null
      ? ubicarCochera(cursor.punto, mpp, !!moldeDeSuperficie.acostada, verticesMenos(), lineasDeApoyo(), IMAN * u)
      : null;
  const copiaFantasma =
    herramienta === "repetir" && moldeDeSuperficie.copia && cursor
      ? ubicarCopia(moldeDeSuperficie.copia, cursor.punto, verticesMenos(), lineasDeApoyo(), IMAN * u)
      : null;
  /** Varias cosas elegidas, si es eso lo elegido. */
  const varios = seleccion?.tipo === "varios" ? seleccion : null;
  /**
   * Dónde caería la copia de lo elegido, o su reflejo sobre la línea que se
   * está marcando: el dibujo con lo elegido ya llevado, para verlo antes del
   * clic.
   */
  const fantasmaDeVarios = (() => {
    if (!varios || !cursor) return null;
    let movida: Movida | null = null;
    let piezas: Pieza[] = [];
    if (herramienta === "pegar" && varios.copia) {
      movida = movidaDeLaCopia(varios.copia, cursor.punto);
      piezas = varios.copia.piezas;
    } else if (herramienta === "espejo" && varios.eje?.a && !mismoPunto(varios.eje.a, cursor.punto)) {
      movida = espejoDelEje({ ...varios.eje, a: varios.eje.a }, cursor.punto);
      piezas = varios.piezas;
    }
    if (!movida) return null;
    return { piezas, dibujo: llevarPiezas(dibujo, piezas, movida, { copia: false, nuevoId: () => "" }).dibujo };
  })();
  /** La unidad con la que sale la próxima copia. */
  const unidadDeLaCopia = moldeDeSuperficie.copia
    ? siguienteUnidad(moldeDeSuperficie.copia.superficies[0]?.unidad ?? "", unidadesDeLaPlanta)
    : "";
  /** Su nombre va en la más grande: el depto, no el patio. */
  const rotuloDeLaCopia = copiaFantasma?.length
    ? centroDe(
        copiaFantasma.reduce((a, b) => (areaDeSuperficie(b, 1) > areaDeSuperficie(a, 1) ? b : a)).puntos
      )
    : null;
  const columnaFantasma =
    herramienta === "columna" && cursor && mpp !== null
      ? huellaDeColumna(
          {
            ...moldeDeColumna,
            id: "",
            nombre: "",
            p: cursor.punto,
            desde: null,
            arriba: null,
            altura: null,
            vistas: [],
          },
          mpp
        )
      : null;
  // Las de hormigón y las metálicas se miden distinto —m³ unas, metros las
  // otras— y van en apartados separados de Medidas.
  const columnasDeHormigon = hormigon?.columnas.filter((c) => c.material === "hormigon") ?? [];
  const columnasMetalicas = hormigon?.columnas.filter((c) => c.material === "metalica") ?? [];
  const vigasDeHormigon = hormigon?.vigas.filter((v) => v.material === "hormigon") ?? [];
  const vigasMetalicas = hormigon?.vigas.filter((v) => v.material === "metalica") ?? [];

  // La regla se ve sólo con su herramienta: el resto del tiempo es una línea
  // más encima del plano, y tapa la cota del muro que tenga debajo.
  const regla =
    herramienta !== "escala" ? null : reglaMarcada ?? (enCurso.length > 0 ? null : escala);
  const otrasPlantas = plantasDeObra.filter((p) => p.id !== planta.id);
  // La escala de cada otra planta que se le puede pasar a ésta, y si ya es la
  // misma (a una milésima: la cuenta de la densidad no da exacto).
  const escalasDeOtras = otrasPlantas.flatMap((otra) => {
    const heredada = escalaHeredada(otra, imagen);
    if (!heredada) return [];
    const suya = metrosPorPixel(heredada);
    const igual = mpp !== null && suya !== null && Math.abs(suya - mpp) / mpp < 0.001;
    return [{ id: otra.id, nombre: otra.nombre, escala: heredada, igual }];
  });
  const previo = enCurso[enCurso.length - 1];

  // El cuerpo del muro que saldría si se hiciera clic ahora: con una cara de
  // referencia hay que ver para qué lado crece antes de soltar el punto.
  const cuerpoEnCurso =
    herramienta === "muro" && previo && cursor && !mismoPunto(previo, cursor.punto)
      ? cuerpoDeMuro(
          {
            id: "",
            a: previo,
            b: cursor.punto,
            referencia,
            altura: null,
            ...(tipoDelMolde
              ? medidasDelMuro(tipoDelMolde)
              : { espesor, tarea: null, revestimiento: SIN_REVESTIMIENTO }),
            tipo: null,
            zocalo: { exterior: null, interior: null },
          },
          [],
          mpp,
          u
        )
      : null;
  const vigaEnCurso =
    (herramienta === "viga" || herramienta === "tabique") &&
    previo &&
    cursor &&
    mpp !== null &&
    !mismoPunto(previo, cursor.punto)
      ? huellaDeViga(
          herramienta === "tabique"
            ? { ancho: moldeDeTabique.ancho, referencia: moldeDeTabique.referencia, a: previo, b: cursor.punto }
            : { ...moldeDeViga, a: previo, b: cursor.punto },
          mpp
        )
      : null;

  // Las caras del muro elegido, una por clave: dos tramos que dan al mismo
  // lado sin ambiente comparten terminación y van en un solo renglón.
  const carasDelMuro =
    muroElegido && terminaciones
      ? juntarCaras(terminaciones.caras.filter((c) => c.muroId === muroElegido.id))
      : [];
  const caraAbierta = carasDelMuro.find((c) => c.clave === caraElegida) ?? null;
  const nombreDeAmbiente = (id: string | null) =>
    id === null
      ? "Sin ambiente"
      : dibujo.ambientes.find((a) => a.id === id)?.nombre || "Ambiente sin nombre";

  // Las caras de muro que dan al ambiente elegido, y cuáles llevan capas
  // propias —puestas desde el muro— en vez de las del ambiente. Se muestran
  // en su ficha: si no, "Paredes" aparece vacío con el baño entero revestido
  // y parece que no se cargó nada.
  const carasDelAmbiente =
    ambienteElegido && terminaciones
      ? juntarCaras(terminaciones.caras.filter((c) => c.ambienteId === ambienteElegido.id))
      : [];
  const carasConLasSuyas = carasDelAmbiente.filter((c) => c.propias);

  /**
   * Con qué arranca la terminación propia de un ambiente: las capas que hoy
   * le dan sus muros —las del lado de su tipo que da al ambiente—, para
   * cambiar sólo lo distinto. Sin muros con tipo, una capa vacía.
   */
  const capasDeLosMurosDe = (ambienteId: string): CapaDeMuro[] => {
    for (const cara of terminaciones?.caras ?? []) {
      if (cara.ambienteId !== ambienteId || cara.punta !== null) continue;
      const tipo = dibujo.muros.find((m) => m.id === cara.muroId)?.tipo;
      const delTipo = tipo ? mapaDeTipos.get(tipo) : undefined;
      if (delTipo) {
        const capas = delTipo[ladoDeCara(cara.lado, null)];
        if (capas.length > 0) return capas;
      }
    }
    return [{ ...CAPA_NUEVA }];
  };
  /** Si todas las que tienen las suyas tienen las mismas: se pueden pasar al
   *  ambiente sin perder nada. */
  const todasLasMismas =
    carasConLasSuyas.length > 0 &&
    carasConLasSuyas.every(
      (c) => firmaDeCapas(c.capas) === firmaDeCapas(carasConLasSuyas[0].capas)
    );

  /**
   * Pasa al ambiente las capas que sus caras llevan como propias, o se las
   * saca para que lleven las del ambiente. En los dos casos las caras dejan de
   * tener las suyas y la terminación queda en un solo lugar, la ficha del
   * ambiente, que es donde se le ajusta la altura a cada capa una sola vez.
   */
  const unificarParedes = (pasarAlAmbiente: boolean) => {
    if (!ambienteElegido || carasConLasSuyas.length === 0) return;
    const claves = new Set(carasConLasSuyas.map((c) => c.clave));
    const capas = carasConLasSuyas[0].capas.map(soloLaCapa);
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        ambientes: pasarAlAmbiente
          ? dibujo.ambientes.map((a) => (a.id === ambienteElegido.id ? { ...a, capas } : a))
          : dibujo.ambientes,
        caras: sinLasCaras((clave) => claves.has(clave)),
      },
    });
  };

  /** Los otros muros de su espesor que todavía no tienen tipo. */
  const sinTipoDelMismoEspesor = muroElegido
    ? dibujo.muros.filter(
        (m) =>
          m.id !== muroElegido.id &&
          (muroElegido.tipo ? m.tipo === null : m.tarea === null) &&
          Math.abs(m.espesor - muroElegido.espesor) < 1e-9
      )
    : [];
  const tipoDelElegido = muroElegido?.tipo ? mapaDeTipos.get(muroElegido.tipo) ?? null : null;
  const usosDelTipo = tipoDelElegido
    ? dibujo.muros.filter((m) => m.tipo === tipoDelElegido.id).length
    : 0;

  /**
   * El corte del muro elegido: su núcleo y, a cada lado, lo que lleva —las
   * capas de un tipo de antes contra el ladrillo, y encima las dibujadas en
   * alguna de sus caras, en el orden de la pila—, y a qué da cada lado.
   */
  const corteDelElegido = (() => {
    if (!muroElegido || mpp === null) return null;
    const delTipo = tipoDelElegido;
    const ladoDe = (lado: 1 | -1) => {
      const dibujadas = new Map<string, CapaDibujada>();
      for (const p of terminaciones?.piezas ?? []) {
        if (p.cara.muroId === muroElegido.id && p.cara.punta === null && p.cara.lado === lado) {
          dibujadas.set(p.capa.id, p.capa);
        }
      }
      const viejas = delTipo ? delTipo[lado === -1 ? "exterior" : "interior"] : [];
      return [
        ...viejas.map((c) => ({ id: undefined, tarea: c.tarea, espesor: c.espesor })),
        ...dibujadas.values(),
      ].map((c) => ({
        id: c.id,
        color: c.tarea ? colorDeCapa(c.tarea) : "#9a9a9a",
        espesor: c.espesor,
        nombre: c.tarea ? nombreDeCapa.get(c.tarea) ?? "?" : "Sin tarea",
      }));
    };
    const aQueDa = (lado: 1 | -1) => {
      const cara = carasDelMuro.find((c) => c.punta === null && c.lado === lado && c.ambienteId !== null);
      return cara ? nombreDeAmbiente(cara.ambienteId) : "Afuera";
    };
    const tareaDelNucleo = delTipo ? delTipo.nucleo.tarea : muroElegido.tarea;
    return {
      exterior: ladoDe(-1),
      interior: ladoDe(1),
      nucleo: {
        color: LADRILLO,
        espesor: delTipo ? delTipo.nucleo.espesor : muroElegido.espesor,
        nombre: tareaDelNucleo ? tipoPorId.get(tareaDelNucleo)?.nombre ?? "Ladrillo" : "Sin definir",
      },
      afuera: aQueDa(-1),
      adentro: aQueDa(1),
    };
  })();

  /**
   * Agrega una capa en una cara del muro elegido, de punta a punta, con lo del
   * molde de la herramienta Capa, y la elige para definirla. Va encima de lo
   * que ya tenga esa cara.
   */
  const agregarCapaAlLado = (lado: -1 | 1) => {
    if (!muroElegido) return;
    const rango = rangoDeLado(muroElegido.id, lado);
    if (!rango) return;
    const id = crypto.randomUUID();
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        capas: [
          ...dibujo.capas,
          {
            id,
            ...moldeDeCapa,
            tramos: [
              {
                muroId: muroElegido.id,
                cara: lado,
                desde: rango[0],
                hasta: rango[1],
              },
            ],
          },
        ],
      },
    });
    setMuroDeOrigen(muroElegido.id);
    setSeleccion({ tipo: "capa", id, tramo: 0 });
  };

  /** El largo de un muro por su línea marcada, en píxeles. */
  const largoDeMuro = (id: string) => {
    const m = dibujo.muros.find((x) => x.id === id);
    return m ? distancia(m.a, m.b) : 0;
  };

  /** Las capas dibujadas con espesor, como se ven en la planta —cortadas en
   *  los vanos—: entran en el contorno de los muros. */
  const formasDeCapas =
    mpp === null
      ? []
      : (terminaciones?.piezas ?? [])
          .filter((p) => p.capa.espesor > 0)
          .flatMap((p) => trozosEnPlanta(p, dibujo.aberturas, largoDeMuro(p.cara.muroId), mpp));

  /** Las piezas de capa que se dibujan: las de la planta y, encima, la que
   *  saldría con un clic. Nada si las capas están ocultas. */
  const piezasADibujar = ve("capas")
    ? [
        ...(terminaciones?.piezas ?? []).map((p) => ({ p, previa: false })),
        ...piezasDeLaPrevia.map((p) => ({ p, previa: true })),
      ]
    : [];

  /** Las capas dibujadas que lleva una cara del muro elegido, en orden. */
  const capasEnLaCara = (cara: Cara): CapaDibujada[] => {
    const ids = new Set(
      (terminaciones?.piezas ?? [])
        .filter((p) => p.cara.muroId === cara.muroId && (p.cara.punta ?? p.cara.lado) === (cara.punta ?? cara.lado))
        .filter((p) => p.cara.punta !== null || p.cara.ambienteId === cara.ambienteId)
        .map((p) => p.capa.id)
    );
    return dibujo.capas.filter((c) => ids.has(c.id));
  };

  /** Las capas dibujadas que lleva el muro elegido en alguna de sus caras. */
  const capasDelElegido = muroElegido
    ? dibujo.capas.filter((c) => c.tramos.some((tr) => tr.muroId === muroElegido.id))
    : [];

  /**
   * Le pone a una cara una capa —una que el muro ya lleva en otra cara, o una
   * nueva con lo del molde (`null`)—: un canto entero, o un lado de punta a
   * punta. Es como el revoque da la vuelta por la punta de un muro.
   */
  const ponerCapaEnCara = (capaId: string | null, cara: Cara) => {
    const largo = muroElegido ? distancia(muroElegido.a, muroElegido.b) : 0;
    if (!muroElegido || !(largo > 0)) return;
    const rango = cara.punta === null ? rangoDeLado(muroElegido.id, cara.lado) : ([0, 1] as const);
    if (!rango) return;
    const tramo: TramoDeCapa = {
      muroId: muroElegido.id,
      cara: cara.punta ?? cara.lado,
      desde: rango[0],
      hasta: rango[1],
    };
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        capas:
          capaId === null
            ? [...dibujo.capas, { id: crypto.randomUUID(), ...moldeDeCapa, tramos: [tramo] }]
            : dibujo.capas.map((c) =>
                c.id === capaId ? { ...c, tramos: juntar([...c.tramos, tramo]) } : c
              ),
      },
    });
  };

  /** Saca una capa de una cara del muro elegido; las demás caras quedan. */
  const quitarCapaDeCara = (capaId: string, cara: Cara) => {
    if (!muroElegido) return;
    const deLaCara = cara.punta ?? cara.lado;
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        capas: dibujo.capas
          .map((c) =>
            c.id === capaId
              ? {
                  ...c,
                  tramos: c.tramos.filter((tr) => !(tr.muroId === muroElegido.id && tr.cara === deLaCara)),
                }
              : c
          )
          .filter((c) => c.tramos.length > 0),
      },
    });
  };

  /**
   * Saca una capa de las caras de un muro y la deja en los demás. Si era el
   * único muro que la llevaba, la capa se va.
   */
  const quitarCapaDelMuro = (capaId: string, muroId: string) => {
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        capas: dibujo.capas
          .map((capa) =>
            capa.id === capaId
              ? { ...capa, tramos: capa.tramos.filter((tr) => tr.muroId !== muroId) }
              : capa
          )
          .filter((capa) => capa.tramos.length > 0),
      },
    });
  };

  /** Largo, mampostería sin vanos ni hormigón, y su volumen. */
  const medidasDelElegido = (() => {
    if (!muroElegido || mpp === null) return null;
    const alto = muroElegido.altura ?? alturaDePlanta;
    const prismas = prismasDeHormigon(estructura, mpp, alturaDePlanta, pisoAPiso);
    const { superficie } = mamposteriaDeMuro(muroElegido, dibujo.aberturas, prismas, mpp, alto, dibujo.muros);
    const espesor = tipoDelElegido ? tipoDelElegido.nucleo.espesor : muroElegido.espesor;
    return { largo: distancia(muroElegido.a, muroElegido.b) * mpp, superficie, volumen: superficie * espesor };
  })();

  /**
   * Lo que suman las capas dibujadas en cada canto del muro elegido —el
   * revoque de la punta suelta—, en metros: el muro terminado es así de más
   * largo que su línea.
   */
  const cantosDelElegido = (() => {
    const cantos = { a: 0, b: 0 };
    if (!muroElegido || mpp === null) return cantos;
    for (const p of terminaciones?.piezas ?? []) {
      if (p.cara.muroId !== muroElegido.id || p.cara.punta === null) continue;
      cantos[p.cara.punta] = Math.max(cantos[p.cara.punta], (p.n0 + p.grosor) * mpp);
    }
    return cantos;
  })();
  /** Lo que mide el muro elegido terminado: su línea más sus cantos. */
  const largoTerminado = medidasDelElegido
    ? medidasDelElegido.largo + cantosDelElegido.a + cantosDelElegido.b
    : null;

  /**
   * La punta del muro elegido que queda quieta al escribirle el largo: la
   * última que se tocó, o si no la que está unida a otro muro —la otra suele
   * ser la suelta—.
   */
  const puntaFijaDelElegido: "a" | "b" = (() => {
    if (!muroElegido) return "a";
    if (puntaFija?.id === muroElegido.id) return puntaFija.punta;
    const unida = (p: Punto) =>
      dibujo.muros.some((o) => o.id !== muroElegido.id && (mismoPunto(o.a, p) || mismoPunto(o.b, p)));
    return !unida(muroElegido.a) && unida(muroElegido.b) ? "b" : "a";
  })();

  /**
   * Le da al muro elegido el largo terminado que se escribe: la punta fija no
   * se mueve, y la otra va por la línea del muro hasta donde haga falta,
   * descontando el revoque de los cantos. Con las puntas unidas, lo que llega
   * a la punta que se mueve va con ella.
   */
  const darLargo = (total: number | null) => {
    if (!muroElegido || mpp === null || total === null) return;
    const marcado = total - cantosDelElegido.a - cantosDelElegido.b;
    if (!(marcado > 0.01)) return;
    const fija = puntaFijaDelElegido;
    const libre = fija === "a" ? "b" : "a";
    const desde = muroElegido[fija];
    const hasta = muroElegido[libre];
    const largo = distancia(desde, hasta);
    if (!(largo > 0)) return;
    const destino = {
      x: desde.x + ((hasta.x - desde.x) / largo) * (marcado / mpp),
      y: desde.y + ((hasta.y - desde.y) / largo) * (marcado / mpp),
    };
    const seMueve = (m: Muro, punta: "a" | "b") =>
      puntasJuntas ? mismoPunto(m[punta], hasta) : m.id === muroElegido.id && punta === libre;
    const muros = dibujo.muros.map((m) => ({
      ...m,
      a: seMueve(m, "a") ? destino : m.a,
      b: seMueve(m, "b") ? destino : m.b,
    }));
    cambiar({
      escala,
      dibujo: {
        ...dibujo,
        muros,
        aberturas: aberturasEnSuLugar(dibujo.aberturas, dibujo.muros, muros, mpp, u),
        electricidad: electricidadConMuros(dibujo, muros),
      },
    });
  };

  /** Si alguna punta del muro elegido es también la punta de otro. */
  const muroUnido =
    muroElegido !== null &&
    dibujo.muros.some(
      (otro) =>
        otro.id !== muroElegido.id &&
        [otro.a, otro.b].some(
          (p) => mismoPunto(p, muroElegido.a) || mismoPunto(p, muroElegido.b)
        )
    );

  const ambienteEscuadrado = ambienteElegido ? escuadrar(ambienteElegido.puntos) : null;
  /** Si escuadrarlo cambiaría algo: si no, el botón no tiene qué hacer. */
  const ambienteTorcido =
    ambienteElegido !== null &&
    ambienteEscuadrado !== null &&
    ambienteEscuadrado.some((p, i) => !mismoPunto(p, ambienteElegido.puntos[i]));

  return (
    <div style={marco}>
      {dialogoDeConfirmacion}

      {/* La barra de título (mesa técnica): adónde se vuelve, qué planta es,
          el 2D y el 3D como pestañas de documento, y lo de la planta entera. */}
      <div style={mesa.barraDeTitulo}>
        <Volver href={`/obras/${slug}/plantas`} aspecto={mesa.volverDeMesa}>
          Plantas
        </Volver>
        <span style={{ ...mesa.rutaDeMesa, flex: "0 1 auto", color: mesa.MESA.tinta, fontWeight: 600 }}>
          {nombre || "Planta sin nombre"}
        </span>
        <nav style={mesa.pestanasDeVista} aria-label="Vistas">
          <span style={mesa.pestanaDeVistaActiva} aria-current="page">
            <IconoHerramienta nombre="ambiente" size={14} />
            2D
          </span>
          {/* El edificio armado con lo guardado: por eso es un enlace a otra
              pantalla y no una vista de lo que se está dibujando. En el 3D,
              la pestaña 2D vuelve a esta planta. */}
          <Link
            href={`/obras/${slug}/plantas/3d?desde=${planta.id}`}
            title={sucio ? "El 3D muestra lo guardado: guardá antes para ver estos cambios" : "Ver en 3D"}
            style={mesa.pestanaDeVista}
          >
            <IconoEdificio />
            3D
          </Link>
        </nav>

        <div style={mesa.empuje} />

        {hayCapasDeAntes && (
          <button
            type="button"
            onClick={() => void pasarCapasDeLaObra()}
            disabled={sucio || pasandoCapas}
            title={sucio ? "Guardá antes de pasarlas" : undefined}
            style={mesa.botonDeMesa}
          >
            {pasandoCapas ? "Pasando..." : "Pasar capas al dibujo"}
          </button>
        )}
        <button
          type="button"
          onClick={deshacer}
          disabled={pasado.length === 0 && enCurso.length === 0}
          title="Deshacer (Ctrl+Z)"
          aria-label="Deshacer"
          style={pasado.length === 0 && enCurso.length === 0 ? mesa.iconoDeMesaQuieto : mesa.iconoDeMesa}
        >
          <IconoHerramienta nombre="deshacer" size={17} />
        </button>
        <button
          type="button"
          onClick={() => setVista(null)}
          title="Encuadrar el plano"
          aria-label="Encuadrar el plano"
          style={mesa.iconoDeMesa}
        >
          <IconoHerramienta nombre="encuadrar" size={17} />
        </button>
        <button
          type="button"
          onClick={guardarTodo}
          disabled={guardando || !sucio}
          style={guardando || !sucio ? mesa.botonPrincipalDeMesaQuieto : mesa.botonPrincipalDeMesa}
        >
          {guardando ? "Guardando..." : sucio ? "Guardar" : "Guardado"}
        </button>
      </div>

      {/* La barra de información: qué se dibuja, a qué nivel, y lo que ayuda
          a marcar y lo que se ve. */}
      <div style={mesa.barraDeInfo}>
        {/* Sin escala no hay estructura: una sección en metros no tiene
            tamaño en el plano. */}
        <div style={mesa.segmentado} role="group" aria-label="Disciplina">
          {MODOS.map((m) => {
            const sinEscala = m.valor !== "arquitectura" && mpp === null;
            return (
              <button
                key={m.valor}
                type="button"
                onClick={() => elegirModo(m.valor)}
                disabled={sinEscala}
                aria-pressed={modo === m.valor}
                title={sinEscala ? "Marcá la escala primero" : undefined}
                style={{
                  ...(modo === m.valor ? mesa.segmentoActivo : mesa.segmento),
                  ...(sinEscala ? { opacity: 0.45, cursor: "default" } : null),
                }}
              >
                <span
                  aria-hidden="true"
                  style={{ width: "7px", height: "7px", borderRadius: "2px", background: COLOR_DE_MODO[m.valor] }}
                />
                {m.nombre}
              </button>
            );
          })}
        </div>
        <div style={mesa.divisor} />
        {/* A qué nivel del edificio está la planta: es lo que ubica todo lo
            que se dibuja, y abre la definición de pisos de la obra. Sin
            definir se ve en el color de lo que falta: sin niveles no se puede
            armar el 3D. */}
        <button
          type="button"
          onClick={() => setDefiniendoPisos(true)}
          title="Definición de pisos: el nivel de cada piso de la obra"
          style={{
            ...(pisosDeLaPlanta.length === 0 ? mesa.botonDeMesaPendiente : mesa.botonDeMesa),
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {pisosDeLaPlanta.length === 0
            ? "NPT sin definir"
            : `NPT ${formatNiveles(pisosDeLaPlanta.map((p) => p.cota))}${
                pisosDeLaPlanta.length > 1 ? ` · ${pisosDeLaPlanta.length} pisos` : ""
              }`}
        </button>

        <div style={mesa.empuje} />

        {/* Las ayudas para marcar: son del trazo, no de lo que se selecciona. */}
        {(marcando || herramienta === "seleccionar") && (
          <>
            {dibujando && herramienta !== "enderezar" && (
              <label style={mesa.casillaDeMesa}>
                <input
                  type="checkbox"
                  checked={ortogonal}
                  onChange={(e) => setOrtogonal(e.target.checked)}
                  style={casillaAzul}
                />
                A escuadra
              </label>
            )}
            <label style={mesa.casillaDeMesa} title="Alinear con otras esquinas">
              <input
                type="checkbox"
                checked={conGuias}
                onChange={(e) => setConGuias(e.target.checked)}
                style={casillaAzul}
              />
              Guías
            </label>
          </>
        )}
        {dibujo.auxiliares.length > 0 && (
          <button
            type="button"
            onClick={() => cambiar({ escala, dibujo: { ...dibujo, auxiliares: [] } })}
            title="Borrar todas las líneas auxiliares de esta planta"
            style={{ ...mesa.botonDeMesa, color: AUXILIAR }}
          >
            Borrar auxiliares · {dibujo.auxiliares.length}
          </button>
        )}
        <div style={{ position: "relative" }}>
          <button
            type="button"
            onClick={() => setCapasAbiertas(!capasAbiertas)}
            aria-expanded={capasAbiertas}
            style={mesa.botonDeMesa}
          >
            <IconoHerramienta nombre="capa" size={14} />
            Capas
            {ocultas > 0 && <span style={{ color: mesa.MESA.acento }}>· {ocultas}</span>}
          </button>
          {capasAbiertas && (
            <div style={menuDeCapas}>
              {CAPAS_DE_VISTA.map((c) => (
                <label key={c.valor} style={ayuda}>
                  <input
                    type="checkbox"
                    checked={ve(c.valor)}
                    onChange={(e) => ponerCapaDeVista(c.valor, e.target.checked)}
                    style={casillaAzul}
                  />
                  {c.nombre}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && <p style={errorBox}>{error}</p>}

      <div style={cuerpo}>
        {/* A la izquierda, la caja de herramientas del modo en que se está:
            cada una con su nombre, en grupos. Qué hace la elegida lo dice la
            barra de estado, abajo. */}
        <div style={herramientas} role="toolbar" aria-label="Herramientas" aria-orientation="vertical">
          {herramientasEnGrupos(modo).map((g) => (
            <div key={g.nombre} style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
              <p style={mesa.grupoDeHerramientas}>{g.nombre}</p>
              {g.herramientas.map((h) => (
                <button
                  key={h.valor}
                  type="button"
                  aria-pressed={herramienta === h.valor}
                  onClick={() => elegirHerramienta(h.valor)}
                  style={herramienta === h.valor ? mesa.herramientaDeMesaActiva : mesa.herramientaDeMesa}
                >
                  <IconoHerramienta nombre={h.valor} size={16} />
                  {h.nombre}
                </button>
              ))}
            </div>
          ))}
          {/* El bote de pintura: se pinta en el 3D, tocando las paredes, los
              cielorrasos y los cajones. Va a lo guardado, como el 3D. */}
          {modo === "arquitectura" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
              <p style={mesa.grupoDeHerramientas}>En el 3D</p>
              <Link
                href={`/obras/${slug}/plantas/3d?desde=${planta.id}&modo=pintar`}
                title={sucio ? "Pintar en 3D: guardá antes, el 3D muestra lo guardado" : undefined}
                style={mesa.herramientaDeMesa}
              >
                <IconoHerramienta nombre="pintura" size={16} />
                Pintar en 3D
              </Link>
            </div>
          )}
        </div>

        <div
          ref={lienzo}
          tabIndex={0}
          style={{
            ...cajaLienzo,
            cursor:
              herramienta === "mover"
                ? "grab"
                : marcando || herramienta === "abertura" || herramienta === "herreria"
                  ? "crosshair"
                  : "default",
          }}
        >
          <svg
            ref={svg}
            width="100%"
            height="100%"
            viewBox={
              tamano
                ? `${v.x} ${v.y} ${tamano.w / v.k} ${tamano.h / v.k}`
                : `0 0 ${imagen.ancho} ${imagen.alto}`
            }
            onPointerDownCapture={(e) => {
              // Antes que las figuras: si el toque que elige algo viene con
              // Shift, lo suma a lo elegido (`elegir`).
              anotarShift(e.shiftKey && herramienta === "seleccionar");
            }}
            onPointerDown={alBajar}
            onPointerMove={alMover}
            onPointerUp={alSoltar}
            onPointerLeave={() => {
              setPunteroDeCapa(null);
              setCursor(null);
              setFantasma(null);
              setFantasmaDeBoca(null);
              setFantasmaDeModulo(null);
              setGuias([]);
            }}
            onDoubleClick={() => {
              if (herramienta === "ambiente") cerrarAmbiente(enCurso);
              else if (herramienta === "losa") cerrarLosa(enCurso);
              else if (herramienta === "cajon") cerrarCajon(enCurso);
              else if (herramienta === "banquina") cerrarBanquina(enCurso);
              else if (claseDeHerramienta(herramienta) !== null) void cerrarSuperficie(enCurso);
              else if (herramienta === "muro" || herramienta === "viga" || herramienta === "tabique" || herramienta === "herreria") setEnCurso([]);
              else if (herramienta === "capa" && capaAMano) terminarCapaAMano();
            }}
            onContextMenu={(e) => e.preventDefault()}
            style={{ display: "block", touchAction: "none", userSelect: "none" }}
          >
            {/* El rayado fino del hormigón, del mismo tamaño en la pantalla
                a cualquier zoom. */}
            <defs>
              <pattern
                id="rayado-de-hormigon"
                patternUnits="userSpaceOnUse"
                width={5 * u}
                height={5 * u}
                patternTransform="rotate(45)"
              >
                <line x1={0} y1={0} x2={0} y2={5 * u} stroke="#3a3a3a" strokeWidth={0.7 * u} />
              </pattern>
              {/* El de la banquina, más abierto y para el otro lado, del color
                  del ladrillo: es albañilería, no hormigón ni un cajón. */}
              <pattern
                id="rayado-de-banquina"
                patternUnits="userSpaceOnUse"
                width={7 * u}
                height={7 * u}
                patternTransform="rotate(-45)"
              >
                <line x1={0} y1={0} x2={0} y2={7 * u} stroke={BANQUINA} strokeWidth={1 * u} />
              </pattern>
            </defs>
            {/* Con las líneas del DWG dibujadas como vectores, la imagen sobra:
                se ve sólo si todavía no llegaron. Las plantas subidas antes de
                guardar los textos la dejan tenue, por sus textos. */}
            {ve("plano") && !fondoCad?.textos && (
              <image
                href={imagen.url}
                width={imagen.ancho}
                height={imagen.alto}
                preserveAspectRatio="none"
                style={{ pointerEvents: "none", opacity: fondoCad ? 0.35 : 1 }}
              />
            )}
            {ve("plano") && dibujoDelFondo}

            {/* De dónde se agarran las líneas auxiliares para correrlas: debajo
                de todo, así lo dibujado que pasa por encima se sigue tocando.
                Doble clic la borra. */}
            {herramienta === "seleccionar" &&
              dibujo.auxiliares.map((l) => {
                const r = rectaDeAuxiliar(l);
                return (
                  <line
                    key={l.id}
                    x1={r.a.x}
                    y1={r.a.y}
                    x2={r.b.x}
                    y2={r.b.y}
                    stroke="transparent"
                    strokeWidth={10 * u}
                    style={{ cursor: l.horizontal ? "row-resize" : "col-resize", pointerEvents: "stroke" }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      if (esDobleToque(`auxiliar-${l.id}`, e.timeStamp)) {
                        e.stopPropagation();
                        cambiar({
                          escala,
                          dibujo: { ...dibujo, auxiliares: dibujo.auxiliares.filter((o) => o.id !== l.id) },
                        });
                        return;
                      }
                      agarrarAuxiliar(e, l.horizontal, l.id);
                    }}
                  />
                );
              })}

            {/* La arquitectura. En el modo de estructura queda de fondo: se ve,
                porque la estructura se dibuja mirándola, pero no se toca. */}
            <g opacity={modo === "arquitectura" ? 1 : modo === "estructura" ? 0.4 : 0.6}>
              {ve("ambientes") && dibujo.ambientes.map((a, i) => {
                const elegido = ambienteElegido?.id === a.id;
                const color = COLORES[i % COLORES.length];
                const centro = centroDe(a.puntos);
                return (
                  <g key={a.id}>
                    <polygon
                      points={a.puntos.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill={PASTELES[i % PASTELES.length]}
                      fillOpacity={elegido ? 0.95 : 0.7}
                      stroke={elegido ? color : "none"}
                      strokeWidth={2 * u}
                      style={{ pointerEvents: herramienta === "copiar" ? "auto" : tocable }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        lienzo.current?.focus({ preventScroll: true });
                        if (herramienta === "copiar") tocarAmbienteParaCopiar(a);
                        else elegir({ tipo: "ambiente", id: a.id });
                      }}
                    />
                    <text
                      x={centro.x}
                      y={centro.y}
                      textAnchor="middle"
                      fontSize={12 * u}
                      fontWeight={600}
                      fill="#111111"
                      stroke="#ffffff"
                      strokeWidth={3 * u}
                      paintOrder="stroke"
                      style={{ pointerEvents: "none" }}
                    >
                      {a.nombre || "Sin nombre"}
                      {mpp !== null && (
                        <tspan x={centro.x} dy={14 * u} fontWeight={400}>
                          {formatM2(areaDe(a.puntos) * mpp * mpp)}
                        </tspan>
                      )}
                    </text>
                  </g>
                );
              })}

              {/* Las banquinas, rayadas: apoyan en el piso, así que van antes
                  que los cajones, que cuelgan del techo y se leen encima. */}
              {ve("banquinas") && dibujo.banquinas.map((b) => {
                const elegida = banquinaElegida?.id === b.id;
                return (
                  <g key={b.id}>
                    <polygon
                      points={b.puntos.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="url(#rayado-de-banquina)"
                      fillOpacity={elegida ? 1 : 0.75}
                      stroke={elegida ? ACENTO : BANQUINA}
                      strokeWidth={(elegida ? 2 : 1.3) * u}
                      style={{ pointerEvents: tocable }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        lienzo.current?.focus({ preventScroll: true });
                        elegir({ tipo: "banquina", id: b.id });
                      }}
                    />
                    {/* Los lados revestidos, con un trazo grueso: se ve de
                        lejos qué frente lleva cerámico. */}
                    {(b.revestimiento?.lados ?? []).map((i) => {
                      const p = b.puntos[i];
                      const q = b.puntos[(i + 1) % b.puntos.length];
                      if (!p || !q) return null;
                      return (
                        <line
                          key={`revestido-${i}`}
                          x1={p.x}
                          y1={p.y}
                          x2={q.x}
                          y2={q.y}
                          stroke={REVESTIMIENTO_DE_BANQUINA}
                          strokeWidth={4 * u}
                          strokeLinecap="round"
                          style={{ pointerEvents: "none" }}
                        />
                      );
                    })}
                  </g>
                );
              })}

              {/* La herrería: cada baranda con sus postes, cortada donde va una
                  puerta o un portón, que se dibujan con sus hojas y su barrido. */}
              {ve("herreria") && herreria.tramos.map((tramo) => {
                const largo = distancia(tramo.a, tramo.b);
                const elegido = tramoElegido?.id === tramo.id;
                const color = elegido ? ACENTO : HERRERIA;
                const huecos = herreria.modulos
                  .filter((m) => m.tramoId === tramo.id)
                  .map((m) => intervaloDeModulo(m, tiposDeHerreria.get(m.tipo)?.ancho ?? 0, largo, mpp))
                  .sort((x, y) => x[0] - y[0]);
                const piezas: [number, number][] = [];
                let desde = 0;
                for (const [d, h] of huecos) {
                  if (d > desde) piezas.push([desde, d]);
                  desde = Math.max(desde, h);
                }
                if (desde < 1) piezas.push([desde, 1]);
                // Un poste cada 1,20 m, más o menos, y en las puntas.
                const cuantos = mpp !== null ? Math.max(1, Math.round((largo * mpp) / 1.2)) : 1;
                const postes = Array.from({ length: cuantos + 1 }, (_, i) => i / cuantos).filter(
                  (t) => !huecos.some(([d, h]) => t > d + 1e-6 && t < h - 1e-6)
                );
                return (
                  <g key={tramo.id}>
                    <line
                      x1={tramo.a.x}
                      y1={tramo.a.y}
                      x2={tramo.b.x}
                      y2={tramo.b.y}
                      stroke="transparent"
                      strokeWidth={12 * u}
                      style={{ pointerEvents: tocable }}
                      onPointerDown={(e) => tocarHerreria(e, { tipo: "herreria", id: tramo.id })}
                    />
                    {piezas.map(([d, h], i) => {
                      const p = enTramo(tramo, d);
                      const q = enTramo(tramo, h);
                      return (
                        <line
                          key={i}
                          x1={p.x}
                          y1={p.y}
                          x2={q.x}
                          y2={q.y}
                          stroke={color}
                          strokeWidth={(elegido ? 2.6 : 2) * u}
                          style={{ pointerEvents: "none" }}
                        />
                      );
                    })}
                    {postes.map((t) => {
                      const p = enTramo(tramo, t);
                      return <rect key={t} x={p.x - 2.2 * u} y={p.y - 2.2 * u} width={4.4 * u} height={4.4 * u} fill={color} style={{ pointerEvents: "none" }} />;
                    })}
                  </g>
                );
              })}
              {ve("herreria") &&
                herreria.modulos.map((m) => {
                  const tramo = herreria.tramos.find((t) => t.id === m.tramoId);
                  const tipo = tiposDeHerreria.get(m.tipo);
                  if (!tramo || !tipo) return null;
                  const color = moduloElegido?.id === m.id ? ACENTO : HERRERIA;
                  return (
                    <g
                      key={m.id}
                      style={{ pointerEvents: tocable }}
                      onPointerDown={(e) => tocarHerreria(e, { tipo: "modulo", id: m.id })}
                    >
                      <HojasDeHerreria hojas={hojasEnPlanta(tramo, m, tipo.clase, tipo.ancho ?? 0, mpp)} color={color} u={u} />
                    </g>
                  );
                })}
              {/* Dónde caería la puerta o el portón si se hiciera clic ahora. */}
              {ve("herreria") &&
                herramienta === "herreria" &&
                moldeDeHerreria.clase !== "baranda" &&
                fantasmaDeModulo &&
                (() => {
                  const tramo = herreria.tramos.find((t) => t.id === fantasmaDeModulo.tramoId);
                  const clase = moldeDeHerreria.clase;
                  const ancho = tipoDelMoldeDeHerreria(clase)?.ancho ?? TIPO_INICIAL[clase].ancho ?? 0;
                  if (!tramo) return null;
                  return (
                    <g opacity={0.6} style={{ pointerEvents: "none" }}>
                      <HojasDeHerreria
                        hojas={hojasEnPlanta(tramo, { ...fantasmaDeModulo, mano: "derecha" }, clase, ancho, mpp)}
                        color={ACENTO}
                        u={u}
                      />
                    </g>
                  );
                })()}

              {/* Los cajones de cielorraso, punteados como en un plano. */}
              {ve("cajones") && dibujo.cajones.map((c) => {
                const elegido = cajonElegido?.id === c.id;
                return (
                  <polygon
                    key={c.id}
                    points={c.puntos.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill={elegido ? ACENTO : "#6b6b6b"}
                    fillOpacity={elegido ? 0.18 : 0.08}
                    stroke={elegido ? ACENTO : "#333333"}
                    strokeWidth={(elegido ? 2 : 1.3) * u}
                    strokeDasharray={`${6 * u} ${4 * u}`}
                    style={{ pointerEvents: tocable }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      lienzo.current?.focus({ preventScroll: true });
                      elegir({ tipo: "cajon", id: c.id });
                    }}
                  />
                );
              })}

              {/* Las capas de todos los muros van primero y los ladrillos
                  encima: en una esquina el ladrillo de un muro corta las capas
                  del otro, el revoque de afuera da la vuelta y el de adentro
                  se interrumpe donde llega el otro muro. */}
              {/* Cada pasada va en un grupo con su transparencia: donde dos
                  muros se pisan en la esquina el color no se oscurece, y la L
                  se lee pareja. */}
              {/* Los muros en corte, como en un plano: blancos, con el contorno
                  de afuera grueso. Primero cada pieza —ladrillo, capas de antes
                  y capas dibujadas— con un trazo grueso, y encima todas llenas
                  de blanco: de cada trazo queda sólo la mitad de afuera del
                  conjunto, así dos muros que se tocan se leen como uno. Después,
                  las líneas finas entre el ladrillo y sus capas. */}
              {ve("muros") && (
                <g style={{ pointerEvents: "none" }}>
                  {(["trazo", "relleno"] as const).map((pasada) => (
                    <g key={pasada}>
                      {[...fondoDePlanta, ...(ve("capas") ? formasDeCapas : [])].map((puntos, k) => (
                        <polygon
                          key={k}
                          points={puntos.map((p) => `${p.x},${p.y}`).join(" ")}
                          fill={pasada === "relleno" ? "#ffffff" : "none"}
                          // El relleno lleva un trazo blanco finito: donde dos
                          // piezas se tocan —la diagonal de una esquina— el
                          // borde suavizado de cada una dejaba ver el trazo
                          // negro de abajo como una raya gris. El negro es más
                          // ancho lo mismo, y de afuera se ve igual que antes.
                          stroke={pasada === "trazo" ? "#1f1f1f" : "#ffffff"}
                          strokeWidth={(pasada === "trazo" ? 4 : 1) * u}
                          strokeLinejoin="miter"
                        />
                      ))}
                    </g>
                  ))}
                  {dibujo.muros.map((m) =>
                    (franjas.get(m.id) ?? []).map((f, k) => {
                      const elegido = muroElegido?.id === m.id;
                      const nucleo = f.clase === "nucleo";
                      // El ladrillo no lleva línea propia —la juntura entre dos
                      // muros no se dibuja—: sólo se tiñe el elegido o el
                      // encimado. Las capas de antes, su línea fina.
                      if (nucleo && !elegido && !encimados.has(m.id)) return null;
                      if (!nucleo && !elegido) {
                        const lados = lineasDeCapas.get(`${m.id}-${k}`) ?? [];
                        if (lados.length === 0) return null;
                        return (
                          <path
                            key={`${m.id}-${f.clase}-${k}`}
                            d={lados.map(([a, b]) => `M${a.x},${a.y}L${b.x},${b.y}`).join("")}
                            fill="none"
                            stroke="#7a7a7a"
                            strokeWidth={0.6 * u}
                          />
                        );
                      }
                      return (
                        <polygon
                          key={`${m.id}-${f.clase}-${k}`}
                          points={f.puntos.map((p) => `${p.x},${p.y}`).join(" ")}
                          fill={nucleo ? (elegido ? "#fbd9c5" : "#fecaca") : elegido ? "#fdeee5" : "none"}
                          stroke={elegido ? ACENTO : "#7a7a7a"}
                          strokeWidth={(elegido ? 1.2 : 0.6) * u}
                        />
                      );
                    })
                  )}
                </g>
              )}

              {dibujo.muros.map((m) => {
                const cuerpo = cuerpos.get(m.id);
                if (!cuerpo || !ve("muros")) return null;
                const elegido = muroElegido?.id === m.id;
                const grosor = cuerpo.grosor;
                const largoEnPantalla = distancia(m.a, m.b) * v.k;
                return (
                  <g key={m.id}>
                    {/* El muro en corte: el núcleo con el color de siempre y
                        cada capa de los lados como una franja más clara, con
                        su espesor. Sin capas, el núcleo es todo el muro. Sin
                        remate en las puntas: el cuerpo ya viene estirado lo
                        justo en cada esquina (`cuerpoDeMuro`). */}
                    {/* La línea que se marcó, cuando no es el eje: es la que
                        mide y la que tiene los puntos para mover. */}
                    {elegido && m.referencia !== "centro" && (
                      <line
                        x1={m.a.x}
                        y1={m.a.y}
                        x2={m.b.x}
                        y2={m.b.y}
                        stroke="#ffffff"
                        strokeWidth={1.5 * u}
                        strokeDasharray={`${5 * u} ${3 * u}`}
                        style={{ pointerEvents: "none" }}
                      />
                    )}
                    {/* Lo que se toca: más ancho que el trazo, para que un muro
                        fino no pida puntería. */}
                    <line
                      x1={cuerpo.a.x}
                      y1={cuerpo.a.y}
                      x2={cuerpo.b.x}
                      y2={cuerpo.b.y}
                      stroke="transparent"
                      strokeWidth={Math.max(grosor, 14 * u)}
                      style={{
                        pointerEvents:
                          tocable === "auto" || herramienta === "copiar" ? "stroke" : "none",
                      }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        lienzo.current?.focus({ preventScroll: true });
                        if (herramienta === "copiar") {
                          tocarMuroParaCopiar(m);
                          return;
                        }
                        elegir({ tipo: "muro", id: m.id });
                        // Doble clic: el muro se parte ahí.
                        if (esDobleToque(`muro-${m.id}`, e.timeStamp)) partirMuro(m, aPlano(e));
                      }}
                    />
                    {mpp !== null && ve("cotas") && !elegido && largoEnPantalla > 70 && (
                      <Cota a={cuerpo.ejeA} b={cuerpo.ejeB} u={u} separacion={grosor / 2 + 9 * u}>
                        {formatMetros(distancia(m.a, m.b) * mpp)}
                      </Cota>
                    )}
                    {mpp !== null && elegido && (
                      <CotaDeMuro
                        key={m.id}
                        muro={m}
                        cuerpo={cuerpo}
                        mpp={mpp}
                        u={u}
                        cantos={cantosDelElegido}
                        alCambiar={darLargo}
                      />
                    )}
                  </g>
                );
              })}

              {/* Las capas dibujadas, pegadas a las caras: cada una con el
                  color de su tarea; la que no tiene espesor —una pintura—,
                  como una línea. Encima, la que saldría con un clic. */}
              {piezasADibujar.map(({ p, previa }, i) => {
                const elegida = capaElegida?.id === p.capa.id;
                const color = elegida ? ACENTO : p.capa.tarea ? colorDeCapa(p.capa.tarea) : "#9a9a9a";
                const [a, b, c, d] = p.puntos;
                const medio = (x: Punto, y: Punto) => ({ x: (x.x + y.x) / 2, y: (x.y + y.y) / 2 });
                const desde = medio(a, d);
                const hasta = medio(b, c);
                return (
                  <g key={`${p.capa.id}-${i}`} opacity={previa ? 0.55 : 1}>
                    {/* Cortada en los vanos que la cruzan a su altura: en la
                        planta una puerta abre el revoque, aunque arriba de
                        ella el dintel se compute. */}
                    {(mpp === null
                      ? [p.capa.espesor > 0 ? p.puntos : [a, b]]
                      : trozosEnPlanta(p, dibujo.aberturas, largoDeMuro(p.cara.muroId), mpp)
                    ).map((trozo, k) =>
                      p.capa.espesor > 0 ? (
                        <polygon
                          key={k}
                          points={trozo.map((q) => `${q.x},${q.y}`).join(" ")}
                          fill={elegida || previa ? color : "#ffffff"}
                          stroke={elegida ? "#111111" : "#7a7a7a"}
                          strokeWidth={(elegida ? (seleccion?.tramo === p.tramo ? 2.5 : 1) : 0.6) * u}
                          style={{ pointerEvents: "none" }}
                        />
                      ) : (
                        <line
                          key={k}
                          x1={trozo[0].x}
                          y1={trozo[0].y}
                          x2={trozo[1].x}
                          y2={trozo[1].y}
                          stroke={color}
                          strokeWidth={2 * u}
                          style={{ pointerEvents: "none" }}
                        />
                      )
                    )}
                    {!previa && (
                      <line
                        x1={desde.x}
                        y1={desde.y}
                        x2={hasta.x}
                        y2={hasta.y}
                        stroke="transparent"
                        strokeWidth={Math.max(p.grosor, 12 * u)}
                        style={{
                          pointerEvents: tocable === "auto" || herramienta === "copiar" ? "stroke" : "none",
                        }}
                        onPointerDown={(e) => tocarPiezaDeCapa(e, p)}
                      />
                    )}
                  </g>
                );
              })}
              {/* Las puntas de los tramos de la capa elegida: se arrastran a lo
                  largo de la cara. Sólo donde termina el tramo, no donde lo
                  corta otro muro. */}
              {puntasDeLaCapa.map((h) => (
                <circle
                  key={h.clave}
                  cx={h.punto.x}
                  cy={h.punto.y}
                  r={5 * u}
                  fill="#ffffff"
                  stroke={ACENTO}
                  strokeWidth={2 * u}
                  style={{ cursor: "grab" }}
                  onPointerDown={(e) => agarrarPuntaDeCapa(e, h.capaId, h.tramo, h.fin, h.cara)}
                />
              ))}

              {/* Los puntos ya marcados de la capa a mano. */}
              {herramienta === "capa" &&
                puntosDeCapa.map((q, i) => (
                  <circle
                    key={i}
                    cx={q.punto.x}
                    cy={q.punto.y}
                    r={3.5 * u}
                    fill={ACENTO}
                    style={{ pointerEvents: "none" }}
                  />
                ))}

              {/* Esquina: el primer muro, esperando el segundo. */}
              {herramienta === "esquina" &&
                primeroDeEsquina &&
                (() => {
                  // En la estructura, la viga elegida: su huella.
                  const huella = modo === "estructura" ? huellas.get(primeroDeEsquina) : undefined;
                  if (huella) {
                    return (
                      <polygon
                        points={huella.map((q) => `${q.x},${q.y}`).join(" ")}
                        fill={ACENTO}
                        fillOpacity={0.55}
                        style={{ pointerEvents: "none" }}
                      />
                    );
                  }
                  const cuerpo = cuerpos.get(primeroDeEsquina);
                  return cuerpo ? (
                    <line
                      x1={cuerpo.a.x}
                      y1={cuerpo.a.y}
                      x2={cuerpo.b.x}
                      y2={cuerpo.b.y}
                      stroke={ACENTO}
                      strokeOpacity={0.55}
                      strokeWidth={cuerpo.grosor}
                      strokeLinecap="butt"
                      style={{ pointerEvents: "none" }}
                    />
                  ) : null;
                })()}

              {/* Cortar: las líneas por donde se puede partir el muro —las
                  caras de los muros que llegan a él—, y en rojo lleno la que
                  se usaría con un clic. */}
              {herramienta === "cortar" &&
                corte &&
                (() => {
                  const cuerpo = cuerpos.get(corte.muroId);
                  if (!cuerpo) return null;
                  const largo = distancia(cuerpo.ejeA, cuerpo.ejeB);
                  if (!(largo > 0)) return null;
                  const nx = -(cuerpo.ejeB.y - cuerpo.ejeA.y) / largo;
                  const ny = (cuerpo.ejeB.x - cuerpo.ejeA.x) / largo;
                  const medio = cuerpo.grosor / 2 + 10 * u;
                  const linea = (t: number, activa: boolean) => {
                    const c = {
                      x: cuerpo.ejeA.x + (cuerpo.ejeB.x - cuerpo.ejeA.x) * t,
                      y: cuerpo.ejeA.y + (cuerpo.ejeB.y - cuerpo.ejeA.y) * t,
                    };
                    return (
                      <line
                        key={(activa ? "a" : "p") + t}
                        x1={c.x - nx * medio}
                        y1={c.y - ny * medio}
                        x2={c.x + nx * medio}
                        y2={c.y + ny * medio}
                        stroke={ui.ROJO}
                        strokeWidth={(activa ? 2 : 1) * u}
                        strokeDasharray={activa ? undefined : `${4 * u} ${3 * u}`}
                        style={{ pointerEvents: "none" }}
                      />
                    );
                  };
                  return (
                    <g>
                      {corte.posibles.map((t) => linea(t, false))}
                      {linea(corte.t, true)}
                    </g>
                  );
                })()}

              {ve("aberturas") && dibujo.aberturas.map((ab) => {
                const muro = murosPorSuCuerpo.find((m) => m.id === ab.muroId);
                if (!muro) return null;
                const forma = formaDeAbertura(muro, ab.t, ab.ancho, mpp, u);
                const elegida = aberturaElegida?.id === ab.id;
                const color = COLOR_ABERTURA[ab.tipo];
                return (
                  <g key={ab.id}>
                    {/* Blanca encima del muro: un vano es un hueco en la pared.
                        La puerta, sin borde: la cierran sus marcos. */}
                    <polygon
                      points={forma.puntos}
                      fill="#ffffff"
                      stroke={elegida ? ACENTO : ab.tipo === "puerta" ? "none" : color}
                      strokeWidth={(elegida ? 2.5 : 1.5) * u}
                      style={{
                        pointerEvents: herramienta === "copiar" ? "auto" : tocable,
                        cursor: herramienta === "seleccionar" ? "move" : herramienta === "copiar" ? "copy" : undefined,
                      }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        lienzo.current?.focus({ preventScroll: true });
                        if (herramienta === "copiar") {
                          e.stopPropagation();
                          tocarAberturaParaCopiar(ab);
                          return;
                        }
                        elegir({ tipo: "abertura", id: ab.id });
                        agarrar(e, { tipo: "abertura", id: ab.id });
                      }}
                    />
                    {ab.tipo === "puerta" &&
                      (() => {
                        const puerta = puertaEnPlanta(forma, ab.mano ?? "derecha", ab.lado, mpp, u, ab.marco);
                        const trazo = elegida ? ACENTO : "#1f1f1f";
                        return (
                          <g style={{ pointerEvents: "none" }}>
                            {/* Donde termina el muro, de cara a cara: como el
                                contorno de los muros. */}
                            {puerta.jambas.map((j, k) => (
                              <polyline key={`j${k}`} points={j} fill="none" stroke="#1f1f1f" strokeWidth={1.5 * u} />
                            ))}
                            {puerta.marcos.map((m, k) => (
                              <polygon key={k} points={m} fill="#ffffff" stroke={trazo} strokeWidth={0.9 * u} />
                            ))}
                            <polygon points={puerta.hoja} fill="#ffffff" stroke={trazo} strokeWidth={0.9 * u} />
                            <path d={puerta.arco} fill="none" stroke={trazo} strokeWidth={0.7 * u} />
                          </g>
                        );
                      })()}
                    {/* Del lado contrario a la cota del muro, para no pisarla. */}
                    <Cota
                      a={forma.a}
                      b={forma.b}
                      u={u}
                      separacion={forma.medioGrosor + 5 * u}
                      color={color}
                      lado={-1}
                    >
                      {ab.nombre || NOMBRE_TIPO[ab.tipo]}
                    </Cota>
                  </g>
                );
              })}
            </g>

            {/* La estructura. En el modo de arquitectura se ve atenuada, sin
                nombres, y no se toca. Las losas van abajo, las vigas encima y
                las columnas arriba de todo: es el orden en que se tapan. */}
            {mpp !== null && hayEstructura && ve("estructura") && (
              <g opacity={modo === "estructura" ? 1 : modo === "electricidad" || modo === "venta" ? 0.35 : 0.7}>
                {estructura.losas.map((l) => {
                  const elegida = losaElegida?.id === l.id;
                  const centro = centroDe(l.puntos);
                  return (
                    <g key={l.id}>
                      <polygon
                        points={enPuntos(l.puntos)}
                        fill={HORMIGON}
                        fillOpacity={elegida ? 0.2 : 0.04}
                        stroke={elegida ? ACENTO : HORMIGON}
                        strokeWidth={(elegida ? 2.5 : 1.5) * u}
                        strokeDasharray={`${8 * u} ${4 * u}`}
                        style={{ pointerEvents: tocableDeEstructura }}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          e.stopPropagation();
                          lienzo.current?.focus({ preventScroll: true });
                          elegir({ tipo: "losa", id: l.id });
                        }}
                      />
                      {modo === "estructura" && (
                        // Más abajo que el centro: ahí va el nombre del
                        // ambiente que casi siempre tiene debajo.
                        <text
                          x={centro.x}
                          y={centro.y + 34 * u}
                          textAnchor="middle"
                          fontSize={12 * u}
                          fontWeight={600}
                          fill={HORMIGON}
                          stroke="#ffffff"
                          strokeWidth={3 * u}
                          paintOrder="stroke"
                          style={{ pointerEvents: "none" }}
                        >
                          {l.nombre || "Losa"}
                          <tspan x={centro.x} dy={14 * u} fontWeight={400}>
                            e {formatEspesor(l.espesor)} · {formatM2(areaDe(l.puntos) * mpp * mpp)}
                          </tspan>
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Las bases, debajo de las vigas de fundación y de las
                    columnas que les apoyan encima: como en la planilla, el
                    contorno, las aristas de la pirámide, el tronco rayado, el
                    rótulo y las cotas del eje a cada borde. */}
                {bases.map((b) => {
                  const c = calculosDeBases.get(b.id);
                  if (!c) return null;
                  const elegida = baseElegida?.id === b.id;
                  return (
                    <g key={b.id}>
                      <DibujoDeBase
                        base={b}
                        calculo={c}
                        rotulo={modo === "estructura" ? rotuloDeBase(b, c, troncos.get(b.id)?.columna ?? null) : null}
                        cotas={modo === "estructura"}
                        color={elegida ? ACENTO : HORMIGON}
                        u={u}
                      />
                      <polygon
                        points={enPuntos(c.contorno)}
                        fill="transparent"
                        style={{
                          pointerEvents: tocableDeEstructura,
                          cursor: tocableDeEstructura === "auto" ? "move" : undefined,
                        }}
                        onPointerDown={(ev) => {
                          if (ev.button !== 0) return;
                          lienzo.current?.focus({ preventScroll: true });
                          elegir({ tipo: "base", id: b.id });
                          const p = aPlano(ev);
                          agarrar(ev, { tipo: "base", id: b.id, corrida: { x: p.x - b.p.x, y: p.y - b.p.y } });
                        }}
                      />
                    </g>
                  );
                })}

                {estructura.vigas.map((v) => {
                  const huella = huellas.get(v.id);
                  if (!huella || huella.length < 4) return null;
                  const elegida = vigaElegida?.id === v.id;
                  // El eje del cuerpo, que no es la línea marcada cuando la
                  // referencia es una cara.
                  const ejeA = medio(huella[0], huella[3]);
                  const ejeB = medio(huella[1], huella[2]);
                  const ancho = v.ancho / mpp;
                  // Como las columnas: la de hormigón llena; la metálica,
                  // hueca y con su eje, que es el alma del perfil.
                  const metalica = v.material === "metalica";
                  // Como se dibuja en planta según el plano de corte: la de
                  // arriba en proyección —sólo su contorno, de trazos—, la de
                  // abajo en gris claro, y la que el plano atraviesa cortada,
                  // rayada como las columnas.
                  const medida = vigasMedidas.get(v.id);
                  const donde = medida ? enElCorte(medida.desde, medida.hasta) : "arriba";
                  const linea = elegida ? ACENTO : donde === "abajo" ? GRIS_BAJO_EL_CORTE : metalica ? ACERO : "#1f1f1f";
                  return (
                    <g key={v.id}>
                      {donde === "cortada" && !metalica && (
                        <polygon points={enPuntos(huella)} fill="#ffffff" style={{ pointerEvents: "none" }} />
                      )}
                      <polygon
                        points={enPuntos(huella)}
                        fill={
                          elegida
                            ? ACENTO
                            : donde === "abajo"
                              ? FONDO_BAJO_EL_CORTE
                              : donde === "cortada" && !metalica
                                ? "url(#rayado-de-hormigon)"
                                : "none"
                        }
                        fillOpacity={elegida ? 0.3 : 1}
                        stroke={linea}
                        strokeWidth={(donde === "cortada" ? 1.4 : 0.9) * u}
                        strokeDasharray={donde === "arriba" ? `${6 * u} ${3 * u}` : undefined}
                        style={{ pointerEvents: "none" }}
                      />
                      {metalica && (
                        <line
                          x1={ejeA.x}
                          y1={ejeA.y}
                          x2={ejeB.x}
                          y2={ejeB.y}
                          stroke={linea}
                          strokeWidth={u}
                          strokeDasharray={`${6 * u} ${3 * u}`}
                          style={{ pointerEvents: "none" }}
                        />
                      )}
                      {/* Lo que se toca: más ancho que la viga, que en el
                          plano son unos pocos píxeles. */}
                      <line
                        x1={ejeA.x}
                        y1={ejeA.y}
                        x2={ejeB.x}
                        y2={ejeB.y}
                        stroke="transparent"
                        strokeWidth={Math.max(ancho, 14 * u)}
                        style={{
                          pointerEvents: tocableDeEstructura === "auto" ? "stroke" : "none",
                        }}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          e.stopPropagation();
                          lienzo.current?.focus({ preventScroll: true });
                          elegir({ tipo: "viga", id: v.id });
                          // Del cuerpo se la lleva entera; de las puntas,
                          // que van dibujadas encima, se la estira.
                          if (herramienta === "seleccionar") {
                            agarrar(e, { tipo: "vigaEntera", id: v.id, inicio: aPlano(e) });
                          }
                        }}
                      />
                      {modo === "estructura" && (
                        <Cota
                          a={ejeA}
                          b={ejeB}
                          u={u}
                          separacion={ancho / 2 + 5 * u}
                          color={metalica ? ACERO : HORMIGON}
                          lado={-1}
                        >
                          {v.nombre} {nombreDeSeccion(v)}
                        </Cota>
                      )}
                    </g>
                  );
                })}

                {estructura.columnas.map((c) => {
                  const huella = huellas.get(c.id);
                  if (!huella || huella.length < 4) return null;
                  const elegida = columnaElegida?.id === c.id;
                  // La de hormigón va llena; la metálica, hueca y con sus
                  // dos diagonales, que es como se marca un perfil en planta.
                  const metalica = c.material === "metalica";
                  const color = elegida ? ACENTO : metalica ? ACERO : HORMIGON;
                  return (
                    <g key={c.id}>
                      {/* La de hormigón, blanca abajo del rayado: tapa lo que
                          tenga debajo. */}
                      {!metalica && (
                        <polygon points={enPuntos(huella)} fill="#ffffff" style={{ pointerEvents: "none" }} />
                      )}
                      <polygon
                        points={enPuntos(huella)}
                        fill={metalica ? "#ffffff" : elegida ? ACENTO : "url(#rayado-de-hormigon)"}
                        fillOpacity={metalica ? 0.9 : elegida ? 0.55 : 1}
                        stroke={metalica ? color : elegida ? ACENTO : "#1f1f1f"}
                        strokeWidth={(metalica ? 2 : 1.4) * u}
                        style={{
                          pointerEvents: tocableDeEstructura,
                          cursor: tocableDeEstructura === "auto" ? "move" : undefined,
                        }}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          lienzo.current?.focus({ preventScroll: true });
                          elegir({ tipo: "columna", id: c.id });
                          const p = aPlano(e);
                          agarrar(e, {
                            tipo: "columna",
                            id: c.id,
                            corrida: { x: p.x - c.p.x, y: p.y - c.p.y },
                          });
                        }}
                      />
                      {metalica && (
                        <path
                          d={`M${huella[0].x} ${huella[0].y}L${huella[2].x} ${huella[2].y}M${huella[1].x} ${huella[1].y}L${huella[3].x} ${huella[3].y}`}
                          stroke={color}
                          strokeWidth={1.2 * u}
                          style={{ pointerEvents: "none" }}
                        />
                      )}
                      {modo === "estructura" && (
                        // Arriba de todo lo que ocupa, que girada no es su
                        // primer lado.
                        <text
                          x={(huella[0].x + huella[2].x) / 2}
                          y={Math.min(...huella.map((p) => p.y)) - 5 * u}
                          textAnchor="middle"
                          fontSize={11 * u}
                          fontWeight={600}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth={3 * u}
                          paintOrder="stroke"
                          style={{ pointerEvents: "none" }}
                        >
                          {c.nombre}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Las caras de hormigón visto, con un trazo grueso por
                    encima de todo: se ve de lejos qué va con fenólico. */}
                {modo === "estructura" &&
                  ladosDeEstructura.flatMap((pieza) =>
                    pieza.vistas.map((i) => {
                      const p = pieza.huella[i];
                      const q = pieza.huella[(i + 1) % pieza.huella.length];
                      if (!p || !q) return null;
                      return (
                        <line
                          key={`visto-${pieza.id}-${i}`}
                          x1={p.x}
                          y1={p.y}
                          x2={q.x}
                          y2={q.y}
                          stroke={VISTO}
                          strokeWidth={3.5 * u}
                          strokeLinecap="round"
                          style={{ pointerEvents: "none" }}
                        />
                      );
                    })
                  )}
              </g>
            )}

            {/* Las escaleras: los tramos y descansos con el rayado del
                hormigón, una línea por escalón —gruesa si lleva ángulo de
                nariz— y la línea de huella con su flecha, que dice para dónde
                se sube. Como el resto de la estructura, atenuadas fuera de su
                modo. */}
            {mpp !== null && ve("estructura") && (escaleras.length > 0 || (herramienta === "escalera" && cursor)) && (
              <g opacity={modo === "estructura" ? 1 : modo === "electricidad" || modo === "venta" ? 0.35 : 0.7}>
                {escaleras.map((e) => {
                  const c = calculosDeEscaleras.get(e.id);
                  if (!c) return null;
                  const elegida = seleccion?.tipo === "escalera" && seleccion.id === e.id;
                  return (
                    <g key={e.id}>
                      <DibujoDeEscalera calculo={c} nombre={modo === "estructura" ? e.nombre : null} color={elegida ? ACENTO : HORMIGON} u={u} />
                      {c.contornos.map((contorno, i) => (
                        <polygon
                          key={i}
                          points={enPuntos(contorno.puntos)}
                          fill="transparent"
                          style={{
                            pointerEvents: tocableDeEstructura,
                            cursor: tocableDeEstructura === "auto" ? "move" : undefined,
                          }}
                          onPointerDown={(ev) => {
                            if (ev.button !== 0) return;
                            lienzo.current?.focus({ preventScroll: true });
                            elegir({ tipo: "escalera", id: e.id });
                            const p = aPlano(ev);
                            agarrar(ev, { tipo: "escalera", id: e.id, corrida: { x: p.x - e.p.x, y: p.y - e.p.y } });
                          }}
                        />
                      ))}
                    </g>
                  );
                })}
                {/* La que va a salir: desde el arranque marcado hacia el
                    puntero; antes del primer clic, sólo el arranque. */}
                {herramienta === "escalera" &&
                  cursor &&
                  enCurso[0] &&
                  !mismoPunto(enCurso[0], cursor.punto) &&
                  (() => {
                    const c = calcular({
                      ...moldeDeEscalera,
                      id: "",
                      nombre: moldeDeEscalera.nombre.trim() || proximaEscalera(escaleras),
                      p: enCurso[0],
                      giro: giroHacia(enCurso[0], cursor.punto),
                    });
                    return c ? (
                      <g opacity={0.6} style={{ pointerEvents: "none" }}>
                        <DibujoDeEscalera calculo={c} nombre={null} color={ACENTO} u={u} />
                      </g>
                    ) : null;
                  })()}
              </g>
            )}

            {cocheraFantasma && (
              <polygon
                points={enPuntos(cocheraFantasma)}
                fill={COLOR_DE_SUPERFICIE[moldeDeSuperficie.tipo]}
                fillOpacity={0.15}
                stroke={COLOR_DE_SUPERFICIE[moldeDeSuperficie.tipo]}
                strokeWidth={1.5 * u}
                strokeDasharray={`${4 * u} ${3 * u}`}
                style={{ pointerEvents: "none" }}
              />
            )}

            {/* Lo elegido entre varios, encima de todo; la copia o el reflejo
                que saldría, punteados; y el rectángulo que se está tirando:
                lleno de izquierda a derecha (lo que queda entero adentro),
                punteado de derecha a izquierda (lo que toca). */}
            {varios && varios.piezas.length > 0 && (
              <SiluetaDePiezas dibujo={dibujo} piezas={varios.piezas} mpp={mpp} u={u} color={mesa.MESA.acento} />
            )}
            {fantasmaDeVarios && (
              <SiluetaDePiezas
                dibujo={fantasmaDeVarios.dibujo}
                piezas={fantasmaDeVarios.piezas}
                mpp={mpp}
                u={u}
                color={ACENTO}
                punteada
              />
            )}
            {herramienta === "espejo" && varios?.eje?.a && cursor && varios.eje.medio && (() => {
              // El eje que va a salir: la mediatriz de los dos puntos, larga
              // para que se lea como una línea del plano.
              const { a } = varios.eje;
              const b = cursor.punto;
              const largo = Math.hypot(b.x - a.x, b.y - a.y);
              if (!(largo > 0)) return null;
              const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
              const k = (Math.max(largo, 400 * u) * 1.5) / largo;
              const n = { x: -(b.y - a.y) * k, y: (b.x - a.x) * k };
              return (
                <line
                  x1={m.x - n.x}
                  y1={m.y - n.y}
                  x2={m.x + n.x}
                  y2={m.y + n.y}
                  stroke={ACENTO}
                  strokeWidth={1.5 * u}
                  strokeDasharray={`${8 * u} ${4 * u} ${2 * u} ${4 * u}`}
                  style={{ pointerEvents: "none" }}
                />
              );
            })()}
            {herramienta === "espejo" && varios?.eje?.a && cursor && (
              <line
                x1={varios.eje.a.x}
                y1={varios.eje.a.y}
                x2={cursor.punto.x}
                y2={cursor.punto.y}
                stroke={ACENTO}
                strokeWidth={(varios.eje.medio ? 1 : 1.5) * u}
                strokeDasharray={
                  varios.eje.medio ? `${3 * u} ${3 * u}` : `${8 * u} ${4 * u} ${2 * u} ${4 * u}`
                }
                style={{ pointerEvents: "none" }}
              />
            )}
            {varios?.rectangulo?.movido && (
              <rect
                x={Math.min(varios.rectangulo.a.x, varios.rectangulo.b.x)}
                y={Math.min(varios.rectangulo.a.y, varios.rectangulo.b.y)}
                width={Math.abs(varios.rectangulo.b.x - varios.rectangulo.a.x)}
                height={Math.abs(varios.rectangulo.b.y - varios.rectangulo.a.y)}
                fill={mesa.MESA.acento}
                fillOpacity={0.06}
                stroke={mesa.MESA.acento}
                strokeWidth={1 * u}
                strokeDasharray={
                  varios.rectangulo.b.x < varios.rectangulo.a.x ? `${5 * u} ${3 * u}` : undefined
                }
                style={{ pointerEvents: "none" }}
              />
            )}

            {copiaFantasma && copiaFantasma.length > 0 && (
              <g style={{ pointerEvents: "none" }}>
                {copiaFantasma.map((s) => (
                  <polygon
                    key={s.id}
                    points={enPuntos(s.puntos)}
                    fill={COLOR_DE_SUPERFICIE[s.tipo]}
                    fillOpacity={0.15}
                    stroke={COLOR_DE_SUPERFICIE[s.tipo]}
                    strokeWidth={1.5 * u}
                    strokeDasharray={`${4 * u} ${3 * u}`}
                  />
                ))}
                {unidadDeLaCopia && rotuloDeLaCopia && (
                  <text
                    x={rotuloDeLaCopia.x}
                    y={rotuloDeLaCopia.y}
                    textAnchor="middle"
                    fontSize={12 * u}
                    fontWeight={600}
                    fill="#111111"
                    stroke="#ffffff"
                    strokeWidth={3 * u}
                    paintOrder="stroke"
                  >
                    {unidadDeLaCopia}
                  </text>
                )}
              </g>
            )}

            {/* La base que va a salir, con su eje en el puntero ya pegado. */}
            {herramienta === "base" &&
              cursor &&
              (() => {
                const c = calcularLaBase(baseDelMolde(cursor.punto));
                return c ? (
                  <g opacity={0.6} style={{ pointerEvents: "none" }}>
                    <DibujoDeBase base={baseDelMolde(cursor.punto)} calculo={c} rotulo={null} cotas={false} color={ACENTO} u={u} />
                  </g>
                ) : null;
              })()}

            {columnaFantasma && (
              <polygon
                points={enPuntos(columnaFantasma)}
                fill={moldeDeColumna.material === "metalica" ? "#ffffff" : HORMIGON}
                fillOpacity={moldeDeColumna.material === "metalica" ? 0.7 : 0.3}
                stroke={moldeDeColumna.material === "metalica" ? ACERO : HORMIGON}
                strokeWidth={1.5 * u}
                strokeDasharray={`${4 * u} ${3 * u}`}
                style={{ pointerEvents: "none" }}
              />
            )}

            {fantasma && formaDelFantasma && (
              <g style={{ pointerEvents: "none" }}>
                <polygon
                  points={formaDelFantasma.puntos}
                  fill="#ffffff"
                  fillOpacity={0.7}
                  stroke={COLOR_ABERTURA[tipoAbertura]}
                  strokeWidth={1.5 * u}
                  strokeDasharray={`${4 * u} ${3 * u}`}
                />
                {tipoAbertura === "puerta" && (
                  <path
                    d={puertaEnPlanta(formaDelFantasma, molde.mano, fantasma.lado, mpp, u).arco}
                    fill="none"
                    stroke={COLOR_ABERTURA.puerta}
                    strokeWidth={1.2 * u}
                    strokeDasharray={`${4 * u} ${3 * u}`}
                  />
                )}
              </g>
            )}

            {/* Las cotas de la abertura que se está por poner y de la
                elegida: de cada jamba a la cara del muro de ese lado. Las de
                la elegida se corrigen escribiendo el número. */}
            {mpp !== null && herramienta === "abertura" && fantasma && cotasDeAberturaPrevia && (
              <CotasDeAbertura cotas={cotasDeAberturaPrevia} u={u} fantasma />
            )}
            {mpp !== null && herramienta !== "abertura" && aberturaElegida && cotasDeLaAberturaElegida && (
              <CotasDeAbertura
                key={aberturaElegida.id}
                cotas={cotasDeLaAberturaElegida}
                u={u}
                alCambiar={(borde, metros) =>
                  cambiar({
                    escala,
                    dibujo: {
                      ...dibujo,
                      aberturas: dibujo.aberturas.map((a) =>
                        a.id === aberturaElegida.id
                          ? { ...a, t: cotasDeLaAberturaElegida.aDistancia(borde, metros) }
                          : a
                      ),
                    },
                  })
                }
              />
            )}

            {medicion && (
              <g style={{ pointerEvents: "none" }}>
                <line
                  x1={medicion.a.x}
                  y1={medicion.a.y}
                  x2={medicion.b.x}
                  y2={medicion.b.y}
                  stroke={VIOLETA}
                  strokeWidth={2 * u}
                />
                <circle cx={medicion.a.x} cy={medicion.a.y} r={3.5 * u} fill={VIOLETA} />
                <circle cx={medicion.b.x} cy={medicion.b.y} r={3.5 * u} fill={VIOLETA} />
                {mpp !== null && (
                  <Cota a={medicion.a} b={medicion.b} u={u} separacion={12 * u} color={VIOLETA}>
                    {formatMetros(distancia(medicion.a, medicion.b) * mpp)}
                  </Cota>
                )}
              </g>
            )}

            {regla && (
              <g style={{ pointerEvents: "none" }}>
                <line
                  x1={regla.a.x}
                  y1={regla.a.y}
                  x2={regla.b.x}
                  y2={regla.b.y}
                  stroke={AZUL}
                  strokeWidth={2 * u}
                />
                <circle cx={regla.a.x} cy={regla.a.y} r={4 * u} fill={AZUL} />
                <circle cx={regla.b.x} cy={regla.b.y} r={4 * u} fill={AZUL} />
                <Cota a={regla.a} b={regla.b} u={u} separacion={12 * u} color={AZUL}>
                  {reglaMarcada || !escala
                    ? "¿Cuánto mide?"
                    : `Escala: ${formatMetros(escala.metros)}`}
                </Cota>
              </g>
            )}

            {/* Las superficies de venta, sólo en su modo: fuera de él taparían
                el dibujo y no dicen nada de cómo se construye. Cada tipo en su
                color, con su nombre y lo que mide. */}
            {/* Cada clase en su capa (venta, construcción, lote), y la que se
                está dibujando siempre a la vista. El lote abajo y la venta
                arriba: la más chica queda encima y se puede tocar. */}
            {modo === "venta" &&
              mpp !== null &&
              dibujo.superficies
                .filter((s) => ve(CAPA_DE_CLASE[s.clase]) || claseDeHerramienta(herramienta) === s.clase)
                .sort((a, b) => ORDEN_DE_CLASE[a.clase] - ORDEN_DE_CLASE[b.clase])
                .map((s) => {
                const elegida = superficieElegida?.id === s.id;
                const color = colorDeSuperficie(s);
                const centro = centroDe(s.puntos);
                const medida = medidasDeVenta?.superficies.find((m) => m.id === s.id);
                return (
                  <g key={s.id}>
                    <polygon
                      points={s.puntos.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill={color}
                      fillOpacity={(elegida ? 0.32 : 0.18) * (s.clase === "lote" ? 0.5 : 1)}
                      stroke={color}
                      strokeDasharray={s.clase === "venta" ? undefined : `${6 * u} ${4 * u}`}
                      strokeWidth={(elegida ? 2.5 : 1.5) * u}
                      style={{ pointerEvents: tocableDeVenta, cursor: tocableDeVenta === "auto" ? "move" : undefined }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        lienzo.current?.focus({ preventScroll: true });
                        elegir({ tipo: "superficie", id: s.id });
                        // Agarrada de adentro, se lleva entera.
                        agarrar(e, { tipo: "superficieEntera", id: s.id, inicio: aPlano(e) });
                      }}
                    />
                    {(() => {
                      // El rótulo cabe en su superficie: no pisa a la de al lado.
                      const r = rotuloDeSuperficie(
                        s,
                        medida
                          ? {
                              area: formatM2(medida.area),
                              // Sin porcentaje: la de construcción y el lote no se venden.
                              porcentaje: s.clase === "venta" ? formatPorcentaje(medida.porcentaje) : "100 %",
                            }
                          : null,
                        u
                      );
                      return (
                        <text
                          x={centro.x}
                          // El renglón o los dos, centrados en la superficie.
                          y={
                            centro.y +
                            (r.lineas.length > 1
                              ? r.lineas[0].tamano * 0.8 - (r.lineas[0].tamano + 3 + r.lineas[1].tamano) / 2
                              : r.lineas[0].tamano * 0.35) *
                              u
                          }
                          textAnchor="middle"
                          fill={elegida ? mesa.MESA.acentoOscuro : mesa.MESA.tinta}
                          stroke="#ffffff"
                          strokeWidth={3 * u}
                          paintOrder="stroke"
                          style={{ pointerEvents: "none", fontVariantNumeric: "tabular-nums" }}
                        >
                          {r.lineas.map((l, i) => (
                            <tspan
                              key={i}
                              x={centro.x}
                              dy={i === 0 ? 0 : (l.tamano + 3) * u}
                              fontSize={l.tamano * u}
                              fontWeight={l.fuerte ? 600 : 400}
                            >
                              {l.texto}
                            </tspan>
                          ))}
                        </text>
                      );
                    })()}
                  </g>
                );
              })}

            {/* Las bocas de electricidad. Fuera de su modo se ven atenuadas y
                no se tocan, como la estructura. */}
            {mpp !== null && ve("electricidad") && bocas.length > 0 && (
              <BocasEnElPlano
                bocas={conTareaEfectiva(bocas, tareasDeLaBoca)}
                posiciones={posicionesDeLasBocas}
                escalones={escalones}
                u={u}
                elegida={bocaElegida?.id ?? null}
                tocable={herramienta === "seleccionar" && modo === "electricidad"}
                atenuadas={modo !== "electricidad"}
                alTocar={(e, b) => {
                  elegir({ tipo: "boca", id: b.id });
                  agarrar(e, { tipo: "boca", id: b.id });
                }}
              />
            )}
            {/* Dónde caería la caja o el centro con un clic. */}
            {posicionDelFantasma && moldeEnMuro && (
              <g style={{ pointerEvents: "none" }}>
                <SimboloDeBoca
                  boca={{
                    en: "muro",
                    caja: moldeEnMuro.caja,
                    simbolo: moldeEnMuro.simbolo,
                    modulos: moldeEnMuro.modulos,
                    tarea: tareaEfectiva(moldeEnMuro, tareasDeLaBoca),
                  }}
                  posicion={posicionDelFantasma}
                  u={u}
                  adelante={escalones.get("fantasma") ?? 0}
                  fantasma
                />
              </g>
            )}
            {moldeEnTecho && cursor && (
              <g style={{ pointerEvents: "none" }}>
                <SimboloDeBoca
                  boca={{
                    en: "techo",
                    caja: "rectangular",
                    simbolo: moldeEnTecho.simbolo,
                    tarea: tareaEfectiva(moldeEnTecho, tareasDeLaBoca),
                  }}
                  posicion={{ punto: cursor.punto }}
                  u={u}
                  fantasma
                />
              </g>
            )}

            {/* Las cotas de la caja: la elegida y la recién puesta se
                corrigen tocando el número; las de la que se está por poner,
                más cerca del muro, sólo se miran. */}
            {mpp !== null && cotasDeLaElegida && bocaElegida && (
              <CotasDeBoca
                key={`elegida-${bocaElegida.id}`}
                {...cotasDeLaElegida}
                u={u}
                mpp={mpp}
                separacion={bocaElegida.en === "muro" ? escalonDeCara(bocaElegida.muroId, bocaElegida.lado) : 0}
                alCambiar={(borde, metros) => cambiarBoca(bocaElegida.id, { t: cotasDeLaElegida.aDistancia(borde, metros) })}
              />
            )}
            {mpp !== null && cotasDeLaRecienPuesta && laRecienPuesta && (
              <CotasDeBoca
                key={`puesta-${laRecienPuesta.id}`}
                {...cotasDeLaRecienPuesta}
                u={u}
                mpp={mpp}
                separacion={escalonDeCara(laRecienPuesta.muroId, laRecienPuesta.lado) + (cotasDelFantasma ? 18 : 0)}
                alCambiar={(borde, metros) =>
                  cambiarBoca(laRecienPuesta.id, { t: cotasDeLaRecienPuesta.aDistancia(borde, metros) })
                }
              />
            )}
            {mpp !== null && centroAcotado && (
              <CotasDeCentro
                key={`centro-${centroAcotado.id}`}
                centro={centroAcotado.p}
                cortes={cortesDelCentro}
                u={u}
                mpp={mpp}
                alCambiar={({ direccion, hasta }, metros) =>
                  cambiarBoca(centroAcotado.id, {
                    p: { x: hasta.x - (direccion.x * metros) / mpp, y: hasta.y - (direccion.y * metros) / mpp },
                  })
                }
              />
            )}
            {mpp !== null && cortesDelFantasmaDeCentro.length > 0 && cursor && (
              <g style={{ pointerEvents: "none" }}>
                <CotasDeCentro centro={cursor.punto} cortes={cortesDelFantasmaDeCentro} u={u} mpp={mpp} fantasma />
              </g>
            )}
            {mpp !== null && cotasDelFantasma && fantasmaDeBoca && (
              <CotasDeBoca
                {...cotasDelFantasma}
                u={u}
                mpp={mpp}
                separacion={escalonDeCara(fantasmaDeBoca.muroId, fantasmaDeBoca.lado)}
                fantasma
              />
            )}

            {/* El calco: la otra planta en transparencia, llevada a la escala
                de ésta y con su punto guía sobre el de ésta. Se agarra desde
                cualquier lado del plano (`alBajar`), no desde sus líneas. */}
            {calco &&
              (() => {
                // Todo en píxeles de su plano, y una sola transformación lo
                // trae: su guía al de ésta, girado lo que difieren y a esta
                // escala. Lo de adentro se dibuja en sus unidades, así que lo
                // que tiene que verse de un grosor fijo en pantalla va en `uc`.
                const k = calco.mpp / (mpp ?? calco.mpp);
                const uc = u / k;
                const G = guiaDelCalco;
                const giroRelativo = calco.giro - dibujo.giro;
                const susLineas = calco.lineas && lineasDelCalco?.url === calco.lineas ? lineasDelCalco : null;
                return (
                  <g style={{ pointerEvents: "none" }}>
                    <g
                      transform={`translate(${G.x} ${G.y}) rotate(${giroRelativo}) scale(${k}) translate(${-calco.guia.x} ${-calco.guia.y})`}
                    >
                      {/* Su plano, tenue y teñido: es lo que se hace calzar
                          con éste aunque todavía no tenga nada dibujado. */}
                      {/* Con las líneas de su DWG, la imagen sobra: se ve
                          mientras llegan, o tenue si no traen los textos. */}
                      {!susLineas?.conTextos && (
                        <image
                          href={calco.imagen.url}
                          x={0}
                          y={0}
                          width={calco.imagen.ancho}
                          height={calco.imagen.alto}
                          preserveAspectRatio="none"
                          opacity={susLineas ? 0.2 : 0.4}
                          style={{ mixBlendMode: "multiply", filter: "sepia(1) saturate(6) hue-rotate(250deg)" }}
                        />
                      )}
                      {susLineas && <g opacity={0.6}>{susLineas.dibujo}</g>}
                      <g opacity={0.55}>
                        {calco.ambientes.map((puntos, i) => (
                          <polygon
                            key={`a${i}`}
                            points={puntos.map((q) => `${q.x},${q.y}`).join(" ")}
                            fill={CALCO}
                            fillOpacity={0.06}
                            stroke={CALCO}
                            strokeWidth={uc}
                            strokeDasharray={`${5 * uc} ${4 * uc}`}
                          />
                        ))}
                        {cuerposDelCalco.map((c, i) => (
                          <line
                            key={`m${i}`}
                            x1={c.a.x}
                            y1={c.a.y}
                            x2={c.b.x}
                            y2={c.b.y}
                            stroke={CALCO}
                            strokeWidth={Math.max(c.grosor, 1.5 * uc)}
                            strokeLinecap="butt"
                          />
                        ))}
                      </g>
                    </g>
                    {/* Su mira: de acá se agarra para llevar su punto guía al
                        mismo lugar de este plano (`alBajar`, `porLaGuia`). */}
                    <g color={CALCO}>
                      <circle
                        cx={G.x}
                        cy={G.y}
                        r={RADIO_DE_LA_MIRA * u}
                        fill={CALCO}
                        fillOpacity={0.12}
                        stroke="currentColor"
                        strokeWidth={2 * u}
                        strokeDasharray={`${4 * u} ${3 * u}`}
                      />
                      <path
                        d={`M${G.x - 26 * u} ${G.y}h${52 * u}M${G.x} ${G.y - 26 * u}v${52 * u}`}
                        stroke="currentColor"
                        strokeWidth={1.5 * u}
                      />
                      <text
                        x={G.x + 14 * u}
                        y={G.y + 30 * u}
                        fontSize={12 * u}
                        fontWeight={600}
                        fill="currentColor"
                        stroke="#ffffff"
                        strokeWidth={3 * u}
                        paintOrder="stroke"
                      >
                        Punto guía de {calco.nombre}
                      </text>
                    </g>
                  </g>
                );
              })()}

            {/* El punto guía se ve siempre: es la referencia con la que se
                apilan las plantas, y conviene tenerlo a la vista al calcar. */}
            {dibujo.guia && (
              <g style={{ pointerEvents: "none" }} color={GUIA}>
                <circle
                  cx={dibujo.guia.x}
                  cy={dibujo.guia.y}
                  r={9 * u}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2 * u}
                />
                <path
                  d={`M${dibujo.guia.x - 15 * u} ${dibujo.guia.y}h${30 * u}M${dibujo.guia.x} ${dibujo.guia.y - 15 * u}v${30 * u}`}
                  stroke="currentColor"
                  strokeWidth={1.5 * u}
                />
                <text
                  x={dibujo.guia.x + 13 * u}
                  y={dibujo.guia.y - 13 * u}
                  fontSize={12 * u}
                  fontWeight={600}
                  fill="currentColor"
                  stroke="#ffffff"
                  strokeWidth={3 * u}
                  paintOrder="stroke"
                >
                  Punto guía
                </text>
              </g>
            )}

            {/* Lo que se está dibujando: los tramos ya puestos y el que sigue
                al cursor. */}
            {dibujando && enCurso.length > 0 && (
              <g style={{ pointerEvents: "none" }}>
                {enCurso.length > 1 && (
                  <polyline
                    points={enCurso.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill="none"
                    stroke={ACENTO}
                    strokeWidth={2 * u}
                  />
                )}
                {vigaEnCurso && (
                  <polygon
                    points={enPuntos(vigaEnCurso)}
                    fill={HORMIGON}
                    fillOpacity={0.3}
                  />
                )}
                {cuerpoEnCurso && (
                  <line
                    x1={cuerpoEnCurso.a.x}
                    y1={cuerpoEnCurso.a.y}
                    x2={cuerpoEnCurso.b.x}
                    y2={cuerpoEnCurso.b.y}
                    stroke="#111111"
                    strokeOpacity={0.28}
                    strokeWidth={cuerpoEnCurso.grosor}
                    strokeLinecap="butt"
                  />
                )}
                {previo && cursor && (
                  <>
                    <line
                      x1={previo.x}
                      y1={previo.y}
                      x2={cursor.punto.x}
                      y2={cursor.punto.y}
                      stroke={
                        herramienta === "escala"
                          ? AZUL
                          : herramienta === "medir"
                            ? VIOLETA
                            : ACENTO
                      }
                      strokeWidth={2 * u}
                      strokeDasharray={`${6 * u} ${4 * u}`}
                    />
                    {mpp !== null && herramienta !== "escala" && (
                      <Cota a={previo} b={cursor.punto} u={u} separacion={12 * u} color={ACENTO}>
                        {formatMetros(distancia(previo, cursor.punto) * mpp)}
                      </Cota>
                    )}
                  </>
                )}
                {enCurso.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={3.5 * u} fill={ACENTO} />
                ))}
              </g>
            )}

            {/* Las caras con terminación, cada una del color de su última
                capa —la que queda a la vista—, y todas las del muro elegido,
                que además se dejan tocar para elegir cuál se termina. */}
            {terminaciones?.caras.map((cara, i) => {
              const delMuroElegido = muroElegido?.id === cara.muroId;
              // Las capas ya se ven en el corte del muro: la línea es sólo para
              // las caras del muro elegido, que se tocan para elegir cuál se
              // termina.
              const deAntes = cara.capas.some((c) => !c.dibujada);
              if (!delMuroElegido) return null;

              const largo = cara.largo || 1;
              // Hacia afuera del muro, para que la línea no pise el cuerpo ni
              // sus capas dibujadas.
              const nx = (-(cara.b.y - cara.a.y) / largo) * cara.lado;
              const ny = ((cara.b.x - cara.a.x) / largo) * cara.lado;
              const acabado = dibujo.muros.find((m) => m.id === cara.muroId)?.acabado;
              const encima =
                mpp !== null && acabado && cara.punta === null
                  ? (cara.lado === -1 ? acabado.exterior : acabado.interior) / mpp
                  : 0;
              const elegida =
                delMuroElegido && (cara.clave === caraElegida || cara.clave === caraSenalada);
              // Azul: el muro elegido ya va en el color de acento.
              const color = elegida
                ? AZUL
                : deAntes
                  ? colorDeCapa(cara.capas[cara.capas.length - 1].tarea)
                  : "#9ca3af";
              const corrida = (desde: Punto, hasta: Punto, cuanto: number) => ({
                x1: desde.x + nx * (cuanto + encima),
                y1: desde.y + ny * (cuanto + encima),
                x2: hasta.x + nx * (cuanto + encima),
                y2: hasta.y + ny * (cuanto + encima),
              });

              return (
                <g key={i}>
                  {/* La línea va donde hay pared a la altura del piso: entera
                      en los paños, más fina bajo una ventana —ahí está el
                      antepecho— y cortada en una puerta. */}
                  {cara.partes
                    .filter((parte) => parte.tipo !== "dintel")
                    .map((parte, k) => (
                      <line
                        key={k}
                        {...corrida(parte.a, parte.b, 3 * u)}
                        stroke={color}
                        strokeWidth={(elegida ? 6 : deAntes ? 3 : 1.5) * (parte.tipo === "pano" ? 1 : 0.5) * u}
                        strokeDasharray={
                          !elegida && !deAntes ? `${4 * u} ${3 * u}` : undefined
                        }
                        style={{ pointerEvents: "none" }}
                      />
                    ))}
                  {delMuroElegido && herramienta === "seleccionar" && (
                    <line
                      {...corrida(cara.a, cara.b, 7 * u)}
                      stroke="transparent"
                      strokeWidth={12 * u}
                      style={{ cursor: "pointer", pointerEvents: "stroke" }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        setCaraElegida(cara.clave);
                      }}
                    />
                  )}
                </g>
              );
            })}

            {/* El velo del modo cielorraso: todo lo dibujado hasta acá queda
                atrás, lavado, y lo que sigue —el cielorraso, su buña y las
                agarraderas— se lee limpio encima. Más barato y más parejo que
                atenuar cada cosa por su lado. */}
            {enCielorraso && tamano && (
              <rect
                x={v.x}
                y={v.y}
                width={tamano.w / v.k}
                height={tamano.h / v.k}
                fill="#ffffff"
                opacity={0.72}
                style={{ pointerEvents: "none" }}
              />
            )}

            {/* El cielorraso del ambiente elegido, como figura llena: en el
                modo cielorraso es lo que se está dibujando. */}
            {enCielorraso && ambienteElegido && contornoDelCielorraso.length >= 3 && (
              <polygon
                points={contornoDelCielorraso.map((p) => `${p.x},${p.y}`).join(" ")}
                fill={BUNA}
                fillOpacity={0.12}
                stroke={BUNA}
                strokeWidth={1.5 * u}
                strokeDasharray={`${7 * u} ${4 * u}`}
                style={{ pointerEvents: tocableDelCielorraso }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  // Tocar el cielorraso vuelve a ponerlo a él al alcance de
                  // la mano: es la forma de salir de la buña sin salir del
                  // modo.
                  elegir({ tipo: "ambiente", id: ambienteElegido.id });
                }}
              />
            )}

            {/* Las buñas: la línea por donde termina el cielorraso. Van
                después de todo el plano —los muros se dibujan llenos de
                blanco y la taparían, porque corre justo sobre la cara—, lado
                por lado: los apagados no se dibujan. Se elige aparte del
                ambiente, que es lo que deja correrle los bordes. */}
            {(ve("bunas") || enCielorraso) && dibujo.ambientes.map((a) =>
              ladosDeBuna(anilloDeBuna(a))
                .filter((lado) => lado.lleva)
                .map((lado) => (
                  <g key={`buna-${a.id}-${lado.indice}`}>
                    {/* Una línea de 2 px no se puede agarrar: el clic va a
                        esta, ancha y transparente, como en los lados de un
                        ambiente. */}
                    <line
                      x1={lado.a.x}
                      y1={lado.a.y}
                      x2={lado.b.x}
                      y2={lado.b.y}
                      stroke="transparent"
                      strokeWidth={10 * u}
                      style={{
                        pointerEvents: tocableDelCielorraso === "auto" ? "stroke" : "none",
                        cursor: "pointer",
                      }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        lienzo.current?.focus({ preventScroll: true });
                        elegir({ tipo: "buna", id: a.id });
                      }}
                    />
                    <line
                      x1={lado.a.x}
                      y1={lado.a.y}
                      x2={lado.b.x}
                      y2={lado.b.y}
                      stroke={BUNA}
                      strokeWidth={(bunaElegida?.id === a.id ? 3.5 : 2) * u}
                      strokeLinecap="round"
                      style={{ pointerEvents: "none" }}
                    />
                  </g>
                ))
            )}

            {/* Los vértices de lo seleccionado, para arrastrarlos. */}
            {herramienta === "seleccionar" && muroElegido && (
              <>
                {/* Las esquinas de su cuerpo: de ahí se lo mueve entero, y la
                    esquina agarrada es la que se pega. Las que caen sobre una
                    punta quedan para la punta, que lo estira. */}
                {(bordes.get(muroElegido.id)?.caras ?? [])
                  .flatMap((c) => [c.a, c.b])
                  .filter(
                    (q) => distancia(q, muroElegido.a) > 8 * u && distancia(q, muroElegido.b) > 8 * u
                  )
                  .map((q, i) => (
                    <rect
                      key={`esquina-${i}`}
                      x={q.x - 4 * u}
                      y={q.y - 4 * u}
                      width={8 * u}
                      height={8 * u}
                      fill="#ffffff"
                      stroke={ACENTO}
                      strokeWidth={1.5 * u}
                      style={{ cursor: "move" }}
                      onPointerDown={(e) =>
                        agarrar(e, { tipo: "muroEntero", id: muroElegido.id, inicio: aPlano(e), esquina: q })
                      }
                    />
                  ))}
                {/* La punta fija —la última que se tocó— va llena: es desde
                    donde se mide el largo que se escribe. */}
                {[muroElegido.a, muroElegido.b].map((p, i) => {
                  const fija = puntaFijaDelElegido === (i === 0 ? "a" : "b");
                  return (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={6 * u}
                      fill={fija ? ACENTO : "#ffffff"}
                      stroke={fija ? "#ffffff" : ACENTO}
                      strokeWidth={2 * u}
                      style={{ cursor: "move" }}
                      onPointerDown={(e) => {
                        if (e.button === 0) setPuntaFija({ id: muroElegido.id, punta: i === 0 ? "a" : "b" });
                        agarrar(e, {
                          tipo: "muro",
                          id: muroElegido.id,
                          punta: i === 0 ? "a" : "b",
                          desde: p,
                          eje: ejeDesde(i === 0 ? muroElegido.b : muroElegido.a, p),
                        });
                      }}
                    />
                  );
                })}
                {/* El medio de su línea: de ahí se lo mueve entero. */}
                <rect
                  x={(muroElegido.a.x + muroElegido.b.x) / 2 - 5 * u}
                  y={(muroElegido.a.y + muroElegido.b.y) / 2 - 5 * u}
                  width={10 * u}
                  height={10 * u}
                  fill={ACENTO}
                  stroke="#ffffff"
                  strokeWidth={1.5 * u}
                  style={{ cursor: "move" }}
                  onPointerDown={(e) =>
                    agarrar(e, { tipo: "muroEntero", id: muroElegido.id, inicio: aPlano(e) })
                  }
                />
              </>
            )}
            {/* Las esquinas de la abertura elegida. Agarrada del medio se
                desliza libre; agarrada de una esquina, esa esquina se pega a
                lo que tenga cerca: la cara de otro muro, un rincón, la jamba
                de otra abertura. */}
            {herramienta === "seleccionar" &&
              aberturaElegida &&
              formaDeLaElegida &&
              ESQUINAS_DE_ABERTURA.map(([alLargo, alAncho]) => {
                const p = formaDeLaElegida.en(
                  alLargo * formaDeLaElegida.medio,
                  (alAncho * grosorDeLaElegida) / 2
                );
                return (
                  <circle
                    key={`${alLargo}${alAncho}`}
                    cx={p.x}
                    cy={p.y}
                    r={5 * u}
                    fill="#ffffff"
                    stroke={ACENTO}
                    strokeWidth={2 * u}
                    style={{ cursor: "move" }}
                    onPointerDown={(e) =>
                      agarrar(e, { tipo: "esquina", id: aberturaElegida.id, alLargo })
                    }
                  />
                );
              })}

            {/* Los lados del ambiente elegido: se corren enteros, en
                paralelo. Van debajo de los puntos, que en las esquinas mandan. */}
            {herramienta === "seleccionar" &&
              contorno?.puntos.map((p, i) => {
                const q = contorno.puntos[(i + 1) % contorno.puntos.length];
                return (
                  <line
                    key={`lado-${i}`}
                    x1={p.x}
                    y1={p.y}
                    x2={q.x}
                    y2={q.y}
                    stroke="transparent"
                    strokeWidth={12 * u}
                    style={{ cursor: "move", pointerEvents: "stroke" }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      // Doble clic: un punto nuevo ahí. Un clic solo agarra
                      // el lado para correrlo.
                      if (esDobleToque(`lado-${contorno.id}-${i}`, e.timeStamp)) {
                        e.stopPropagation();
                        agregarPunto(contorno, i, aPlano(e), contorno.de);
                        return;
                      }
                      agarrar(e, {
                        tipo: "lado",
                        de: contorno.de,
                        id: contorno.id,
                        indice: i,
                        inicio: aPlano(e),
                        puntos: contorno.puntos,
                        lleva:
                          contorno.de === "buna"
                            ? anilloElegido.map((v) => v.lleva)
                            : undefined,
                        lados:
                          contorno.de === "banquina"
                            ? banquinaElegida?.revestimiento?.lados
                            : contorno.de === "losa"
                              ? losaElegida?.vistas
                              : undefined,
                      });
                    }}
                  />
                );
              })}
            {herramienta === "seleccionar" &&
              contorno?.puntos.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={6 * u}
                  fill="#ffffff"
                  stroke={colorDelContorno}
                  strokeWidth={2 * u}
                  style={{ cursor: "move" }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    // Doble clic sobre un punto lo saca.
                    if (esDobleToque(`punto-${contorno.id}-${i}`, e.timeStamp)) {
                      e.stopPropagation();
                      quitarPunto(contorno, i, contorno.de);
                      return;
                    }
                    agarrar(e, { tipo: contorno.de, id: contorno.id, indice: i });
                  }}
                />
              ))}

            {/* Con la buña elegida, el punto del medio de cada lado dice si
                ese borde lleva: relleno sí, hueco no. Un clic lo cambia. */}
            {herramienta === "seleccionar" &&
              contorno?.de === "buna" &&
              ladosDeBuna(anilloElegido).map((lado) => {
                // El punto va corrido hacia adentro del anillo y no sobre la
                // línea: el medio del lado es de donde se lo agarra para
                // correrlo, y un punto ahí se queda con ese clic.
                const centro = centroDe(anilloElegido.map((p) => ({ x: p.x, y: p.y })));
                const mitad = {
                  x: (lado.a.x + lado.b.x) / 2,
                  y: (lado.a.y + lado.b.y) / 2,
                };
                const hacia = { x: centro.x - mitad.x, y: centro.y - mitad.y };
                const lejos = Math.hypot(hacia.x, hacia.y) || 1;
                const corrida = Math.min(11 * u, lejos / 2);
                const medio = {
                  x: mitad.x + (hacia.x / lejos) * corrida,
                  y: mitad.y + (hacia.y / lejos) * corrida,
                };
                return (
                  <circle
                    key={`llevaBuna-${lado.indice}`}
                    cx={medio.x}
                    cy={medio.y}
                    r={5 * u}
                    fill={lado.lleva ? BUNA : "#ffffff"}
                    stroke={BUNA}
                    strokeWidth={2 * u}
                    style={{ cursor: "pointer" }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      cambiar(conBuna(contorno.id, conLadoCambiado(anilloElegido, lado.indice)));
                    }}
                  />
                );
              })}

            {/* Con la banquina elegida y revestida, lo mismo que la buña: el
                punto del medio de cada lado, corrido hacia adentro, dice si
                ese lado lleva revestimiento. Un clic lo cambia. */}
            {herramienta === "seleccionar" &&
              banquinaElegida?.revestimiento &&
              banquinaElegida.puntos.map((p, i) => {
                const revestimiento = banquinaElegida.revestimiento;
                if (!revestimiento) return null;
                const q = banquinaElegida.puntos[(i + 1) % banquinaElegida.puntos.length];
                const centro = centroDe(banquinaElegida.puntos);
                const mitad = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
                const hacia = { x: centro.x - mitad.x, y: centro.y - mitad.y };
                const lejos = Math.hypot(hacia.x, hacia.y) || 1;
                const corrida = Math.min(11 * u, lejos / 2);
                const lleva = revestimiento.lados.includes(i);
                return (
                  <circle
                    key={`revestido-${i}`}
                    cx={mitad.x + (hacia.x / lejos) * corrida}
                    cy={mitad.y + (hacia.y / lejos) * corrida}
                    r={5 * u}
                    fill={lleva ? REVESTIMIENTO_DE_BANQUINA : "#ffffff"}
                    stroke={REVESTIMIENTO_DE_BANQUINA}
                    strokeWidth={2 * u}
                    style={{ cursor: "pointer" }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      cambiarBanquina(banquinaElegida.id, {
                        revestimiento: {
                          ...revestimiento,
                          lados: lleva
                            ? revestimiento.lados.filter((l) => l !== i)
                            : [...revestimiento.lados, i].sort((a, b) => a - b),
                        },
                      });
                    }}
                  />
                );
              })}

            {/* Con una pieza de hormigón elegida, un círculo afuera de cada
                lado dice si esa cara queda vista —va con fenólico—. Un clic
                la cambia. */}
            {herramienta === "seleccionar" &&
              modo === "estructura" &&
              (() => {
                const pieza = ladosDeEstructura.find(
                  (p) => p.id === (columnaElegida?.id ?? vigaElegida?.id ?? losaElegida?.id)
                );
                if (!pieza || pieza.huella.length < 3) return null;
                const centro = centroDe(pieza.huella);
                return pieza.huella.map((p, i) => {
                  const q = pieza.huella[(i + 1) % pieza.huella.length];
                  const largo = distancia(p, q);
                  if (!(largo > 0)) return null;
                  const mitad = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
                  // Hacia afuera: la normal del lado que se aleja del centro.
                  let n = { x: -(q.y - p.y) / largo, y: (q.x - p.x) / largo };
                  if (n.x * (centro.x - mitad.x) + n.y * (centro.y - mitad.y) > 0) n = { x: -n.x, y: -n.y };
                  const vista = pieza.vistas.includes(i);
                  return (
                    <circle
                      key={`cara-vista-${i}`}
                      cx={mitad.x + n.x * 14 * u}
                      cy={mitad.y + n.y * 14 * u}
                      r={5 * u}
                      fill={vista ? VISTO : "#ffffff"}
                      stroke={VISTO}
                      strokeWidth={2 * u}
                      style={{ cursor: "pointer" }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        cambiarPieza(pieza.clase, pieza.id, {
                          vistas: vista
                            ? pieza.vistas.filter((l) => l !== i)
                            : [...pieza.vistas, i].sort((a, b) => a - b),
                        });
                      }}
                    >
                      <title>{vista ? "Cara vista: va con fenólico" : "Cara común"}</title>
                    </circle>
                  );
                });
              })()}

            {/* Las dos puntas de la viga elegida, y de dónde se agarra la
                columna elegida: es el punto que se pega al moverla. */}
            {herramienta === "seleccionar" && vigaElegida && (
              <>
                {[vigaElegida.a, vigaElegida.b].map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={6 * u}
                    fill="#ffffff"
                    stroke={ACENTO}
                    strokeWidth={2 * u}
                    style={{ cursor: "move" }}
                    onPointerDown={(e) =>
                      agarrar(e, {
                        tipo: "viga",
                        id: vigaElegida.id,
                        punta: i === 0 ? "a" : "b",
                        eje: ejeDesde(i === 0 ? vigaElegida.b : vigaElegida.a, p),
                      })
                    }
                  />
                ))}
                {/* El punto del medio, lleno: de ahí se la lleva entera. Del
                    cuerpo también se puede, pero no se veía que se podía (el
                    usuario, 30/12/2026: "falta algo en el centro para mover
                    todo junto"). */}
                <circle
                  cx={(vigaElegida.a.x + vigaElegida.b.x) / 2}
                  cy={(vigaElegida.a.y + vigaElegida.b.y) / 2}
                  r={6 * u}
                  fill={ACENTO}
                  stroke="#ffffff"
                  strokeWidth={2 * u}
                  style={{ cursor: "move" }}
                  onPointerDown={(e) =>
                    agarrar(e, { tipo: "vigaEntera", id: vigaElegida.id, inicio: aPlano(e) })
                  }
                >
                  <title>Mover la viga entera</title>
                </circle>
              </>
            )}
            {/* Las dos puntas de la baranda elegida: de ahí se la estira. */}
            {herramienta === "seleccionar" && tramoElegido && (
              <>
                {[tramoElegido.a, tramoElegido.b].map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={6 * u}
                    fill="#ffffff"
                    stroke={ACENTO}
                    strokeWidth={2 * u}
                    style={{ cursor: "move" }}
                    onPointerDown={(e) =>
                      agarrar(e, {
                        tipo: "puntaDeBaranda",
                        id: tramoElegido.id,
                        punta: i === 0 ? "a" : "b",
                      })
                    }
                  />
                ))}
              </>
            )}
            {herramienta === "seleccionar" && columnaElegida && (
              <circle
                cx={columnaElegida.p.x}
                cy={columnaElegida.p.y}
                r={3.5 * u}
                fill="#ffffff"
                stroke={ACENTO}
                strokeWidth={1.5 * u}
                style={{ pointerEvents: "none" }}
              />
            )}
            {/* Las esquinas de la columna elegida: agarrada de una, esa es la
                que se pega a las esquinas, a las caras y a las guías. */}
            {herramienta === "seleccionar" &&
              columnaElegida &&
              tocableDeEstructura === "auto" &&
              (huellas.get(columnaElegida.id) ?? []).map((q, i) => (
                <rect
                  key={`esquina-de-columna-${i}`}
                  x={q.x - 4 * u}
                  y={q.y - 4 * u}
                  width={8 * u}
                  height={8 * u}
                  fill="#ffffff"
                  stroke={ACENTO}
                  strokeWidth={1.5 * u}
                  style={{ cursor: "move" }}
                  onPointerDown={(e) => {
                    const p = aPlano(e);
                    agarrar(e, {
                      tipo: "columna",
                      id: columnaElegida.id,
                      corrida: { x: p.x - q.x, y: p.y - q.y },
                      alAncla: { x: columnaElegida.p.x - q.x, y: columnaElegida.p.y - q.y },
                    });
                  }}
                />
              ))}
            {/* Las esquinas de la escalera elegida: igual, la que se agarra es
                la que se pega. La escalera se mueve entera. */}
            {escaleraElegida &&
              tocableDeEstructura === "auto" &&
              ve("estructura") &&
              (calculosDeEscaleras.get(escaleraElegida.id)?.vertices ?? []).map((q, i) => (
                <rect
                  key={`esquina-de-escalera-${i}`}
                  x={q.x - 4 * u}
                  y={q.y - 4 * u}
                  width={8 * u}
                  height={8 * u}
                  fill="#ffffff"
                  stroke={ACENTO}
                  strokeWidth={1.5 * u}
                  style={{ cursor: "move" }}
                  onPointerDown={(e) => {
                    const p = aPlano(e);
                    agarrar(e, {
                      tipo: "escalera",
                      id: escaleraElegida.id,
                      corrida: { x: p.x - q.x, y: p.y - q.y },
                      alAncla: { x: escaleraElegida.p.x - q.x, y: escaleraElegida.p.y - q.y },
                    });
                  }}
                />
              ))}
            {/* Las esquinas de la base elegida: la que se agarra es la que se
                pega. La base se mueve entera. */}
            {baseElegida &&
              tocableDeEstructura === "auto" &&
              ve("estructura") &&
              (calculosDeBases.get(baseElegida.id)?.contorno ?? []).map((q, i) => (
                <rect
                  key={`esquina-de-base-${i}`}
                  x={q.x - 4 * u}
                  y={q.y - 4 * u}
                  width={8 * u}
                  height={8 * u}
                  fill="#ffffff"
                  stroke={ACENTO}
                  strokeWidth={1.5 * u}
                  style={{ cursor: "move" }}
                  onPointerDown={(e) => {
                    const p = aPlano(e);
                    agarrar(e, {
                      tipo: "base",
                      id: baseElegida.id,
                      corrida: { x: p.x - q.x, y: p.y - q.y },
                      alAncla: { x: baseElegida.p.x - q.x, y: baseElegida.p.y - q.y },
                    });
                  }}
                />
              ))}
            {herramienta === "seleccionar" &&
              mpp !== null &&
              cotasDeLoElegido.map((c, i) => (
                <CotaAlLadoEditable
                  key={`${seleccion?.id}-${i}`}
                  cota={c}
                  mpp={mpp}
                  u={u}
                  alCambiar={(metros) => llevarACota(c, metros)}
                />
              ))}

            {/* Las líneas auxiliares, encima de todo para que se vean, de
                borde a borde de lo que se ve. */}
            {dibujo.auxiliares.map((l) => {
              const x0 = v.x;
              const y0 = v.y;
              const x1 = v.x + (tamano ? tamano.w / v.k : imagen.ancho);
              const y1 = v.y + (tamano ? tamano.h / v.k : imagen.alto);
              return (
                <line
                  key={l.id}
                  x1={l.horizontal ? x0 : l.en}
                  y1={l.horizontal ? l.en : y0}
                  x2={l.horizontal ? x1 : l.en}
                  y2={l.horizontal ? l.en : y1}
                  stroke={AUXILIAR}
                  strokeWidth={1 * u}
                  strokeDasharray={`${10 * u} ${4 * u} ${2 * u} ${4 * u}`}
                  style={{ pointerEvents: "none" }}
                />
              );
            })}

            {/* Las guías: contra qué esquina quedó alineado lo que se
                marca o se mueve. */}
            {guias.map((g, i) => (
              <g key={i} style={{ pointerEvents: "none" }}>
                <line
                  x1={g.desde.x}
                  y1={g.desde.y}
                  x2={g.hasta.x}
                  y2={g.hasta.y}
                  stroke={CELESTE}
                  strokeWidth={1.2 * u}
                  strokeDasharray={`${6 * u} ${4 * u}`}
                />
                <circle cx={g.desde.x} cy={g.desde.y} r={3 * u} fill={CELESTE} />
              </g>
            ))}

            {/* Dónde va a caer el próximo punto. Lleno cuando se pegó a algo:
                es la diferencia entre una esquina cerrada y una que casi. */}
            {marcando && cursor && (
              <circle
                cx={cursor.punto.x}
                cy={cursor.punto.y}
                r={5 * u}
                fill={cursor.iman ? ACENTO : "none"}
                stroke={ACENTO}
                strokeWidth={1.5 * u}
                style={{ pointerEvents: "none" }}
              />
            )}
          </svg>

          {/* Las manijas de las líneas auxiliares, en el medio de cada borde:
              se arrastran hacia el plano y sale una línea. */}
          {(
            [
              { lado: "top", horizontal: true },
              { lado: "bottom", horizontal: true },
              { lado: "left", horizontal: false },
              { lado: "right", horizontal: false },
            ] as const
          ).map(({ lado, horizontal }) => (
            <div
              key={lado}
              role="button"
              aria-label={`Sacar una línea auxiliar ${horizontal ? "horizontal" : "vertical"}`}
              title={`Arrastrá hacia el plano: sale una línea auxiliar ${
                horizontal ? "horizontal" : "vertical"
              }. Para borrarla, llevala afuera del plano o hacele doble clic con Seleccionar.`}
              onPointerDown={(e) => agarrarAuxiliar(e, horizontal)}
              style={{
                ...manijaDeAuxiliar,
                ...(horizontal
                  ? { [lado]: "3px", left: "50%", width: "34px", height: "14px", transform: "translateX(-50%)" }
                  : { [lado]: "3px", top: "50%", width: "14px", height: "34px", transform: "translateY(-50%)" }),
                cursor: horizontal ? "row-resize" : "col-resize",
              }}
            >
              <span
                style={{
                  ...(horizontal ? { width: "20px", height: 0, borderTop: `2px dashed ${AUXILIAR}` } : { width: 0, height: "20px", borderLeft: `2px dashed ${AUXILIAR}` }),
                }}
              />
            </div>
          ))}

        </div>

        <aside style={panel}>
          <div style={mesa.solapasDeMesa} role="tablist">
            {SOLAPAS.map((s) => (
              <button
                key={s.valor}
                type="button"
                role="tab"
                aria-selected={solapa === s.valor}
                onClick={() => setSolapa(s.valor)}
                style={solapa === s.valor ? mesa.solapaDeMesaActiva : mesa.solapaDeMesa}
              >
                {s.nombre}
              </button>
            ))}
          </div>

          {/* Lo que se elige o se está por dibujar: es lo que más se mira, y
              por eso es la solapa que se abre sola al tocar algo. */}
          <div style={solapa === "propiedades" ? contenidoDeSolapa : oculto}>
            {sinPropiedades && (
              <p style={nota}>
                Nada seleccionado. Tocá algo del plano para ver sus datos, o elegí una herramienta
                para dibujar.
              </p>
            )}

            {herramienta === "boca" && (
              <OpcionesDeBoca en="muro" molde={moldeDeBoca} tareas={tareasDeLaBoca} bocas={bocas} alCambiar={setMoldeDeBoca} />
            )}
            {herramienta === "centro" && (
              <OpcionesDeBoca
                en="techo"
                molde={moldeDeCentro}
                tareas={tareasDeLaBoca}
                bocas={bocas}
                alCambiar={setMoldeDeCentro}
              />
            )}
            {herramienta === "debiles" && (
              <OpcionesDeBoca en={null} molde={moldeDeDebil} tareas={tareasDeLaBoca} bocas={bocas} alCambiar={setMoldeDeDebil} />
            )}
            {herramienta === "tablero" && (
              <OpcionesDeBoca
                en="muro"
                molde={moldeDeTablero}
                tareas={tareasDeLaBoca}
                bocas={bocas}
                alCambiar={setMoldeDeTablero}
              />
            )}
            {bocaElegida && (
              <FichaDeBoca
                boca={bocaElegida}
                tareas={tareasDeLaBoca}
                bocas={bocas}
                alturaDelCentro={bocaElegida.en === "techo" ? alturaDeCentro(bocaElegida.p) : null}
                otrasSinTarea={
                  bocas.filter((b) => b.id !== bocaElegida.id && b.simbolo === bocaElegida.simbolo && b.tarea === null)
                    .length
                }
                alCambiar={(cambios) => cambiarBoca(bocaElegida.id, cambios)}
                alPonerATodas={() =>
                  cambiar(
                    conBocas(
                      bocas.map((b) =>
                        b.simbolo === bocaElegida.simbolo && b.tarea === null ? { ...b, tarea: bocaElegida.tarea } : b
                      )
                    )
                  )
                }
                alBorrar={borrarSeleccion}
              />
            )}

            {herramienta === "escala" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Escala</h3>
                {reglaMarcada ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      aplicarEscala();
                    }}
                    style={campo}
                  >
                    <span style={rotulo}>Metros entre los dos puntos</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      autoFocus
                      value={metrosDeRegla}
                      onChange={(e) => setMetrosDeRegla(e.target.value)}
                      style={ui.input}
                    />
                    <button
                      type="submit"
                      disabled={!(Number(metrosDeRegla.replace(",", ".")) > 0)}
                      style={ui.button}
                    >
                      Aplicar escala
                    </button>
                  </form>
                ) : (
                  <p style={nota}>
                    {escala
                      ? `Marcada sobre ${formatMetros(escala.metros)}. Marcar dos puntos de nuevo la reemplaza y rehace todas las medidas.`
                      : "Sin escala todavía: se puede dibujar, pero nada mide."}
                  </p>
                )}
                {!reglaMarcada && escalasDeOtras.length > 0 && (
                  <div style={{ ...campo, marginTop: "12px" }}>
                    <span style={rotulo}>La de otra planta</span>
                    {escalasDeOtras.map((o) =>
                      o.igual ? (
                        <p key={o.id} style={nota}>
                          Es la misma que la de <strong>{o.nombre}</strong>.
                        </p>
                      ) : (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => {
                            cambiar({ dibujo, escala: o.escala });
                            elegirHerramienta("seleccionar");
                          }}
                          style={ui.secondaryButton}
                        >
                          Usar la de {o.nombre}
                        </button>
                      )
                    )}
                    <p style={nota}>
                      Sirve si este plano está dibujado a la misma escala que el otro (los dos a 1:100, por
                      ejemplo), aunque la hoja sea de otro tamaño.
                    </p>
                  </div>
                )}
              </section>
            )}

            {herramienta === "enderezar" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Enderezar el plano</h3>
                <p style={nota}>
                  Marcá dos puntos sobre una línea que tendría que ser derecha: una medianera, el frente. Se
                  pegan a las esquinas y a las líneas del plano. El plano gira lo justo para dejarla horizontal o
                  vertical, con todo lo dibujado encima, y se guarda en el momento.
                </p>
                {calco && (
                  <p style={nota}>
                    El calco de <strong style={{ color: CALCO }}>{calco.nombre}</strong> queda a la vista para
                    comparar; la línea se marca sobre este plano.
                  </p>
                )}
                {girandoPlano && <p style={nota}>Enderezando el plano y lo dibujado…</p>}
                <button
                  type="button"
                  disabled={girandoPlano}
                  onClick={() => {
                    setEnCurso([]);
                    elegirHerramienta(calcoDe ? "guia" : "seleccionar");
                  }}
                  style={ui.secondaryButton}
                >
                  Cancelar
                </button>
              </section>
            )}

            {herramienta === "guia" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Punto guía</h3>
                <p style={nota}>
                  Marcá <strong>el mismo lugar del edificio en todas las plantas</strong>: la esquina de una
                  medianera o el eje de una columna que sube por todos los pisos. El 3D las apila por ese punto,
                  así quedan alineadas en vertical aunque cada plano tenga otro encuadre.
                </p>
                {calco ? (
                  <p style={nota}>
                    Calcando contra <strong style={{ color: CALCO }}>{calco.nombre}</strong>:{" "}
                    <strong>agarrá su mira</strong> (el círculo magenta) y soltala en el mismo lugar de este plano:
                    se pega a las esquinas. Desde cualquier otro lado, el calco se corre entero para ajustarlo. El
                    punto guía de esta planta queda en el mismo lugar del edificio.
                  </p>
                ) : (
                  <p style={nota}>
                    {dibujo.guia
                      ? "Marcado. Otro clic lo corre a ese lugar."
                      : "Todavía no está marcado en esta planta: hacé clic en el plano, o calcá contra otra planta que ya lo tenga."}
                  </p>
                )}
                {otrasPlantas.some((o) => o.calco) && (
                  <div style={{ ...campo, marginTop: "4px" }}>
                    <span style={rotulo}>Calcar contra otra planta</span>
                    {mpp === null ? (
                      <p style={nota}>Marcá primero la escala de esta planta: sin ella no se puede superponer.</p>
                    ) : (
                      otrasPlantas
                        .filter((o) => o.calco)
                        .map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => calcarContra(calcoDe === o.id ? null : o.id)}
                            style={calcoDe === o.id ? { ...ui.secondaryButton, borderColor: CALCO, color: CALCO } : ui.secondaryButton}
                          >
                            {calcoDe === o.id ? `Dejar de calcar ${o.nombre}` : `Calcar contra ${o.nombre}`}
                          </button>
                        ))
                    )}
                  </div>
                )}
                {/* Si la lámina tiene el lote para otro lado, se gira el
                    plano —el PDF y lo dibujado— de a un cuarto, debajo del
                    calco, hasta que quede como el edificio: así se dibuja
                    derecho (`girarElPlano`). */}
                {calco && (
                  <div style={{ ...campo, marginTop: "4px" }}>
                    <span style={rotulo}>Girar el plano de esta planta</span>
                    {controlesDeGiro("calco")}
                  </div>
                )}
                {dibujo.guia && (
                  <button
                    type="button"
                    onClick={() => cambiar({ escala, dibujo: { ...dibujo, guia: null } })}
                    style={ui.secondaryButton}
                  >
                    Quitar el punto guía
                  </button>
                )}
                {otrasPlantas.length > 0 && (
                  <div style={{ ...campo, marginTop: "12px" }}>
                    <span style={rotulo}>En las otras plantas</span>
                    {otrasPlantas.map((o) => (
                      <p key={o.id} style={{ ...nota, margin: 0 }}>
                        {o.conGuia ? "✓" : "—"} {o.nombre}
                        {o.conGuia ? "" : ": sin marcar"}
                      </p>
                    ))}
                    <p style={nota}>
                      Mientras falte en alguna, el 3D las apila a todas por la esquina de su dibujo, como antes.
                    </p>
                  </div>
                )}
              </section>
            )}

            {herramienta === "copiar" && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono={
                    copiado?.de === "muro" ? "muro" : copiado?.de === "abertura" ? "abertura" : copiado ? "ambiente" : "copiar"
                  }
                  color={copiado?.de === "muro" ? LADRILLO : copiado ? "#3b6fb6" : "#9a9a9a"}
                  titulo={
                    copiado?.de === "muro"
                      ? copiado.tipo
                        ? mapaDeTipos.get(copiado.tipo)?.nombre ?? "Muro"
                        : copiado.tarea
                          ? tipoPorId.get(copiado.tarea)?.nombre ?? "Muro"
                          : "Muro sin tipo"
                      : copiado?.de === "abertura"
                        ? copiado.nombre || NOMBRE_TIPO[copiado.tipo]
                        : copiado?.de === "ambiente"
                          ? copiado.nombre || "Ambiente"
                          : "Copiar"
                  }
                  detalle={copiado ? "Tocá los que van igual" : "Tocá un muro, una abertura o un ambiente"}
                >
                  {copiado && <BotonIcono icono="quitar" nombre="Tomar otro" onClick={() => setCopiado(null)} />}
                </Encabezado>
                {copiado?.de === "muro" && (
                  <Seccion titulo="Se lleva">
                    <Fila icono="espesor" nombre="Espesor">
                      <Pastilla>{formatEspesor(copiado.espesor)}</Pastilla>
                    </Fila>
                    <Fila icono="altura" nombre="Altura">
                      <Pastilla apagada={copiado.altura === null}>
                        {copiado.altura === null ? formatMedida(alturaDePlanta) : formatMedida(copiado.altura)}
                      </Pastilla>
                    </Fila>
                    <Fila icono="zocalo" nombre="Zócalos">
                      <Pastilla apagada={!copiado.zocalo.exterior && !copiado.zocalo.interior}>
                        {[copiado.zocalo.exterior, copiado.zocalo.interior]
                          .map((z) => (z ? nombreDeCapa.get(z) ?? "?" : "—"))
                          .join(" / ")}
                      </Pastilla>
                    </Fila>
                    <Fila icono="capa" nombre="Capas">
                      <Pastilla apagada={copiado.capas.length === 0}>
                        <span style={{ display: "flex", gap: "3px" }}>
                          {[...new Set(copiado.capas.map((c) => c.capaId))].map((id) => {
                            const tarea = dibujo.capas.find((c) => c.id === id)?.tarea;
                            return (
                              <span
                                key={id}
                                title={tarea ? nombreDeCapa.get(tarea) ?? "?" : "Sin tarea"}
                                style={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: 2,
                                  background: tarea ? colorDeCapa(tarea) : "#9a9a9a",
                                }}
                              />
                            );
                          })}
                        </span>
                        {new Set(copiado.capas.map((c) => c.capaId)).size || "ninguna"}
                      </Pastilla>
                    </Fila>
                  </Seccion>
                )}
                {copiado?.de === "abertura" && (
                  <Seccion titulo="Se lleva">
                    <Fila icono="espesor" nombre="Medidas">
                      <Pastilla>
                        {formatMedida(copiado.ancho)} × {formatMedida(copiado.alto)}
                      </Pastilla>
                    </Fila>
                    {copiado.tipo === "ventana" ? (
                      <>
                        <Fila icono="altura" nombre="Antepecho">
                          <Pastilla apagada={copiado.antepecho === null}>
                            {copiado.antepecho === null ? "—" : formatMedida(copiado.antepecho)}
                          </Pastilla>
                        </Fila>
                        <Fila icono="abertura" nombre="Abre">
                          <Pastilla apagada={copiado.apertura === null}>
                            {copiado.apertura === null
                              ? "—"
                              : `${nombreDeApertura(copiado.apertura)}${copiado.hojas ? ` · ${copiado.hojas}` : ""}`}
                          </Pastilla>
                        </Fila>
                      </>
                    ) : (
                      <Fila icono="abertura" nombre="Mano">
                        <Pastilla>{copiado.mano === "izquierda" ? "Izquierda" : "Derecha"}</Pastilla>
                      </Fila>
                    )}
                  </Seccion>
                )}
                {copiado?.de === "ambiente" && (
                  <Seccion titulo="Se lleva">
                    <Fila icono="piso" nombre="Piso">
                      <Pastilla apagada={copiado.piso.length === 0}>
                        {copiado.piso.length === 0 ? "—" : resumenDeCapas(copiado.piso, nombreDeCapa)}
                      </Pastilla>
                    </Fila>
                    <Fila icono="tipo" nombre="Cielorraso">
                      <Pastilla apagada={copiado.cielorraso.length === 0}>
                        {copiado.cielorraso.length === 0 ? "—" : resumenDeCapas(copiado.cielorraso, nombreDeCapa)}
                        {copiado.alturaCielorraso !== null && ` · ${formatMedida(copiado.alturaCielorraso)}`}
                      </Pastilla>
                    </Fila>
                  </Seccion>
                )}
              </section>
            )}

            {herramienta === "esquina" && avisoDeEsquina && (
              <section style={bloque}>
                <p style={alerta}>{avisoDeEsquina}</p>
              </section>
            )}

            {herramienta === "medir" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Medir</h3>
                {mpp === null ? (
                  <p style={nota}>Sin escala no hay qué medir: marcala primero.</p>
                ) : medicion ? (
                  <>
                    <Renglon nombre="Distancia" fuerte>
                      {formatMetros(distancia(medicion.a, medicion.b) * mpp)}
                    </Renglon>
                    {/* Los dos catetos: de una diagonal, lo que se suele querer
                        saber es cuánto corre para cada lado. */}
                    {Math.abs(medicion.b.x - medicion.a.x) > 1e-6 &&
                      Math.abs(medicion.b.y - medicion.a.y) > 1e-6 && (
                        <>
                          <Renglon nombre="En horizontal">
                            {formatMetros(Math.abs(medicion.b.x - medicion.a.x) * mpp)}
                          </Renglon>
                          <Renglon nombre="En vertical">
                            {formatMetros(Math.abs(medicion.b.y - medicion.a.y) * mpp)}
                          </Renglon>
                        </>
                      )}
                  </>
                ) : (
                  <p style={nota}>Es sólo para consultar: no se guarda ni cambia el dibujo.</p>
                )}
              </section>
            )}

            {herramienta === "abertura" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Abertura a colocar</h3>
                <label style={campo}>
                  <span style={rotulo}>Tipo</span>
                  <select
                    value={tipoAbertura}
                    onChange={(e) => setTipoAbertura(e.target.value as TipoAbertura)}
                    style={ui.input}
                  >
                    <option value="puerta">Puerta</option>
                    <option value="ventana">Ventana</option>
                  </select>
                </label>
                <label style={campo}>
                  <span style={rotulo}>Tipología</span>
                  <select
                    value={aberturaDelMolde ? aberturaDelMolde.nombre : NUEVO_TIPO}
                    onChange={(e) => {
                      const t = tiposDeAberturas.find(
                        (x) => x.tipo === tipoAbertura && x.nombre === e.target.value
                      );
                      if (t) usarTipoDeAbertura(t);
                      else nuevoTipoDeAbertura();
                    }}
                    style={ui.input}
                  >
                    {tiposDeAberturas
                      .filter((t) => t.tipo === tipoAbertura)
                      .map((t) => (
                        <option key={t.nombre} value={t.nombre}>
                          {t.nombre} · {formatMedidaFina(t.ancho)} × {formatMedidaFina(t.alto)}
                          {t.tipo === "puerta" && t.marco !== null ? ` · marco ${formatEspesor(t.marco)}` : ""}
                        </option>
                      ))}
                    <option value={NUEVO_TIPO}>+ Nuevo tipo</option>
                  </select>
                </label>
                {!aberturaDelMolde && (
                  <label style={campo}>
                    <span style={rotulo}>Nombre</span>
                    <input
                      type="text"
                      value={molde.nombre}
                      onChange={(e) => cambiarMolde("nombre", e.target.value)}
                      style={ui.input}
                    />
                  </label>
                )}
                <div style={dosCampos}>
                  <label style={campo}>
                    <span style={rotulo}>Ancho (m)</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={molde.ancho}
                      onChange={(e) => medirMolde("ancho", e.target.value)}
                      style={ui.input}
                    />
                  </label>
                  <label style={campo}>
                    <span style={rotulo}>Alto (m)</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={molde.alto}
                      onChange={(e) => medirMolde("alto", e.target.value)}
                      style={ui.input}
                    />
                  </label>
                </div>
                {tipoAbertura === "ventana" && (
                  <CamposDeApertura
                    apertura={molde.apertura}
                    hojas={molde.hojas}
                    alCambiar={cambiarDelMolde}
                  />
                )}
                {tipoAbertura === "ventana" && (
                  <label style={campo}>
                    <span style={rotulo}>Antepecho (m)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={molde.antepecho}
                      onChange={(e) => cambiarMolde("antepecho", e.target.value)}
                      style={ui.input}
                    />
                  </label>
                )}
                {tipoAbertura === "puerta" && (
                  <>
                    <label style={campo}>
                      <span style={rotulo}>Marco</span>
                      <SelectorDeMarco
                        key={molde.nombre}
                        valor={molde.marco}
                        alCambiar={(marco) => cambiarDelMolde({ marco })}
                      />
                    </label>
                    <CampoMano
                      valor={molde.mano}
                      alCambiar={(mano) =>
                        setMoldes({ ...moldes, puerta: { ...moldes.puerta, mano } })
                      }
                    />
                  </>
                )}
                <TareasDeAbertura
                  tareas={molde.tareas}
                  catalogo={tareasDelCatalogo}
                  alCambiar={(tareas) => cambiarDelMolde({ tareas })}
                />
                {dibujo.muros.length === 0 && (
                  <p style={nota}>Una abertura va sobre un muro: primero hay que trazar alguno.</p>
                )}
              </section>
            )}

            {aberturaElegida && (
              <section style={bloque}>
                <h3 style={tituloBloque}>{NOMBRE_TIPO[aberturaElegida.tipo]} seleccionada</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={aberturaElegida.nombre}
                    onChange={(e) => renombrarAbertura(aberturaElegida, e.target.value)}
                    style={ui.input}
                  />
                </label>
                <div style={dosCampos}>
                  <label style={campo}>
                    <span style={rotulo}>Ancho (m)</span>
                    <CampoMetros
                      key={aberturaElegida.id}
                      valor={aberturaElegida.ancho}
                      alCambiar={(n) => medirTipo(aberturaElegida, "ancho", n)}
                    />
                  </label>
                  <label style={campo}>
                    <span style={rotulo}>Alto (m)</span>
                    <CampoMetros
                      key={aberturaElegida.id}
                      valor={aberturaElegida.alto}
                      alCambiar={(n) => medirTipo(aberturaElegida, "alto", n)}
                    />
                  </label>
                </div>
                {aberturaElegida.tipo === "ventana" && (
                  <CamposDeApertura
                    apertura={aberturaElegida.apertura}
                    hojas={aberturaElegida.hojas}
                    alCambiar={(cambios) => cambiarTipo(aberturaElegida, cambios)}
                  />
                )}
                {delMismoTipo > 1 && (
                  <p style={nota}>
                    Las {delMismoTipo} «{aberturaElegida.nombre}» son el mismo tipo: cambian juntas.
                  </p>
                )}
                {aberturaElegida.tipo === "ventana" && (
                  <label style={campo}>
                    <span style={rotulo}>Antepecho (m)</span>
                    <CampoMetros
                      key={aberturaElegida.id}
                      valor={aberturaElegida.antepecho}
                      desdeCero
                      alCambiar={(antepecho) => cambiarAbertura(aberturaElegida.id, { antepecho })}
                    />
                    {aberturaElegida.antepecho === null && (
                      <span style={nota}>Sin cargar: del piso a donde arranca la ventana.</span>
                    )}
                  </label>
                )}
                {alturaDeSuMuro > 0 &&
                  (aberturaElegida.antepecho ?? 0) + aberturaElegida.alto > alturaDeSuMuro + 1e-9 && (
                    <p style={alerta}>
                      Llega a {formatMetros((aberturaElegida.antepecho ?? 0) + aberturaElegida.alto)} y
                      su muro mide {formatMetros(alturaDeSuMuro)} de piso a techo.
                    </p>
                  )}
                {aberturaElegida.tipo === "puerta" && (
                  <>
                    <label style={campo}>
                      <span style={rotulo}>Marco</span>
                      <SelectorDeMarco
                        key={aberturaElegida.id}
                        valor={aberturaElegida.marco}
                        alCambiar={(marco) => cambiarTipo(aberturaElegida, { marco })}
                      />
                    </label>
                    <CampoMano
                      valor={aberturaElegida.mano ?? "derecha"}
                      alCambiar={(mano) => cambiarAbertura(aberturaElegida.id, { mano })}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        cambiarAbertura(aberturaElegida.id, {
                          lado: aberturaElegida.lado === 1 ? -1 : 1,
                        })
                      }
                      style={botonChico}
                    >
                      Abrir hacia el otro lado
                    </button>
                  </>
                )}
                <TareasDeAbertura
                  tareas={aberturaElegida.tareas}
                  catalogo={tareasDelCatalogo}
                  alCambiar={(tareas) => cambiarTipo(aberturaElegida, { tareas })}
                />
                <Renglon nombre="Vano">
                  {formatM2(aberturaElegida.ancho * aberturaElegida.alto)}
                </Renglon>
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar {NOMBRE_TIPO[aberturaElegida.tipo].toLowerCase()}
                </button>
              </section>
            )}

            {herramienta === "capa" && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="capa"
                  color={moldeDeCapa.tarea ? colorDeCapa(moldeDeCapa.tarea) : "#9a9a9a"}
                  titulo="Capa nueva"
                  detalle={capaAMano ? "A mano, sobre las caras" : "Por todo el perímetro"}
                />
                <Seccion titulo="Cómo">
                  <Fila icono="capa" nombre="Se pone">
                    <Segmentado
                      valor={capaAMano ? "mano" : "ambiente"}
                      opciones={[
                        { valor: "ambiente", nombre: "Por ambiente", figura: <FiguraDeModo aMano={false} /> },
                        { valor: "mano", nombre: "A mano", figura: <FiguraDeModo aMano /> },
                      ]}
                      alCambiar={(m) => {
                        setCapaAMano(m === "mano");
                        setPuntosDeCapa([]);
                      }}
                    />
                  </Fila>
                </Seccion>
                <Seccion titulo="Capa">
                  <CamposDeCapa
                    capa={moldeDeCapa}
                    tareas={tareasDeCapa}
                    alto={alturaDePlanta}
                    alCambiar={(cambios) => setMoldeDeCapa({ ...moldeDeCapa, ...cambios })}
                  />
                </Seccion>
                {capaAMano && puntosDeCapa.length > 1 && (
                  <button type="button" onClick={terminarCapaAMano} style={botonChico}>
                    Terminar
                  </button>
                )}
              </section>
            )}

            {herramienta === "cajon" && !cajonElegido && (
              <section style={bloqueDePanel}>
                <Encabezado icono="cajon" color="#6b6b6b" titulo="Cajón nuevo" detalle="Su contorno, como un ambiente" />
                <Seccion titulo="Cajón">
                  <Fila icono="altura" nombre="Fondo">
                    <CampoNumero
                      valor={moldeDeCajon.fondo}
                      unidad="m"
                      paso={0.05}
                      vacio={formatMedida(Math.max(alturaDePlanta - 0.2, 0.1))}
                      alCambiar={(fondo) => setMoldeDeCajon({ ...moldeDeCajon, fondo: fondo && fondo > 0 ? fondo : null })}
                    />
                  </Fila>
                </Seccion>
                <Seccion titulo="Capas" cuenta={moldeDeCajon.capas.length}>
                  <EditorDeCapas
                    capas={moldeDeCajon.capas}
                    disponibles={capasDisponibles}
                    primero={RUBROS_DE_CIELORRASO}
                    conTotal
                    alCambiar={(capas) => setMoldeDeCajon({ ...moldeDeCajon, capas })}
                  />
                </Seccion>
              </section>
            )}

            {cajonElegido && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="cajon"
                  color="#6b6b6b"
                  titulo="Cajón"
                  detalle={
                    medidaDelCajon?.ambienteId
                      ? dibujo.ambientes.find((a) => a.id === medidaDelCajon.ambienteId)?.nombre || "Ambiente sin nombre"
                      : "Sin ambiente"
                  }
                >
                  <BotonIcono icono="borrar" nombre="Borrar cajón" peligro onClick={borrarSeleccion} />
                </Encabezado>
                <Seccion titulo="Cajón">
                  <Fila icono="altura" nombre="Fondo">
                    <CampoNumero
                      key={cajonElegido.id}
                      valor={cajonElegido.fondo}
                      unidad="m"
                      paso={0.05}
                      alCambiar={(fondo) => fondo !== null && fondo > 0 && cambiarCajon(cajonElegido.id, { fondo })}
                    />
                  </Fila>
                  <Fila icono="cajon" nombre="Frente">
                    <Pastilla apagada>{formatMedida(medidaDelCajon?.alto ?? 0)} m</Pastilla>
                  </Fila>
                </Seccion>
                <Seccion titulo="Capas" cuenta={cajonElegido.capas.length}>
                  <EditorDeCapas
                    capas={cajonElegido.capas}
                    disponibles={capasDisponibles}
                    primero={RUBROS_DE_CIELORRASO}
                    conTotal
                    alCambiar={(capas) => cambiarCajon(cajonElegido.id, { capas })}
                  />
                </Seccion>
                {medidaDelCajon && (
                  <Medidas
                    valores={[
                      { valor: formatM2(medidaDelCajon.area), nombre: "fondo" },
                      { valor: formatMetros(medidaDelCajon.frentes), nombre: "de frente" },
                      { valor: formatM2(medidaDelCajon.superficie), nombre: "en total" },
                    ]}
                  />
                )}
              </section>
            )}

            {herramienta === "construccion" && !superficieElegida && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="ambiente"
                  color={COLOR_DE_OBRA}
                  titulo="Construcción nueva"
                  detalle={NOMBRE_DE_TIPO[moldeDeSuperficie.tipo]}
                />
                <Seccion titulo="Superficie">
                  <Fila icono="nombre" nombre="Nombre">
                    <input
                      type="text"
                      value={moldeDeSuperficie.nombre}
                      placeholder="Planta baja"
                      onChange={(e) => setMoldeDeSuperficie({ ...moldeDeSuperficie, nombre: e.target.value })}
                      aria-label="Nombre de la superficie"
                      style={textoEnPastilla}
                    />
                  </Fila>
                  <Fila icono="tipo" nombre="Tipo">
                    <Desplegable
                      valor={moldeDeSuperficie.tipo}
                      opciones={TIPOS_DE_SUPERFICIE}
                      alCambiar={(tipo) => setMoldeDeSuperficie({ ...moldeDeSuperficie, tipo })}
                    />
                  </Fila>
                </Seccion>
              </section>
            )}

            {herramienta === "lote" && !superficieElegida && (
              <section style={bloqueDePanel}>
                <Encabezado icono="ambiente" color={COLOR_DEL_LOTE} titulo="Lote nuevo" />
              </section>
            )}

            {herramienta === "superficie" && !superficieElegida && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="ambiente"
                  color={COLOR_DE_SUPERFICIE[moldeDeSuperficie.tipo]}
                  titulo="Superficie nueva"
                  detalle={`Se vende al ${formatPorcentaje(venta.porcentajes[moldeDeSuperficie.tipo])}`}
                />
                <Seccion titulo="Superficie">
                  <Fila icono="nombre" nombre="Nombre">
                    <input
                      type="text"
                      value={moldeDeSuperficie.nombre}
                      placeholder="Depto 1A"
                      onChange={(e) => setMoldeDeSuperficie({ ...moldeDeSuperficie, nombre: e.target.value })}
                      aria-label="Nombre de la superficie"
                      style={textoEnPastilla}
                    />
                  </Fila>
                  <Fila icono="ambiente" nombre="Unidad">
                    <ElegirUnidad
                      valor={moldeDeSuperficie.unidad}
                      unidades={unidadesDeLaObra}
                      alCambiar={(unidad) => setMoldeDeSuperficie({ ...moldeDeSuperficie, unidad })}
                    />
                  </Fila>
                  <Fila icono="tipo" nombre="Tipo">
                    <Desplegable
                      valor={moldeDeSuperficie.tipo}
                      opciones={TIPOS_DE_SUPERFICIE}
                      alCambiar={(tipo) => setMoldeDeSuperficie({ ...moldeDeSuperficie, tipo })}
                    />
                  </Fila>
                </Seccion>
              </section>
            )}

            {herramienta === "cochera" && !superficieElegida && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="ambiente"
                  color={COLOR_DE_SUPERFICIE[moldeDeSuperficie.tipo]}
                  titulo={siguienteCochera(unidadesDeLaPlanta)}
                  detalle={moldeDeSuperficie.acostada ? "5 × 2,5 m" : "2,5 × 5 m"}
                />
                <Seccion titulo="Cochera">
                  <Fila icono="tipo" nombre="Tipo">
                    <Desplegable
                      valor={moldeDeSuperficie.tipo}
                      opciones={TIPOS_DE_SUPERFICIE}
                      alCambiar={(tipo) => setMoldeDeSuperficie({ ...moldeDeSuperficie, tipo })}
                    />
                  </Fila>
                  <Fila icono="ambiente" nombre="Sentido">
                    <Desplegable
                      valor={moldeDeSuperficie.acostada ? "acostada" : "parada"}
                      opciones={SENTIDOS_DE_COCHERA}
                      alCambiar={(s) => setMoldeDeSuperficie({ ...moldeDeSuperficie, acostada: s === "acostada" })}
                    />
                  </Fila>
                </Seccion>
              </section>
            )}

            {varios && varios.piezas.length > 0 && !varios.rectangulo && (() => {
              const pegando = herramienta === "pegar" ? varios.copia : undefined;
              const cambiarCopia = (cambios: Partial<NonNullable<Varios["copia"]>>) =>
                pegando && setSeleccion({ ...varios, copia: { ...pegando, ...cambios } });
              const espejar = (copia: boolean) => (eje: "vertical" | "horizontal" | "linea" | "medio") =>
                eje === "linea" || eje === "medio"
                  ? empezarEje(varios.piezas, copia, eje === "medio")
                  : espejarSobreEje(varios.piezas, eje, copia);
              // Unir las vigas elegidas en un punto (pedido del usuario,
              // 30/12/2026): las que llegan a una columna cada una hasta
              // donde se la dibujó. Las que quedan a más de un metro y medio
              // del cruce no se mueven: se eligieron de más.
              const vigasElegidas = varios.piezas.filter((p) => p.tipo === "viga").map((p) => p.id);
              const unirVigas = () => {
                const union = unirEnUnPunto(estructura.vigas, vigasElegidas, mpp !== null ? 1.5 / mpp : Infinity);
                if (!union) {
                  setAvisoDeEsquina("No se cruzan cerca de sus puntas: son paralelas o están lejos.");
                  return;
                }
                const nombres = (ids: string[]) =>
                  estructura.vigas.filter((v) => ids.includes(v.id)).map((v) => v.nombre.trim() || "sin nombre").join(", ");
                const torcida = mpp !== null ? union.desvio * mpp : 0;
                setAvisoDeEsquina(
                  [
                    torcida >= 0.005 ? `No pasaban por el mismo punto: la que más se corrió, ${formatMetros(torcida)}.` : "",
                    union.lejos.length > 0 ? `Quedan lejos y no se movieron: ${nombres(union.lejos)}.` : "",
                  ]
                    .filter(Boolean)
                    .join(" ")
                );
                agregarAEstructura({ vigas: union.piezas });
              };
              return (
                <section style={bloqueDePanel}>
                  <Encabezado
                    icono="duplicar"
                    color={mesa.MESA.acento}
                    titulo={pegando ? "Copia" : `${varios.piezas.length} elementos`}
                    detalle={resumenDePiezas(dibujo, pegando?.piezas ?? varios.piezas)}
                  >
                    {pegando ? (
                      <BotonIcono
                        icono="quitar"
                        nombre="Soltar la copia"
                        onClick={() => elegirHerramienta("seleccionar")}
                      />
                    ) : (
                      <>
                        <BotonIcono icono="duplicar" nombre="Copiar lo elegido" onClick={() => empezarCopia(varios.piezas)} />
                        <BotonIcono icono="borrar" nombre="Borrar" peligro onClick={borrarSeleccion} />
                      </>
                    )}
                  </Encabezado>
                  {pegando ? (
                    <Seccion titulo="Copia">
                      <Fila icono="invertir" nombre="Sentido">
                        <Desplegable
                          valor={pegando.espejada ? "espejada" : "igual"}
                          opciones={SENTIDOS_DE_COPIA}
                          alCambiar={(s) => cambiarCopia({ espejada: s === "espejada" })}
                        />
                      </Fila>
                      <Fila icono="agarre" nombre="Giro">
                        <Desplegable
                          valor={String(pegando.giro) as "0" | "1" | "2" | "3"}
                          opciones={GIROS_DE_COPIA}
                          alCambiar={(g) => cambiarCopia({ giro: Number(g) })}
                        />
                      </Fila>
                    </Seccion>
                  ) : (
                    <Seccion titulo="Espejar">
                      <Fila icono="invertir" nombre="Lo elegido">
                        <BotonesDeEspejo alEspejar={espejar(false)} />
                      </Fila>
                      <Fila icono="duplicar" nombre="Una copia">
                        <BotonesDeEspejo alEspejar={espejar(true)} />
                      </Fila>
                    </Seccion>
                  )}
                  {!pegando && vigasElegidas.length >= 2 && (
                    <Seccion titulo="Vigas">
                      <button
                        type="button"
                        onClick={unirVigas}
                        title="Lleva la punta más cercana de cada viga adonde se cruzan sus líneas"
                        style={mesa.botonDeMesa}
                      >
                        Unir las {vigasElegidas.length} en un punto
                      </button>
                      {avisoDeEsquina && <p style={nota}>{avisoDeEsquina}</p>}
                    </Seccion>
                  )}
                </section>
              );
            })()}

            {herramienta === "repetir" && moldeDeSuperficie.copia && (() => {
              const copia = moldeDeSuperficie.copia;
              const medida = mpp !== null ? medirSuperficies(copia.superficies, mpp, venta.porcentajes) : null;
              const cambiarCopia = (cambios: Partial<CopiaDeUnidad>) =>
                setMoldeDeSuperficie({ ...moldeDeSuperficie, copia: { ...copia, ...cambios } });
              return (
                <section style={bloqueDePanel}>
                  <Encabezado
                    icono="ambiente"
                    color={COLOR_DE_SUPERFICIE.cubierta}
                    titulo={unidadDeLaCopia || "Sin unidad"}
                    detalle={`Copia de ${copia.superficies[0]?.unidad.trim() || "la superficie"}`}
                  >
                    <BotonIcono
                      icono="quitar"
                      nombre="Soltar la copia"
                      onClick={() => setMoldeDeSuperficie({ ...moldeDeSuperficie, copia: undefined })}
                    />
                  </Encabezado>
                  <Seccion titulo="Copia">
                    <Fila icono="ambiente" nombre="Sentido">
                      <Desplegable
                        valor={copia.espejada ? "espejada" : "igual"}
                        opciones={SENTIDOS_DE_COPIA}
                        alCambiar={(s) => cambiarCopia({ espejada: s === "espejada" })}
                      />
                    </Fila>
                    <Fila icono="agarre" nombre="Giro">
                      <Desplegable
                        valor={String(copia.giro) as "0" | "1" | "2" | "3"}
                        opciones={GIROS_DE_COPIA}
                        alCambiar={(g) => cambiarCopia({ giro: Number(g) })}
                      />
                    </Fila>
                  </Seccion>
                  {medida && (
                    <Medidas
                      valores={[
                        { valor: String(copia.superficies.length), nombre: copia.superficies.length === 1 ? "superficie" : "superficies" },
                        { valor: formatM2(medida.venta), nombre: "de venta" },
                      ]}
                    />
                  )}
                </section>
              );
            })()}

            {superficieElegida && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="ambiente"
                  color={colorDeSuperficie(superficieElegida)}
                  titulo={superficieElegida.nombre || nombreDeSuperficie(superficieElegida)}
                  detalle={
                    superficieElegida.clase === "venta"
                      ? NOMBRE_DE_TIPO[superficieElegida.tipo]
                      : superficieElegida.clase === "obra"
                        ? "Construcción"
                        : "Lote"
                  }
                >
                  {superficieElegida.clase === "venta" && (
                    <BotonIcono
                      icono="duplicar"
                      nombre={superficieElegida.unidad.trim() ? "Repetir su unidad" : "Repetir"}
                      onClick={() => {
                        const tocada = superficieElegida;
                        elegirHerramienta("repetir");
                        tomarUnidad(tocada);
                      }}
                    />
                  )}
                  <BotonIcono icono="borrar" nombre="Borrar superficie" peligro onClick={borrarSeleccion} />
                </Encabezado>
                <Seccion titulo="Superficie">
                  <Fila icono="nombre" nombre="Nombre">
                    <input
                      type="text"
                      value={superficieElegida.nombre}
                      placeholder="Sin nombre"
                      onChange={(e) => cambiarSuperficie(superficieElegida.id, { nombre: e.target.value }, false)}
                      aria-label="Nombre de la superficie"
                      style={textoEnPastilla}
                    />
                  </Fila>
                  {superficieElegida.clase === "venta" && (
                  <Fila icono="ambiente" nombre="Unidad">
                    <ElegirUnidad
                      key={superficieElegida.id}
                      valor={superficieElegida.unidad}
                      unidades={unidadesDeLaObra}
                      alCambiar={(unidad) => cambiarSuperficie(superficieElegida.id, { unidad })}
                    />
                  </Fila>
                  )}
                  {superficieElegida.clase !== "lote" && (
                  <Fila icono="tipo" nombre="Tipo">
                    <Desplegable
                      valor={superficieElegida.tipo}
                      opciones={TIPOS_DE_SUPERFICIE}
                      alCambiar={(tipo) => cambiarSuperficie(superficieElegida.id, { tipo })}
                    />
                  </Fila>
                  )}
                  {/* Vacío es el del tipo en la obra; escrito, el de ésta. */}
                  {superficieElegida.clase === "venta" && (
                  <Fila icono="piso" nombre="Venta">
                    <CampoNumero
                      key={`${superficieElegida.id}-${superficieElegida.tipo}`}
                      valor={superficieElegida.porcentaje}
                      unidad="%"
                      paso={5}
                      vacio={String(venta.porcentajes[superficieElegida.tipo])}
                      alCambiar={(porcentaje) =>
                        cambiarSuperficie(superficieElegida.id, {
                          porcentaje: porcentaje === null ? null : Math.min(100, porcentaje),
                        })
                      }
                    />
                  </Fila>
                  )}
                </Seccion>
                {medidaDeLaSuperficie && superficieElegida.clase !== "venta" && (
                  <Medidas valores={[{ valor: formatM2(medidaDeLaSuperficie.area), nombre: "entera" }]} />
                )}
                {medidaDeLaSuperficie && superficieElegida.clase === "venta" && (
                  <Medidas
                    valores={[
                      { valor: formatM2(medidaDeLaSuperficie.area), nombre: "entera" },
                      { valor: formatPorcentaje(medidaDeLaSuperficie.porcentaje), nombre: "se vende" },
                      { valor: formatM2(medidaDeLaSuperficie.venta), nombre: "de venta" },
                      ...(ventaDeSuUnidad !== null
                        ? [{ valor: formatM2(ventaDeSuUnidad), nombre: "su unidad" }]
                        : []),
                    ]}
                  />
                )}
              </section>
            )}

            {herramienta === "herreria" && !tramoElegido && !moduloElegido && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="herreria"
                  color={HERRERIA}
                  titulo="Herrería"
                  detalle={CLASES_DE_HERRERIA.find((c) => c.valor === moldeDeHerreria.clase)?.nombre}
                />
                <Seccion titulo="Pieza">
                  <Fila icono="herreria" nombre="Qué es">
                    <Desplegable
                      valor={moldeDeHerreria.clase}
                      opciones={CLASES_DE_HERRERIA}
                      alCambiar={(clase) => {
                        setMoldeDeHerreria({ ...moldeDeHerreria, clase });
                        setEnCurso([]);
                        setFantasmaDeModulo(null);
                      }}
                    />
                  </Fila>
                </Seccion>
                {camposDeTipoDeHerreria(moldeDeHerreria.clase, tipoDelMoldeDeHerreria(moldeDeHerreria.clase), (id, tipos) => {
                  if (tipos !== herreria.tipos) conHerreria({ ...herreria, tipos });
                  setMoldeDeHerreria({ ...moldeDeHerreria, tipos: { ...moldeDeHerreria.tipos, [moldeDeHerreria.clase]: id } });
                })}
              </section>
            )}

            {tramoElegido && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="herreria"
                  color={HERRERIA}
                  titulo={`Baranda ${tiposDeHerreria.get(tramoElegido.tipo)?.nombre ?? ""}`.trim()}
                  detalle={mpp !== null ? formatMetros(distancia(tramoElegido.a, tramoElegido.b) * mpp) : undefined}
                >
                  <BotonIcono icono="borrar" nombre="Borrar baranda" peligro onClick={borrarSeleccion} />
                </Encabezado>
                {camposDeTipoDeHerreria("baranda", tiposDeHerreria.get(tramoElegido.tipo) ?? null, (id, tipos) =>
                  conHerreria({
                    ...herreria,
                    tipos,
                    tramos: herreria.tramos.map((x) => (x.id === tramoElegido.id ? { ...x, tipo: id } : x)),
                  })
                )}
              </section>
            )}

            {moduloElegido &&
              (() => {
                const tipo = tiposDeHerreria.get(moduloElegido.tipo) ?? null;
                const clase = tipo?.clase === "porton" ? "porton" : "puerta";
                const cambiarModulo = (cambios: Partial<typeof moduloElegido>) =>
                  conHerreria({
                    ...herreria,
                    modulos: herreria.modulos.map((x) => (x.id === moduloElegido.id ? { ...x, ...cambios } : x)),
                  });
                return (
                  <section style={bloqueDePanel}>
                    <Encabezado
                      icono="herreria"
                      color={HERRERIA}
                      titulo={`${clase === "porton" ? "Portón" : "Puerta"} ${tipo?.nombre ?? ""}`.trim()}
                      detalle={tipo?.ancho ? formatMetros(tipo.ancho) : undefined}
                    >
                      <BotonIcono
                        icono="invertir"
                        nombre="Abrir para el otro lado"
                        onClick={() => cambiarModulo({ lado: moduloElegido.lado === 1 ? -1 : 1 })}
                      />
                      <BotonIcono icono="borrar" nombre="Borrar" peligro onClick={borrarSeleccion} />
                    </Encabezado>
                    {clase === "puerta" && (
                      <Seccion titulo="Puerta">
                        <Fila icono="abertura" nombre="Mano">
                          <Desplegable
                            valor={moduloElegido.mano}
                            opciones={[
                              { valor: "derecha", nombre: "Derecha" },
                              { valor: "izquierda", nombre: "Izquierda" },
                            ]}
                            alCambiar={(mano) => cambiarModulo({ mano })}
                          />
                        </Fila>
                      </Seccion>
                    )}
                    {camposDeTipoDeHerreria(clase, tipo, (id, tipos) =>
                      conHerreria({
                        ...herreria,
                        tipos,
                        modulos: herreria.modulos.map((x) => (x.id === moduloElegido.id ? { ...x, tipo: id } : x)),
                      })
                    )}
                  </section>
                );
              })()}

            {herramienta === "banquina" && !banquinaElegida && (
              <section style={bloqueDePanel}>
                <Encabezado icono="banquina" color={BANQUINA} titulo="Banquina nueva" detalle="Su contorno, como un cajón" />
                <Seccion titulo="Banquina">
                  <Fila icono="altura" nombre="Alto">
                    <CampoNumero
                      valor={moldeDeBanquina.alto}
                      unidad="m"
                      paso={0.05}
                      alCambiar={(alto) => alto !== null && alto > 0 && setMoldeDeBanquina({ ...moldeDeBanquina, alto })}
                    />
                  </Fila>
                </Seccion>
                <Seccion titulo="Capas" cuenta={moldeDeBanquina.capas.length}>
                  <EditorDeCapas
                    capas={moldeDeBanquina.capas}
                    disponibles={tareasDeBanquina}
                    primero={RUBROS_DE_BANQUINA}
                    alCambiar={(capas) => setMoldeDeBanquina({ ...moldeDeBanquina, capas })}
                  />
                </Seccion>
              </section>
            )}

            {banquinaElegida && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="banquina"
                  color={BANQUINA}
                  titulo="Banquina"
                  detalle={
                    medidaDeLaBanquina?.ambienteId
                      ? dibujo.ambientes.find((a) => a.id === medidaDeLaBanquina.ambienteId)?.nombre || "Ambiente sin nombre"
                      : "Sin ambiente"
                  }
                >
                  <BotonIcono icono="borrar" nombre="Borrar banquina" peligro onClick={borrarSeleccion} />
                </Encabezado>
                <Seccion titulo="Banquina">
                  <Fila icono="altura" nombre="Alto">
                    <CampoNumero
                      key={banquinaElegida.id}
                      valor={banquinaElegida.alto}
                      unidad="m"
                      paso={0.05}
                      alCambiar={(alto) => alto !== null && alto > 0 && cambiarBanquina(banquinaElegida.id, { alto })}
                    />
                  </Fila>
                </Seccion>
                {/* Cada capa se lleva al cómputo en la unidad de su tarea: el
                    ladrillo en m³, el revoque en m², un guardacanto en metros. */}
                <Seccion titulo="Capas" cuenta={banquinaElegida.capas.length}>
                  <EditorDeCapas
                    capas={banquinaElegida.capas}
                    disponibles={tareasDeBanquina}
                    primero={RUBROS_DE_BANQUINA}
                    alCambiar={(capas) => cambiarBanquina(banquinaElegida.id, { capas })}
                  />
                </Seccion>
                {/* El revestimiento, lado por lado, como la buña del
                    cielorraso: arranca en los frentes —lo que no va contra un
                    muro— y en el plano se prende y apaga cada lado. */}
                <Seccion titulo="Revestimiento">
                  <label style={casilla}>
                    <input
                      type="checkbox"
                      checked={banquinaElegida.revestimiento !== null}
                      onChange={(e) =>
                        cambiarBanquina(banquinaElegida.id, {
                          revestimiento: e.target.checked
                            ? {
                                tarea: "",
                                lados: (medidaDeLaBanquina?.libres ?? [])
                                  .map((libre, i) => (libre > 0.01 ? i : -1))
                                  .filter((i) => i >= 0),
                              }
                            : null,
                        })
                      }
                    />
                    Lleva revestimiento
                  </label>
                  {banquinaElegida.revestimiento && (
                    <>
                      <SelectorDeTarea
                        valor={banquinaElegida.revestimiento.tarea || null}
                        tareas={tareasDeRevestimiento}
                        primero={RUBROS_DE_REVESTIMIENTO}
                        vacio="—"
                        alCambiar={(tarea) =>
                          banquinaElegida.revestimiento &&
                          cambiarBanquina(banquinaElegida.id, {
                            revestimiento: { ...banquinaElegida.revestimiento, tarea: tarea ?? "" },
                          })
                        }
                      />
                      <p style={ayuda}>
                        {medidaDeLaBanquina
                          ? `${formatM2(medidaDeLaBanquina.revestido)} en ${banquinaElegida.revestimiento.lados.length} ${
                              banquinaElegida.revestimiento.lados.length === 1 ? "lado" : "lados"
                            }`
                          : "Sin escala no se puede medir."}
                        {" — cada lado se prende y se apaga en el plano."}
                      </p>
                    </>
                  )}
                </Seccion>
                {/* Lo de arriba ya va en el total: en tres, como las demás. */}
                {medidaDeLaBanquina && (
                  <Medidas
                    valores={[
                      { valor: formatMetros(medidaDeLaBanquina.frentes), nombre: "de frente" },
                      { valor: formatM2(medidaDeLaBanquina.superficie), nombre: "en total" },
                      { valor: formatM3(medidaDeLaBanquina.volumen), nombre: "de volumen" },
                    ]}
                  />
                )}
              </section>
            )}

            {herramienta === "seleccionar" && capaElegida && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="capa"
                  color={capaElegida.tarea ? colorDeCapa(capaElegida.tarea) : "#9a9a9a"}
                  titulo={
                    capaElegida.tarea
                      ? nombreDeCapa.get(capaElegida.tarea) ?? "Tarea que ya no está"
                      : "Capa sin tarea"
                  }
                  detalle={capaElegida.tarea ? tipoPorId.get(capaElegida.tarea)?.rubro : undefined}
                >
                  {muroDeOrigen && dibujo.muros.some((m) => m.id === muroDeOrigen) && (
                    <BotonIcono
                      icono="muro"
                      nombre="Volver al muro"
                      onClick={() => elegir({ tipo: "muro", id: muroDeOrigen })}
                    />
                  )}
                  <BotonIcono icono="borrar" nombre="Borrar capa" peligro onClick={borrarSeleccion} />
                </Encabezado>
                <Seccion titulo="Capa">
                  <CamposDeCapa
                    capa={capaElegida}
                    tareas={tareasDeCapa}
                    alto={alturaDePlanta}
                    alCambiar={(cambios) => cambiarCapa(capaElegida.id, cambios)}
                  />
                </Seccion>
                {pilaDeLaCapa.length > 1 && (
                  <Seccion titulo="Pila" cuenta={pilaDeLaCapa.length}>
                    <Pila
                      capas={pilaDeLaCapa.map((c) => ({
                        id: c.id,
                        color: c.tarea ? colorDeCapa(c.tarea) : "#9a9a9a",
                        nombre: c.tarea ? nombreDeCapa.get(c.tarea) ?? "Tarea que ya no está" : "Sin tarea",
                        espesor: formatEspesor(c.espesor),
                      }))}
                      elegida={capaElegida.id}
                      alElegir={(id) => elegir({ tipo: "capa", id })}
                      alMover={moverCapaA}
                    />
                  </Seccion>
                )}
                <Seccion titulo="Tramos" cuenta={capaElegida.tramos.length}>
                  <MiniPlanta
                    fondo={fondoDePlanta}
                    piezas={piezasDeLaElegida.map((p) => ({
                      puntos: p.capa.espesor > 0 ? p.puntos : [p.puntos[0], p.puntos[1]],
                      color: capaElegida.tarea ? colorDeCapa(capaElegida.tarea) : "#9a9a9a",
                      elegida: seleccion?.tramo === p.tramo,
                      linea: !(p.capa.espesor > 0),
                      tramo: p.tramo,
                    }))}
                    alElegir={(tramo) => setSeleccion({ tipo: "capa", id: capaElegida.id, tramo })}
                  />
                  {seleccion?.tramo !== undefined && capaElegida.tramos.length > 1 && (
                    <button type="button" onClick={quitarTramo} style={botonChico}>
                      Quitar tramo
                    </button>
                  )}
                </Seccion>
                <Medidas
                  valores={[
                    { valor: formatM2(superficieDeLaCapa), nombre: "superficie" },
                    { valor: formatM3(superficieDeLaCapa * capaElegida.espesor), nombre: "volumen" },
                    { valor: formatMetros(largoDeLaCapa), nombre: "largo" },
                  ]}
                />
              </section>
            )}

            {herramienta === "muro" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Muro</h3>
                <SelectorDeTipo
                  valor={tipoMolde}
                  tipos={tipos}
                  alCambiar={setTipoMolde}
                  alCrear={() => crearTipo(null)}
                />
                {tipoDelMolde ? (
                  <>
                    <input
                      type="text"
                      value={tipoDelMolde.nombre}
                      onChange={(e) => cambiarTipoDeMuro(tipoDelMolde.id, { nombre: e.target.value })}
                      aria-label="Nombre del tipo"
                      style={ui.input}
                    />
                    <TipoDeMuroEditor
                      composicion={tipoDelMolde}
                      tareas={tareasDeCapa}
                      alCambiar={(composicion) => cambiarTipoDeMuro(tipoDelMolde.id, { composicion })}
                    />
                    {!dibujo.muros.some((m) => m.tipo === tipoDelMolde.id) && (
                      <button
                        type="button"
                        onClick={() => borrarTipo(tipoDelMolde.id)}
                        style={botonBorrar}
                      >
                        Borrar tipo
                      </button>
                    )}
                  </>
                ) : (
                  <div style={dosCampos}>
                    <label style={campo}>
                      <span style={rotulo}>Mampostería</span>
                      <SelectorDeTipoDeMuro
                        valor={tipoDeMuro}
                        tipos={tiposDeMuro}
                        alCambiar={setTipoDeMuro}
                      />
                    </label>
                    <label style={campo}>
                      <span style={rotulo}>Espesor</span>
                      <SelectorEspesor valor={espesor} alCambiar={setEspesor} />
                    </label>
                  </div>
                )}
                {errorDeTipo && <p style={alerta}>{errorDeTipo}</p>}
                <label style={campo}>
                  <span style={rotulo}>Línea de referencia</span>
                  <SelectorReferencia
                    valor={referencia}
                    opciones={REFERENCIAS_DE_MURO}
                    alCambiar={setReferencia}
                  />
                </label>
              </section>
            )}

            {herramienta === "escalera" && !escaleraElegida && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Escalera a colocar</h3>
                <p style={nota}>
                  Clic en el medio del primer escalón y otro hacia donde sube. Los escalones salen de la
                  altura a salvar: alzadas iguales que no pasan la máxima.
                </p>
                <CamposDeEscalera
                  valores={moldeDeEscalera}
                  calculo={calcular({ ...moldeDeEscalera, id: "", p: { x: 0, y: 0 }, giro: 0 })}
                  pisoAPiso={pisoAPiso}
                  proximo={proximaEscalera(escaleras)}
                  tareasDeHormigon={tareasDePieza(tiposDeMuro, "losas")}
                  tareasDeNariz={tiposDeMuro.filter((t) => esPorMetro(t.unidad) || esPorUnidad(t.unidad))}
                  alCambiar={(cambios) => setMoldeDeEscalera({ ...moldeDeEscalera, ...cambios })}
                />
              </section>
            )}

            {escaleraElegida && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Escalera seleccionada</h3>
                <div style={dosCampos}>
                  <button
                    type="button"
                    onClick={() => cambiarEscalera(escaleraElegida.id, { giro: (escaleraElegida.giro + 90) % 360 })}
                    style={botonChico}
                  >
                    Girar 90°
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      // Que suba para el otro lado desde el mismo borde: en L y
                      // en U es también doblar para el otro lado.
                      cambiarEscalera(escaleraElegida.id, {
                        giro: (escaleraElegida.giro + 180) % 360,
                        vuelta: escaleraElegida.vuelta === "derecha" ? "izquierda" : "derecha",
                      })
                    }
                    style={botonChico}
                  >
                    Subir al revés
                  </button>
                </div>
                <p style={nota}>
                  Con Seleccionar se la mueve del cuerpo o de una esquina: ésa es la que se pega a los muros, la
                  estructura, las líneas auxiliares y las guías.
                </p>
                <CamposDeEscalera
                  valores={escaleraElegida}
                  calculo={calculosDeEscaleras.get(escaleraElegida.id) ?? null}
                  pisoAPiso={pisoAPiso}
                  proximo={proximaEscalera(escaleras.filter((e) => e.id !== escaleraElegida.id))}
                  tareasDeHormigon={tareasDePieza(tiposDeMuro, "losas")}
                  tareasDeNariz={tiposDeMuro.filter((t) => esPorMetro(t.unidad) || esPorUnidad(t.unidad))}
                  alCambiar={(cambios, alHistorial) => cambiarEscalera(escaleraElegida.id, cambios, alHistorial)}
                />
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar escalera
                </button>
              </section>
            )}

            {herramienta === "base" && !baseElegida && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Base a colocar</h3>
                <CamposDeBase
                  valores={moldeDeBase}
                  calculo={calcularLaBase(baseDelMolde({ x: 0, y: 0 }))}
                  cotaDePlanta={pisosDeLaPlanta.length === 1 ? pisosDeLaPlanta[0].cota : null}
                  proximo={proximaBase(bases)}
                  tareasDeHormigon={tiposDeMuro.filter((t) => esM3(t.unidad))}
                  tareasDeLimpieza={tiposDeMuro.filter((t) => esM3(t.unidad) || esM2(t.unidad))}
                  alCambiar={(cambios) => setMoldeDeBase({ ...moldeDeBase, ...cambios })}
                />
              </section>
            )}

            {baseElegida && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Base seleccionada</h3>
                <CamposDeBase
                  key={baseElegida.id}
                  valores={baseElegida}
                  calculo={calculosDeBases.get(baseElegida.id) ?? null}
                  cotaDePlanta={pisosDeLaPlanta.length === 1 ? pisosDeLaPlanta[0].cota : null}
                  proximo={proximaBase(bases.filter((b) => b.id !== baseElegida.id))}
                  tareasDeHormigon={tiposDeMuro.filter((t) => esM3(t.unidad))}
                  tareasDeLimpieza={tiposDeMuro.filter((t) => esM3(t.unidad) || esM2(t.unidad))}
                  alCambiar={(cambios, alHistorial) => cambiarBase(baseElegida.id, cambios, alHistorial)}
                />
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar base
                </button>
              </section>
            )}

            {herramienta === "columna" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Columna a colocar</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={moldeDeColumna.nombre}
                    placeholder={proximaColumna}
                    onChange={(e) =>
                      setMoldeDeColumna({ ...moldeDeColumna, nombre: e.target.value })
                    }
                    style={ui.input}
                  />
                </label>
                <CamposDeMaterial
                  material={moldeDeColumna.material}
                  perfil={moldeDeColumna.perfil}
                  alCambiar={(cambios) => setMoldeDeColumna({ ...moldeDeColumna, ...cambios })}
                />
                {moldeDeColumna.material !== "metalica" && (
                  <TareaDePieza
                    valor={moldeDeColumna.tarea}
                    tipos={tareasDePieza(tiposDeMuro, "columnas")}
                    alCambiar={(tarea) => setMoldeDeColumna({ ...moldeDeColumna, tarea })}
                  />
                )}
                <div style={dosCampos}>
                  <label style={campo}>
                    <span style={rotulo}>Ancho (m)</span>
                    <CampoMetros
                      valor={moldeDeColumna.ancho}
                      alCambiar={(ancho) => setMoldeDeColumna({ ...moldeDeColumna, ancho })}
                    />
                  </label>
                  <label style={campo}>
                    <span style={rotulo}>Profundidad (m)</span>
                    <CampoMetros
                      valor={moldeDeColumna.profundidad}
                      alCambiar={(profundidad) =>
                        setMoldeDeColumna({ ...moldeDeColumna, profundidad })
                      }
                    />
                  </label>
                </div>
                <div style={dosCampos}>
                  <div style={campo}>
                    <span style={rotulo}>Se agarra de</span>
                    <SelectorAncla
                      valor={moldeDeColumna.ancla}
                      alCambiar={(ancla) => setMoldeDeColumna({ ...moldeDeColumna, ancla })}
                    />
                  </div>
                  <label style={campo}>
                    <span style={rotulo}>Giro (°)</span>
                    <CampoGiro
                      valor={moldeDeColumna.giro}
                      alCambiar={(giro) => setMoldeDeColumna({ ...moldeDeColumna, giro })}
                    />
                  </label>
                </div>
              </section>
            )}

            {herramienta === "viga" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Viga</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={moldeDeViga.nombre}
                    placeholder={proximaViga}
                    onChange={(e) => setMoldeDeViga({ ...moldeDeViga, nombre: e.target.value })}
                    style={ui.input}
                  />
                </label>
                <CamposDeMaterial
                  material={moldeDeViga.material}
                  perfil={moldeDeViga.perfil}
                  alCambiar={(cambios) => setMoldeDeViga({ ...moldeDeViga, ...cambios })}
                />
                {moldeDeViga.material !== "metalica" && (
                  <TareaDePieza
                    valor={moldeDeViga.tarea}
                    tipos={tareasDePieza(tiposDeMuro, "vigas")}
                    alCambiar={(tarea) => setMoldeDeViga({ ...moldeDeViga, tarea })}
                  />
                )}
                <div style={dosCampos}>
                  <label style={campo}>
                    <span style={rotulo}>Ancho (m)</span>
                    <CampoMetros
                      valor={moldeDeViga.ancho}
                      alCambiar={(ancho) => setMoldeDeViga({ ...moldeDeViga, ancho })}
                    />
                  </label>
                  <label style={campo}>
                    <span style={rotulo}>Alto (m)</span>
                    <CampoMetros
                      valor={moldeDeViga.alto}
                      alCambiar={(alto) => setMoldeDeViga({ ...moldeDeViga, alto })}
                    />
                  </label>
                </div>
                <label style={campo}>
                  <span style={rotulo}>Línea de referencia</span>
                  <SelectorReferencia
                    valor={moldeDeViga.referencia}
                    alCambiar={(referencia) => setMoldeDeViga({ ...moldeDeViga, referencia })}
                  />
                </label>
                <p style={nota}>
                  {moldeDeViga.material === "metalica"
                    ? "Va debajo de la losa."
                    : "El alto incluye la losa."}
                </p>
              </section>
            )}

            {herramienta === "tabique" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Tabique</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={moldeDeTabique.nombre}
                    placeholder={proximoTabique}
                    onChange={(e) => setMoldeDeTabique({ ...moldeDeTabique, nombre: e.target.value })}
                    style={ui.input}
                  />
                </label>
                <TareaDePieza
                  valor={moldeDeTabique.tarea}
                  tipos={tareasDePieza(tiposDeMuro, "tabiques")}
                  alCambiar={(tarea) => setMoldeDeTabique({ ...moldeDeTabique, tarea })}
                />
                <label style={campo}>
                  <span style={rotulo}>Espesor (m)</span>
                  <CampoMetros
                    valor={moldeDeTabique.ancho}
                    alCambiar={(ancho) => setMoldeDeTabique({ ...moldeDeTabique, ancho })}
                  />
                </label>
                <label style={campo}>
                  <span style={rotulo}>Línea de referencia</span>
                  <SelectorReferencia
                    valor={moldeDeTabique.referencia}
                    alCambiar={(referencia) => setMoldeDeTabique({ ...moldeDeTabique, referencia })}
                  />
                </label>
              </section>
            )}

            {herramienta === "losa" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Losa</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={moldeDeLosa.nombre}
                    placeholder={proximaLosa}
                    onChange={(e) => setMoldeDeLosa({ ...moldeDeLosa, nombre: e.target.value })}
                    style={ui.input}
                  />
                </label>
                <TareaDePieza
                  valor={moldeDeLosa.tarea}
                  tipos={tareasDePieza(tiposDeMuro, "losas")}
                  alCambiar={(tarea) => setMoldeDeLosa({ ...moldeDeLosa, tarea })}
                />
                <label style={campo}>
                  <span style={rotulo}>Espesor (m)</span>
                  <CampoMetros
                    valor={moldeDeLosa.espesor}
                    alCambiar={(espesor) => setMoldeDeLosa({ ...moldeDeLosa, espesor })}
                  />
                </label>
              </section>
            )}

            {muroElegido && (
              <section style={bloqueDePanel}>
                <Encabezado
                  icono="muro"
                  color={LADRILLO}
                  titulo={
                    tipoDelElegido?.nombre ??
                    (muroElegido.tarea ? tipoPorId.get(muroElegido.tarea)?.nombre ?? "Muro" : "Muro sin tipo")
                  }
                  detalle={corteDelElegido ? `${corteDelElegido.afuera} · ${corteDelElegido.adentro}` : undefined}
                >
                  {Math.abs(muroElegido.a.x - muroElegido.b.x) > 1e-6 &&
                    Math.abs(muroElegido.a.y - muroElegido.b.y) > 1e-6 && (
                      <BotonIcono icono="escuadrar" nombre="Escuadrar" onClick={() => escuadrarMuro(muroElegido)} />
                    )}
                  <BotonIcono icono="borrar" nombre="Borrar muro" peligro onClick={borrarSeleccion} />
                </Encabezado>

                <Seccion titulo="Núcleo">
                  <Fila icono="tipo" nombre="Tipo">
                    <div style={conBoton}>
                      <Desplegable
                        valor={muroElegido.tipo ?? ""}
                        opciones={[
                          { valor: "", nombre: "Sin tipo" },
                          ...tipos.map((tp) => ({ valor: tp.id, nombre: tp.nombre })),
                        ]}
                        alCambiar={(id) => ponerTipo(muroElegido, id || null)}
                      />
                      <BotonIcono icono="mas" nombre="Tipo nuevo" onClick={() => crearTipo(muroElegido)} />
                    </div>
                  </Fila>
                  {tipoDelElegido && (
                    <Fila icono="nombre" nombre="Nombre">
                      <input
                        type="text"
                        value={tipoDelElegido.nombre}
                        onChange={(e) => cambiarTipoDeMuro(tipoDelElegido.id, { nombre: e.target.value })}
                        aria-label="Nombre del tipo"
                        style={textoEnPastilla}
                      />
                    </Fila>
                  )}
                  <Fila icono="muro" nombre="Ladrillo">
                    <SelectorDeTarea
                      valor={tipoDelElegido ? tipoDelElegido.nucleo.tarea : muroElegido.tarea}
                      tareas={tiposDeMuro}
                      primero={RUBROS_DE_MURO}
                      vacio="Sin definir"
                      alCambiar={(tarea) =>
                        tipoDelElegido
                          ? cambiarTipoDeMuro(tipoDelElegido.id, {
                              composicion: {
                                nucleo: { ...tipoDelElegido.nucleo, tarea },
                                exterior: tipoDelElegido.exterior,
                                interior: tipoDelElegido.interior,
                              },
                            })
                          : cambiarMuros(new Set([muroElegido.id]), { tarea })
                      }
                    />
                  </Fila>
                  <Fila icono="espesor" nombre="Espesor">
                    <CampoNumero
                      valor={tipoDelElegido ? tipoDelElegido.nucleo.espesor : muroElegido.espesor}
                      unidad="cm"
                      factor={100}
                      paso={0.5}
                      alCambiar={(escrito) => {
                        if (escrito === null || !(escrito > 0)) return;
                        // Al medio centímetro: 12, 15, 16,5.
                        const espesor = Math.max(0.005, aMedioCentimetro(escrito));
                        if (tipoDelElegido) {
                          cambiarTipoDeMuro(tipoDelElegido.id, {
                            composicion: {
                              nucleo: { ...tipoDelElegido.nucleo, espesor },
                              exterior: tipoDelElegido.exterior,
                              interior: tipoDelElegido.interior,
                            },
                          });
                        } else {
                          cambiarMuros(new Set([muroElegido.id]), { espesor });
                        }
                      }}
                    />
                  </Fila>
                  {/* Las capas de un tipo de antes, mientras no se pasen al dibujo. */}
                  {tipoDelElegido && tipoDelElegido.exterior.length + tipoDelElegido.interior.length > 0 && (
                    <TipoDeMuroEditor
                      composicion={tipoDelElegido}
                      tareas={tareasDeCapa}
                      alCambiar={(composicion) => cambiarTipoDeMuro(tipoDelElegido.id, { composicion })}
                    />
                  )}
                  {largoTerminado !== null && (
                    <Fila icono="espesor" nombre="Largo">
                      <CampoNumero
                        key={muroElegido.id}
                        valor={Math.round(largoTerminado * 1000) / 1000}
                        unidad="m"
                        paso={0.01}
                        alCambiar={darLargo}
                      />
                    </Fila>
                  )}
                  <Fila icono="altura" nombre="Altura">
                    <CampoNumero
                      key={muroElegido.id}
                      valor={muroElegido.altura}
                      unidad="m"
                      paso={0.05}
                      vacio={formatMedida(alturaDePlanta)}
                      alCambiar={(altura) =>
                        ponerAlturaDeMuro(muroElegido.id, altura !== null && altura > 0 ? altura : null)
                      }
                    />
                  </Fila>
                  <Fila icono="agarre" nombre="Agarre">
                    <Segmentado
                      valor={muroElegido.referencia}
                      opciones={REFERENCIAS_DE_MURO.map((ref) => ({
                        valor: ref.valor,
                        nombre: ref.nombre,
                        figura: <FiguraDeAgarre referencia={ref.valor} />,
                      }))}
                      alCambiar={(nueva) => {
                        // El muro no se mueve: se corre la línea con sus puntos.
                        const muros = conOtraReferencia(dibujo.muros, muroElegido.id, nueva, mpp);
                        cambiar({
                          escala,
                          dibujo: {
                            ...dibujo,
                            muros,
                            aberturas: aberturasEnSuLugar(dibujo.aberturas, dibujo.muros, muros, mpp, u),
                            electricidad: electricidadConMuros(dibujo, muros),
                          },
                        });
                      }}
                    />
                  </Fila>
                  {muroUnido && (
                    <Fila icono="unir" nombre="Unidos">
                      <label style={casillaChica}>
                        <input
                          type="checkbox"
                          checked={puntasJuntas}
                          onChange={(e) => setPuntasJuntas(e.target.checked)}
                        />
                        se mueven juntos
                      </label>
                    </Fila>
                  )}
                  {tipoDelElegido && (
                    <div style={pieDeTipo}>
                      <span style={nota}>
                        {usosDelTipo === 1 ? "1 muro" : `${usosDelTipo} muros`} de este tipo
                      </span>
                      {sinTipoDelMismoEspesor.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            cambiarMuros(new Set(sinTipoDelMismoEspesor.map((m) => m.id)), {
                              tipo: tipoDelElegido.id,
                              ...medidasDelMuro(tipoDelElegido),
                            })
                          }
                          style={botonChico}
                        >
                          + {sinTipoDelMismoEspesor.length} sin tipo de {formatEspesor(muroElegido.espesor)}
                        </button>
                      )}
                    </div>
                  )}
                  {errorDeTipo && <p style={alerta}>{errorDeTipo}</p>}
                </Seccion>

                {corteDelElegido && (
                  <Seccion
                    titulo="Corte"
                    cuenta={corteDelElegido.exterior.length + 1 + corteDelElegido.interior.length}
                  >
                    <CorteDeMuro
                      {...corteDelElegido}
                      alAbrir={(id) => {
                        setMuroDeOrigen(muroElegido.id);
                        elegir({ tipo: "capa", id });
                      }}
                      alQuitar={(id) => quitarCapaDelMuro(id, muroElegido.id)}
                      alAgregar={agregarCapaAlLado}
                    />
                  </Seccion>
                )}

                <Seccion titulo="Zócalo">
                  <Fila icono="zocalo" nombre={corteDelElegido?.afuera ?? "Exterior"}>
                    <SelectorDeTarea
                      valor={muroElegido.zocalo.exterior}
                      tareas={tareasPorMetro}
                      vacio="—"
                      alCambiar={(z) =>
                        cambiarMuros(new Set([muroElegido.id]), {
                          zocalo: { ...muroElegido.zocalo, exterior: z },
                        })
                      }
                    />
                  </Fila>
                  <Fila icono="zocalo" nombre={corteDelElegido?.adentro ?? "Interior"}>
                    <SelectorDeTarea
                      valor={muroElegido.zocalo.interior}
                      tareas={tareasPorMetro}
                      vacio="—"
                      alCambiar={(z) =>
                        cambiarMuros(new Set([muroElegido.id]), {
                          zocalo: { ...muroElegido.zocalo, interior: z },
                        })
                      }
                    />
                  </Fila>
                </Seccion>

                {carasDelMuro.length > 0 && mpp !== null && (
                  <Seccion titulo="Caras" cuenta={carasDelMuro.length} cerrada>
                    {carasDelMuro.map((cara) => (
                      <button
                        key={cara.clave}
                        type="button"
                        onClick={() => setCaraElegida(cara.clave)}
                        onMouseEnter={() => setCaraSenalada(cara.clave)}
                        onMouseLeave={() => setCaraSenalada(null)}
                        style={cara.clave === caraElegida ? botonDeCaraElegida : botonDeCara}
                      >
                        <span style={tituloDeCara}>
                          {cara.punta !== null && "Canto · "}
                          {nombreDeAmbiente(cara.ambienteId)} · {formatMetros(cara.largo * mpp)} ·{" "}
                          {formatM2(cara.superficie)}
                        </span>
                        {cara.partes.some((parte) => parte.tipo !== "pano") && (
                          <span style={detalleRenglon}>{desgloseDePartes(cara.partes)}</span>
                        )}
                        <span style={detalleRenglon}>
                          {cara.capas.length === 0
                            ? "sin terminación"
                            : cara.capas
                                .map(
                                  (capa) =>
                                    (nombreDeCapa.get(capa.tarea) ?? "?") +
                                    // Sólo si no llega arriba: es lo que no se deduce.
                                    (capa.alto < cara.alto - 1e-9
                                      ? ` hasta ${formatMedida(capa.alto)}`
                                      : "")
                                )
                                .join(" + ") +
                              (cara.propias || cara.capas.every((c) => c.dibujada) ? "" : " (del ambiente)")}
                        </span>
                      </button>
                    ))}
                    {caraAbierta && !caraAbierta.propias && (
                      <CapasDeLaCara
                        enLaCara={capasEnLaCara(caraAbierta)}
                        delMuro={capasDelElegido.filter(
                          (c) => !capasEnLaCara(caraAbierta).some((e) => e.id === c.id)
                        )}
                        nombre={(c) => (c.tarea ? nombreDeCapa.get(c.tarea) ?? "?" : "Sin tarea")}
                        alSumar={(id) => ponerCapaEnCara(id, caraAbierta)}
                        alQuitar={(id) => quitarCapaDeCara(id, caraAbierta)}
                      />
                    )}
                    {caraAbierta?.propias && (
                      <>
                        <EditorDeCapas
                          capas={caraAbierta.capas}
                          disponibles={capasDisponibles}
                          primero={RUBROS_DE_PARED}
                          conAltura
                          alturaCielorraso={
                            dibujo.ambientes.find((a) => a.id === caraAbierta.ambienteId)
                              ?.alturaCielorraso ?? null
                          }
                          alCambiar={(nuevas) => ponerCapasDeCara(caraAbierta.clave, nuevas)}
                        />
                        {caraAbierta.propias && caraAbierta.ambienteId !== null && (
                          <button
                            type="button"
                            onClick={() => ponerCapasDeCara(caraAbierta.clave, null)}
                            style={botonChico}
                          >
                            Usar las del ambiente
                          </button>
                        )}
                      </>
                    )}
                  </Seccion>
                )}

                {encimados.has(muroElegido.id) && (
                  <p style={alerta}>Está encimado con otro muro: ese tramo se cuenta dos veces.</p>
                )}

                {medidasDelElegido && (
                  <Medidas
                    valores={[
                      { valor: formatMetros(medidasDelElegido.largo), nombre: "largo" },
                      { valor: formatM2(medidasDelElegido.superficie), nombre: "sin vanos" },
                      { valor: formatM3(medidasDelElegido.volumen), nombre: "ladrillo" },
                    ]}
                  />
                )}
              </section>
            )}

            {ambienteElegido && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Ambiente seleccionado</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={ambienteElegido.nombre}
                    onChange={(e) => {
                      // Sin pasar por el historial: deshacer letra por letra no es
                      // lo que uno espera de Ctrl+Z en un dibujo.
                      setTrazo({
                        escala,
                        dibujo: {
                          ...dibujo,
                          ambientes: dibujo.ambientes.map((a) =>
                            a.id === ambienteElegido.id ? { ...a, nombre: e.target.value } : a
                          ),
                        },
                      });
                      setSucio(true);
                    }}
                    onFocus={(e) => e.target.select()}
                    style={ui.input}
                  />
                </label>
                {mpp !== null && (
                  <>
                    <Renglon nombre="Superficie">
                      {formatM2(areaDe(ambienteElegido.puntos) * mpp * mpp)}
                    </Renglon>
                    <Renglon nombre="Perímetro">
                      {formatMetros(perimetroDe(ambienteElegido.puntos) * mpp)}
                    </Renglon>
                  </>
                )}
                {/* Las tres terminaciones del ambiente, cada una en su caja y de
                    abajo hacia arriba como en un corte: el piso, el
                    cielorraso y las paredes. Cada caja dice en qué orden van
                    sus capas, que es lo que no se entendía. */}
                <div style={cajaDeCapas}>
                  <p style={tituloDeCaja}>Piso</p>
                  <EditorDeCapas
                    capas={ambienteElegido.piso}
                    disponibles={capasDisponibles}
                    primero={RUBROS_DE_PISO}
                    conTotal
                    alCambiar={(nuevas) => cambiarAmbiente(ambienteElegido.id, { piso: nuevas })}
                  />
                  {/* El paquete de piso es lo que separa la losa del piso
                      terminado: si la estructura dice otra cosa, una de las
                      dos está mal. */}
                  {estructura.bajoNpt !== null &&
                    paqueteDePiso > 0 &&
                    Math.abs(paqueteDePiso - estructura.bajoNpt) > 0.005 && (
                      <p style={alerta}>
                        Estas capas suman {formatCm(paqueteDePiso)} y la estructura dice que la
                        losa queda {formatCm(estructura.bajoNpt)} bajo el piso terminado.
                      </p>
                    )}
                </div>

                <div style={cajaDeCapas}>
                  <p style={tituloDeCaja}>Cielorraso</p>
                  <label style={campo}>
                    <span style={rotulo}>A qué altura del piso está (m)</span>
                    <CampoMetros
                      key={ambienteElegido.id}
                      valor={ambienteElegido.alturaCielorraso}
                      vacio={`${formatMedida(alturaDePlanta)} — contra la losa`}
                      alCambiar={(alturaCielorraso) =>
                        cambiarAmbiente(ambienteElegido.id, { alturaCielorraso })
                      }
                      alVaciar={() =>
                        cambiarAmbiente(ambienteElegido.id, { alturaCielorraso: null })
                      }
                    />
                  </label>
                  {/* El modo cielorraso: el plano se transparenta y lo único
                      que se puede mover es este borde y su buña. */}
                  <button
                    type="button"
                    style={enCielorraso ? botonChicoPuesto : botonChico}
                    onClick={() => setVerCielorraso(!verCielorraso)}
                  >
                    {enCielorraso ? "Listo, volver al plano" : "Dibujar el cielorraso"}
                  </button>
                  {enCielorraso && (
                    <p style={ayuda}>
                      {mpp === null
                        ? "Sin escala no se puede medir."
                        : `${formatM2(areaDe(contornoDelCielorraso) * mpp * mpp)} de cielorraso`}
                      {ambienteElegido.contornoCielorraso === null
                        ? " — llega hasta los muros del ambiente."
                        : " — con su propio borde."}
                    </p>
                  )}
                  {ambienteElegido.contornoCielorraso !== null && (
                    <button
                      type="button"
                      style={botonChico}
                      onClick={() =>
                        cambiarAmbiente(ambienteElegido.id, { contornoCielorraso: null })
                      }
                    >
                      Que llegue hasta los muros
                    </button>
                  )}

                  <EditorDeCapas
                    capas={ambienteElegido.cielorraso}
                    disponibles={capasDisponibles}
                    primero={RUBROS_DE_CIELORRASO}
                    conTotal
                    alCambiar={(nuevas) =>
                      cambiarAmbiente(ambienteElegido.id, { cielorraso: nuevas })
                    }
                  />

                  {/* La buña: arranca siendo el perímetro y no guarda forma.
                      Se le corren los bordes en el plano, y ahí se queda con
                      los suyos. */}
                  <label style={casilla}>
                    <input
                      type="checkbox"
                      checked={ambienteElegido.buna !== null}
                      onChange={(e) =>
                        cambiarAmbiente(ambienteElegido.id, {
                          buna: e.target.checked ? { tarea: "", anillo: null } : null,
                        })
                      }
                    />
                    Lleva buña
                  </label>
                  {ambienteElegido.buna && (
                    <>
                      <SelectorDeTarea
                        valor={ambienteElegido.buna.tarea || null}
                        tareas={tareasPorMetro}
                        vacio="—"
                        alCambiar={(tarea) =>
                          cambiarAmbiente(ambienteElegido.id, {
                            buna: { tarea: tarea ?? "", anillo: bunaDelAmbiente?.anillo ?? null },
                          })
                        }
                      />
                      <p style={ayuda}>
                        {mpp === null
                          ? "Sin escala no se puede medir."
                          : `${formatMetros(largoDeBuna(anilloDeBuna(ambienteElegido), mpp))} de buña`}
                        {ambienteElegido.buna.anillo === null
                          ? " — sigue el borde del cielorraso."
                          : " — con su propio contorno."}
                      </p>
                      {ambienteElegido.buna.anillo !== null && (
                        <button
                          type="button"
                          style={botonChico}
                          onClick={() =>
                            cambiarAmbiente(ambienteElegido.id, {
                              buna: { tarea: bunaDelAmbiente?.tarea ?? "", anillo: null },
                            })
                          }
                        >
                          Volver al borde del cielorraso
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Las paredes: las capas de los muros, o una terminación
                    propia del ambiente que las reemplaza en todas sus caras
                    —el baño, con su porcelanato y su revoque—. */}
                {ambienteElegido.capas.length > 0 && (
                <div style={cajaDeCapas}>
                  <div style={cabezaDeParedes}>
                    <p style={tituloDeCaja}>Paredes</p>
                    <div style={selectorDeParedes}>
                      <button
                        type="button"
                        onClick={() => cambiarAmbiente(ambienteElegido.id, { capas: [] })}
                        style={ambienteElegido.capas.length === 0 ? opcionElegida : opcion}
                      >
                        Las del muro
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          ambienteElegido.capas.length === 0 &&
                          cambiarAmbiente(ambienteElegido.id, {
                            capas: aCapas(capasDeLosMurosDe(ambienteElegido.id)),
                          })
                        }
                        style={ambienteElegido.capas.length > 0 ? opcionElegida : opcion}
                      >
                        Propias
                      </button>
                    </div>
                  </div>
                  {ambienteElegido.capas.length > 0 && (
                    <ListaDeCapas
                      capas={ambienteElegido.capas.map(aCapaDeMuro)}
                      tareas={tareasDeCapa}
                      alCambiar={(nuevas) =>
                        cambiarAmbiente(ambienteElegido.id, {
                          // Vaciarla del todo vuelve a "las del muro".
                          capas: aCapas(nuevas),
                        })
                      }
                    />
                  )}
                </div>
                )}
                {carasConLasSuyas.length > 0 && mpp !== null && (
                  <>
                    <p style={nota}>
                      {carasConLasSuyas.length === carasDelAmbiente.length
                        ? "Todas sus caras llevan"
                        : `${carasConLasSuyas.length} de sus ${carasDelAmbiente.length} caras llevan`}{" "}
                      capas propias, puestas desde el muro:
                    </p>
                    {carasConLasSuyas.map((cara) => (
                      <button
                        key={cara.clave}
                        type="button"
                        // Lleva a su muro, con esa cara ya abierta para editarla.
                        onClick={() => {
                          elegir({ tipo: "muro", id: cara.muroId });
                          setCaraElegida(cara.clave);
                        }}
                        style={botonDeCara}
                      >
                        <span style={tituloDeCara}>
                          {cara.punta !== null ? "Canto" : "Cara"} de {formatMetros(cara.largo * mpp)} ·{" "}
                          {formatM2(cara.superficie)}
                        </span>
                        <span style={detalleRenglon}>{detalleDeCapas(cara, nombreDeCapa)}</span>
                      </button>
                    ))}
                    {/* Pasarlas sólo si son todas iguales y el ambiente no tiene
                        las suyas: de otro modo habría que elegir cuál pisa a cuál. */}
                    {todasLasMismas && ambienteElegido.capas.length === 0 && (
                      <button type="button" onClick={() => unificarParedes(true)} style={botonChico}>
                        Pasarlas al ambiente
                      </button>
                    )}
                    {ambienteElegido.capas.length > 0 && (
                      <button type="button" onClick={() => unificarParedes(false)} style={botonChico}>
                        Que lleven las del ambiente
                      </button>
                    )}
                  </>
                )}
                {ambienteTorcido && ambienteEscuadrado && (
                  <button
                    type="button"
                    onClick={() =>
                      cambiar({
                        escala,
                        dibujo: {
                          ...dibujo,
                          ambientes: dibujo.ambientes.map((a) =>
                            a.id === ambienteElegido.id ? { ...a, puntos: ambienteEscuadrado } : a
                          ),
                        },
                      })
                    }
                    style={botonChico}
                  >
                    Escuadrar
                  </button>
                )}
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar ambiente
                </button>
              </section>
            )}

            {columnaElegida && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Columna seleccionada</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={columnaElegida.nombre}
                    onChange={(e) =>
                      cambiarPieza("columnas", columnaElegida.id, { nombre: e.target.value }, false)
                    }
                    style={ui.input}
                  />
                </label>
                <CamposDeMaterial
                  material={columnaElegida.material}
                  perfil={columnaElegida.perfil}
                  alCambiar={(cambios) =>
                    // El perfil, mientras se tipea, no entra al historial.
                    cambiarPieza(
                      "columnas",
                      columnaElegida.id,
                      cambios,
                      cambios.material !== undefined
                    )
                  }
                />
                {columnaElegida.material !== "metalica" && (
                  <TareaDePieza
                    valor={columnaElegida.tarea}
                    tipos={tareasDePieza(tiposDeMuro, "columnas")}
                    alCambiar={(tarea) => cambiarPieza("columnas", columnaElegida.id, { tarea })}
                    sinTarea={estructura.columnas.filter(
                      (p) =>
                        p.id !== columnaElegida.id && p.tarea === null && p.material !== "metalica"
                    )}
                    plural="columnas"
                    ponerA={(ids, tarea) => cambiarPiezas("columnas", ids, { tarea })}
                  />
                )}
                {columnaElegida.material !== "metalica" && (
                  <CarasVistas
                    lados="Todos los lados vistos"
                    cuantos={4}
                    vistas={columnaElegida.vistas}
                    alCambiar={(cambios) => cambiarPieza("columnas", columnaElegida.id, cambios)}
                    medida={encofrado?.piezas.find((p) => p.id === columnaElegida.id)}
                  />
                )}

                <div style={dosCampos}>
                  <label style={campo}>
                    <span style={rotulo}>Ancho (m)</span>
                    <CampoMetros
                      key={columnaElegida.id}
                      valor={columnaElegida.ancho}
                      alCambiar={(ancho) => cambiarPieza("columnas", columnaElegida.id, { ancho })}
                    />
                  </label>
                  <label style={campo}>
                    <span style={rotulo}>Profundidad (m)</span>
                    <CampoMetros
                      key={columnaElegida.id}
                      valor={columnaElegida.profundidad}
                      alCambiar={(profundidad) =>
                        cambiarPieza("columnas", columnaElegida.id, { profundidad })
                      }
                    />
                  </label>
                </div>
                <div style={dosCampos}>
                  <div style={campo}>
                    <span style={rotulo}>Se agarra de</span>
                    <SelectorAncla
                      valor={columnaElegida.ancla}
                      alCambiar={(ancla) => {
                        if (mpp === null) return;
                        // La columna no se mueve: cambia desde dónde crece y
                        // alrededor de qué punto gira.
                        cambiarPieza("columnas", columnaElegida.id, {
                          ancla,
                          p: puntoDeAncla(columnaElegida, mpp, ancla),
                        });
                      }}
                    />
                  </div>
                  <label style={campo}>
                    <span style={rotulo}>Giro (°)</span>
                    <CampoGiro
                      key={columnaElegida.id}
                      valor={columnaElegida.giro}
                      alCambiar={(giro) => cambiarPieza("columnas", columnaElegida.id, { giro })}
                    />
                  </label>
                </div>
                <AlturaDeColumna
                  key={columnaElegida.id}
                  columna={columnaElegida}
                  medida={medidaDeLaColumna}
                  alCambiar={(cambios) => cambiarPieza("columnas", columnaElegida.id, cambios)}
                />
                {(() => {
                  const medida = hormigon?.columnas.find((c) => c.id === columnaElegida.id);
                  return medida ? (
                    <>
                      <Renglon nombre="Nivel">
                        {formatNivel(medida.desde)} a {formatNivel(medida.hasta)}
                      </Renglon>
                      {/* Una metálica no lleva hormigón: lo suyo es el largo
                          del perfil. */}
                      {medida.material === "metalica" ? (
                        <Renglon nombre="Largo del perfil" fuerte>
                          {formatMetros(medida.alto)}
                        </Renglon>
                      ) : (
                        <Renglon nombre="Hormigón" fuerte>
                          {formatM3(medida.neto)}
                        </Renglon>
                      )}
                    </>
                  ) : null;
                })()}
                {/* En qué planta está, para corregirlo: la dibujada en Vigas
                    de Fundación que era de Planta Baja. */}
                {plantasDeObra.length > 1 && (
                  <label style={campo}>
                    <span style={rotulo}>Planta</span>
                    <select
                      value={planta.id}
                      disabled={guardando}
                      onChange={(e) => {
                        if (e.target.value !== planta.id) pasarColumnaA(columnaElegida, e.target.value);
                      }}
                      style={ui.input}
                    >
                      {plantasDeObra.map((p) => {
                        const pisos = pisosDeObra.filter((piso) => piso.plantaId === p.id);
                        const nivel =
                          pisos.length > 0 ? ` · NPT ${pisos.map((piso) => formatNivel(piso.cota)).join(", ")}` : "";
                        const sePuede = p.id === planta.id || (p.conGuia && metrosPorPixel(p.escala) !== null);
                        return (
                          <option key={p.id} value={p.id} disabled={!sePuede}>
                            {p.nombre}
                            {p.id === planta.id ? " (ésta)" : sePuede ? nivel : " · sin escala o sin punto guía"}
                          </option>
                        );
                      })}
                    </select>
                    {(dibujo.guia === null || mpp === null) && (
                      <span style={nota}>Para pasarla a otra, esta planta necesita la escala y el punto guía.</span>
                    )}
                  </label>
                )}
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar columna
                </button>
              </section>
            )}

            {vigaElegida && vigaElegida.tabique && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Tabique seleccionado</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={vigaElegida.nombre}
                    onChange={(e) =>
                      cambiarPieza("vigas", vigaElegida.id, { nombre: e.target.value }, false)
                    }
                    style={ui.input}
                  />
                </label>
                <TareaDePieza
                  valor={vigaElegida.tarea}
                  tipos={tareasDePieza(tiposDeMuro, "tabiques")}
                  alCambiar={(tarea) => cambiarPieza("vigas", vigaElegida.id, { tarea })}
                  sinTarea={estructura.vigas.filter(
                    (p) => p.id !== vigaElegida.id && p.tabique && p.tarea === null
                  )}
                  plural="tabiques"
                  ponerA={(ids, tarea) => cambiarPiezas("vigas", ids, { tarea })}
                />
                <CarasVistas
                  lados="Todas sus caras vistas"
                  cuantos={4}
                  vistas={vigaElegida.vistas}
                  alCambiar={(cambios) => cambiarPieza("vigas", vigaElegida.id, cambios)}
                  medida={encofrado?.piezas.find((p) => p.id === vigaElegida.id)}
                />
                <label style={campo}>
                  <span style={rotulo}>Espesor (m)</span>
                  <CampoMetros
                    key={vigaElegida.id}
                    valor={vigaElegida.ancho}
                    alCambiar={(ancho) => cambiarPieza("vigas", vigaElegida.id, { ancho })}
                  />
                </label>
                {/* De dónde arranca sobre el piso terminado y cuánto sube.
                    Vacíos, lo que le toca: de la losa de abajo a la de arriba,
                    y eso se lee en el campo. */}
                {(() => {
                  const medida = hormigon?.vigas.find((v) => v.id === vigaElegida.id);
                  return (
                    <div style={dosCampos}>
                      <label style={campo}>
                        <span style={rotulo}>Desde NPT (m)</span>
                        <CampoNivel
                          key={vigaElegida.id}
                          etiqueta="De dónde arranca, desde el NPT"
                          valor={vigaElegida.desde}
                          vacio={medida ? formatNivel(medida.desde) : undefined}
                          alCambiar={(desde) => cambiarPieza("vigas", vigaElegida.id, { desde })}
                        />
                      </label>
                      <label style={campo}>
                        <span style={rotulo}>Altura (m)</span>
                        <CampoMetros
                          key={vigaElegida.id}
                          valor={vigaElegida.altura}
                          vacio={medida ? formatMedida(medida.hasta - medida.desde) : undefined}
                          alCambiar={(altura) => cambiarPieza("vigas", vigaElegida.id, { altura })}
                          alVaciar={() => cambiarPieza("vigas", vigaElegida.id, { altura: null })}
                        />
                      </label>
                    </div>
                  );
                })()}
                <label style={campo}>
                  <span style={rotulo}>Línea de referencia</span>
                  <SelectorReferencia
                    valor={vigaElegida.referencia}
                    alCambiar={(referencia) => cambiarPieza("vigas", vigaElegida.id, { referencia })}
                  />
                </label>
                {(() => {
                  const medida = hormigon?.vigas.find((v) => v.id === vigaElegida.id);
                  if (!medida) return null;
                  return (
                    <>
                      <Renglon nombre="Largo">{formatMetros(medida.largo)}</Renglon>
                      <Renglon nombre="Nivel">
                        {formatNivel(medida.desde)} a {formatNivel(medida.hasta)}
                      </Renglon>
                      <Renglon nombre="Hormigón" fuerte>
                        {formatM3(medida.neto)}
                      </Renglon>
                    </>
                  );
                })()}
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar tabique
                </button>
              </section>
            )}

            {vigaElegida && !vigaElegida.tabique && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Viga seleccionada</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={vigaElegida.nombre}
                    onChange={(e) =>
                      cambiarPieza("vigas", vigaElegida.id, { nombre: e.target.value }, false)
                    }
                    style={ui.input}
                  />
                </label>
                <CamposDeMaterial
                  material={vigaElegida.material}
                  perfil={vigaElegida.perfil}
                  alCambiar={(cambios) =>
                    cambiarPieza("vigas", vigaElegida.id, cambios, cambios.material !== undefined)
                  }
                />
                {vigaElegida.material !== "metalica" && (
                  <TareaDePieza
                    valor={vigaElegida.tarea}
                    tipos={tareasDePieza(tiposDeMuro, "vigas")}
                    alCambiar={(tarea) => cambiarPieza("vigas", vigaElegida.id, { tarea })}
                    sinTarea={estructura.vigas.filter(
                      (p) =>
                        p.id !== vigaElegida.id && p.tarea === null && p.material !== "metalica" && !p.tabique
                    )}
                    plural="vigas"
                    ponerA={(ids, tarea) => cambiarPiezas("vigas", ids, { tarea })}
                  />
                )}
                {vigaElegida.material !== "metalica" && (
                  <CarasVistas
                    lados="Todas sus caras vistas"
                    cuantos={4}
                    vistas={vigaElegida.vistas}
                    fondoVisto={vigaElegida.fondoVisto}
                    alCambiar={(cambios) => cambiarPieza("vigas", vigaElegida.id, cambios)}
                    medida={encofrado?.piezas.find((p) => p.id === vigaElegida.id)}
                  />
                )}

                <div style={dosCampos}>
                  <label style={campo}>
                    <span style={rotulo}>Ancho (m)</span>
                    <CampoMetros
                      key={vigaElegida.id}
                      valor={vigaElegida.ancho}
                      alCambiar={(ancho) => cambiarPieza("vigas", vigaElegida.id, { ancho })}
                    />
                  </label>
                  <label style={campo}>
                    <span style={rotulo}>Alto (m)</span>
                    <CampoMetros
                      key={vigaElegida.id}
                      valor={vigaElegida.alto}
                      alCambiar={(alto) => cambiarPieza("vigas", vigaElegida.id, { alto })}
                    />
                  </label>
                </div>
                <label style={campo}>
                  <span style={rotulo}>Línea de referencia</span>
                  <SelectorReferencia
                    valor={vigaElegida.referencia}
                    alCambiar={(referencia) => cambiarPieza("vigas", vigaElegida.id, { referencia })}
                  />
                </label>
                {(() => {
                  const v = vigaElegida;
                  const medida = hormigon?.vigas.find((m) => m.id === v.id);
                  const alMilimetro = (n: number) => Math.round(n * 1000) / 1000;
                  // En qué nivel de la obra queda, si la planta es de un
                  // solo piso: el NPT de la planta más lo de la viga.
                  const cotaDePlanta = pisosDeLaPlanta.length === 1 ? pisosDeLaPlanta[0].cota : null;
                  // Cambiar de cara no mueve la viga: el número se vuelve a
                  // contar hasta la otra. La que va con su losa sigue así.
                  const medirA = (nivelDe: Viga["nivelDe"]) => {
                    const arriba = caraDeArribaDeViga(v);
                    cambiarPieza(
                      "vigas",
                      v.id,
                      arriba === null
                        ? { nivelDe }
                        : { nivelDe, nivel: alMilimetro(nivelDe === "fondo" ? arriba - v.alto : arriba) }
                    );
                  };
                  return (
                    <>
                      {/* El nivel, con desde dónde se toma y a qué cara
                          (pedido del usuario, 30/12/2026): del NPT de esta
                          planta, con su signo, a la cara de arriba o al
                          fondo. Antes era sólo la de arriba y sin signo: una
                          viga de fundación no se podía bajar. */}
                      <div style={dosCampos}>
                        <label style={campo}>
                          <span style={rotulo}>Nivel (m)</span>
                          <CampoNivel
                            key={v.id}
                            etiqueta="Nivel de la viga, desde el NPT de la planta"
                            valor={v.nivel}
                            vacio={
                              medida
                                ? formatNivel(v.nivelDe === "fondo" ? medida.desde : medida.hasta)
                                : undefined
                            }
                            alCambiar={(nivel) => cambiarPieza("vigas", v.id, { nivel })}
                          />
                        </label>
                        <label style={campo}>
                          <span style={rotulo}>Medido a</span>
                          <select
                            value={v.nivelDe}
                            onChange={(e) => medirA(e.target.value as Viga["nivelDe"])}
                            style={ui.input}
                          >
                            <option value="arriba">Cara de arriba</option>
                            <option value="fondo">Fondo</option>
                          </select>
                        </label>
                      </div>
                      <p style={nota}>
                        Desde el piso terminado de esta planta
                        {cotaDePlanta !== null ? ` (${formatNivel(cotaDePlanta)} en la obra)` : ""}: 0 es
                        en el piso, −0,40 cuarenta centímetros más abajo.{" "}
                        {v.material === "metalica"
                          ? "Vacío: contra el fondo de su losa."
                          : "Vacío: al ras de arriba de su losa. El alto incluye la losa."}
                      </p>
                      {medida && (
                        <>
                          <Renglon nombre="Largo">{formatMetros(medida.largo)}</Renglon>
                          <Renglon nombre="Fondo a cara de arriba">
                            {formatNivel(medida.desde)} a {formatNivel(medida.hasta)}
                          </Renglon>
                          {cotaDePlanta !== null && (
                            <Renglon nombre="En la obra">
                              {formatNivel(cotaDePlanta + medida.desde)} a{" "}
                              {formatNivel(cotaDePlanta + medida.hasta)}
                            </Renglon>
                          )}
                          {medida.bajoLosa !== null && (
                            <Renglon nombre="Bajo fondo de losa">
                              {formatMetros(medida.bajoLosa)}
                            </Renglon>
                          )}
                          {medida.material === "metalica" ? (
                            <Renglon nombre="Largo del perfil" fuerte>
                              {formatMetros(medida.largo)}
                            </Renglon>
                          ) : (
                            <Renglon nombre="Hormigón" fuerte>
                              {formatM3(medida.neto)}
                            </Renglon>
                          )}
                          {medida.bruto - medida.neto > 0.0005 && (
                            <p style={detalleRenglon}>
                              Entera son {formatM3(medida.bruto)}: el resto ya está contado en las
                              columnas, la losa u otra viga.
                            </p>
                          )}
                        </>
                      )}
                    </>
                  );
                })()}
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar viga
                </button>
              </section>
            )}

            {losaElegida && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Losa seleccionada</h3>
                <label style={campo}>
                  <span style={rotulo}>Nombre</span>
                  <input
                    type="text"
                    value={losaElegida.nombre}
                    onChange={(e) =>
                      cambiarPieza("losas", losaElegida.id, { nombre: e.target.value }, false)
                    }
                    style={ui.input}
                  />
                </label>
                <TareaDePieza
                  valor={losaElegida.tarea}
                  tipos={tareasDePieza(tiposDeMuro, "losas")}
                  alCambiar={(tarea) => cambiarPieza("losas", losaElegida.id, { tarea })}
                  sinTarea={estructura.losas.filter(
                    (p) => p.id !== losaElegida.id && p.tarea === null
                  )}
                  plural="losas"
                  ponerA={(ids, tarea) => cambiarPiezas("losas", ids, { tarea })}
                />
                <CarasVistas
                  lados="Todos los cantos vistos"
                  cuantos={losaElegida.puntos.length}
                  vistas={losaElegida.vistas}
                  fondoVisto={losaElegida.fondoVisto}
                  alCambiar={(cambios) => cambiarPieza("losas", losaElegida.id, cambios)}
                  medida={encofrado?.piezas.find((p) => p.id === losaElegida.id)}
                />
                {/* El nivel, con desde dónde se toma y a qué cara (pedido del
                    usuario, 29/12/2026): del piso que sostiene —lo de
                    siempre— o del NPT de esta planta, a la cara de arriba o
                    al fondo. Rótulos cortos: cada par, en un renglón. */}
                {(() => {
                  const l = losaElegida;
                  const medida = hormigon?.losas.find((m) => m.id === l.id);
                  const deLaPlanta =
                    estructura.bajoNpt !== null ? `${formatNivel(-estructura.bajoNpt)} — el de la planta` : "sin definir";
                  const alMilimetro = (n: number) => Math.round(n * 1000) / 1000;
                  // Cambiar de referencia no mueve la losa: el número se
                  // vuelve a contar desde lo nuevo. La que va con lo de toda
                  // la planta sigue así.
                  const referencia = (cambios: Partial<Pick<Losa, "nivelDesde" | "nivelDe">>) => {
                    const desde = cambios.nivelDesde ?? l.nivelDesde;
                    const de = cambios.nivelDe ?? l.nivelDe;
                    const base = { nivelDesde: desde, nivelDe: de };
                    if (!nivelPropioDeLosa(l) || !medida) {
                      cambiarPieza("losas", l.id, base);
                      return;
                    }
                    const cara = de === "fondo" ? medida.desde : medida.hasta;
                    if (desde === "planta") {
                      cambiarPieza("losas", l.id, { ...base, nivel: alMilimetro(cara) });
                    } else if (pisoAPiso !== null && pisoAPiso - cara >= 0) {
                      cambiarPieza("losas", l.id, { ...base, bajoNpt: alMilimetro(pisoAPiso - cara) });
                    } else {
                      cambiarPieza("losas", l.id, base);
                    }
                  };
                  return (
                    <>
                      <div style={dosCampos}>
                        <label style={campo}>
                          <span style={rotulo}>Espesor (m)</span>
                          <CampoMetros
                            key={l.id}
                            valor={l.espesor}
                            alCambiar={(espesor) => cambiarPieza("losas", l.id, { espesor })}
                          />
                        </label>
                        <label style={campo}>
                          <span style={rotulo}>Nivel (m)</span>
                          {l.nivelDesde === "planta" ? (
                            <CampoNivel
                              key={`${l.id}-planta`}
                              valor={l.nivel}
                              vacio={deLaPlanta}
                              alCambiar={(nivel) => cambiarPieza("losas", l.id, { nivel })}
                            />
                          ) : (
                            <CampoBajoNpt
                              key={`${l.id}-sostiene`}
                              valor={l.bajoNpt}
                              vacio={deLaPlanta}
                              alCambiar={(bajoNpt) => cambiarPieza("losas", l.id, { bajoNpt })}
                            />
                          )}
                        </label>
                      </div>
                      <label style={campo}>
                        <span style={rotulo}>Nivel medido desde</span>
                        <select
                          value={l.nivelDesde}
                          onChange={(e) => referencia({ nivelDesde: e.target.value as Losa["nivelDesde"] })}
                          style={ui.input}
                        >
                          <option value="sostiene">El piso de arriba, que sostiene</option>
                          <option value="planta">El NPT de esta planta</option>
                        </select>
                      </label>
                      <label style={campo}>
                        <span style={rotulo}>Hasta</span>
                        <select
                          value={l.nivelDe}
                          onChange={(e) => referencia({ nivelDe: e.target.value as Losa["nivelDe"] })}
                          style={ui.input}
                        >
                          <option value="arriba">La cara de arriba de la losa</option>
                          <option value="fondo">El fondo de la losa</option>
                        </select>
                      </label>
                      <p style={nota}>
                        {l.nivelDesde === "planta"
                          ? `Desde el piso terminado de esta planta: 0 es en el piso, +0,60 sesenta centímetros más arriba.`
                          : `Desde el piso terminado que sostiene: −0,05 es cinco centímetros más abajo.`}{" "}
                        Vacío, lo de toda la planta.
                        {l.nivelDesde === "sostiene" &&
                          pisoAPiso === null &&
                          " Hace falta que la planta sea de algún piso de la obra."}
                      </p>
                    </>
                  );
                })()}
                {(() => {
                  const medida = hormigon?.losas.find((l) => l.id === losaElegida.id);
                  return medida ? (
                    <>
                      <Renglon nombre="Superficie">{formatM2(medida.superficie)}</Renglon>
                      <Renglon nombre="Fondo a cara de arriba">
                        {formatNivel(medida.desde)} a {formatNivel(medida.hasta)}
                      </Renglon>
                      <Renglon nombre="Hormigón" fuerte>
                        {formatM3(medida.neto)}
                      </Renglon>
                    </>
                  ) : null;
                })()}
                <button type="button" onClick={borrarSeleccion} style={botonBorrar}>
                  Borrar losa
                </button>
              </section>
            )}

            {/* Una sola cosa elegida también se copia y se espeja, como varias.
                Lo que vive encima de otra —una abertura, una capa— no: se
                llevaría lo suyo entero. */}
            {seleccion &&
              seleccion.tipo !== "varios" &&
              (herramienta === "seleccionar" || herramienta === "mover") &&
              (() => {
                const pieza = piezaDe(seleccion);
                if (!pieza || pieza.id !== seleccion.id) return null;
                const piezas = [pieza];
                const espejar = (copia: boolean) => (eje: "vertical" | "horizontal" | "linea" | "medio") =>
                  eje === "linea" || eje === "medio"
                    ? empezarEje(piezas, copia, eje === "medio")
                    : espejarSobreEje(piezas, eje, copia);
                return (
                  <section key={`copiar-${seleccion.tipo}-${seleccion.id}`} style={bloqueDePanel}>
                    <Seccion titulo="Copiar y espejar">
                      <Fila icono="copiar" nombre="Copiar">
                        <div style={botonesDeEspejo}>
                          <button
                            type="button"
                            title="Copiar lo elegido"
                            aria-label="Copiar lo elegido"
                            onClick={() => empezarCopia(piezas)}
                            style={botonDeEspejo}
                          >
                            <IconoHerramienta nombre="pegar" size={16} />
                          </button>
                        </div>
                      </Fila>
                      <Fila icono="invertir" nombre="Lo elegido">
                        <BotonesDeEspejo alEspejar={espejar(false)} />
                      </Fila>
                      <Fila icono="duplicar" nombre="Una copia">
                        <BotonesDeEspejo alEspejar={espejar(true)} />
                      </Fila>
                    </Seccion>
                  </section>
                );
              })()}
          </div>

          <div style={solapa === "medidas" ? contenidoDeSolapa : oculto}>
            {/* En el modo Venta, lo que se vende: de esta planta por tipo y,
                con las otras, lo de toda la obra, que es lo que va a Datos
                de obra. */}
            {modo === "venta" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Superficies</h3>
                {!medidasDeVenta || dibujo.superficies.length === 0 ? (
                  <p style={nota}>Nada todavía.</p>
                ) : (
                  <>
                    {TIPOS_DE_SUPERFICIE.map(({ valor, nombre: tipo }) =>
                      medidasDeVenta.porTipo[valor].area > 0 ? (
                        <Renglon key={valor} nombre={`${tipo} · ${formatM2(medidasDeVenta.porTipo[valor].area)}`}>
                          {formatM2(medidasDeVenta.porTipo[valor].venta)}
                        </Renglon>
                      ) : null
                    )}
                    <Renglon nombre="Venta por piso" fuerte>
                      {formatM2(medidasDeVenta.venta)}
                    </Renglon>
                    <Renglon nombre={medidasDeVenta.obraDesde === "obra" ? "Construcción por piso" : "Obra por piso"}>
                      {formatM2(medidasDeVenta.obra)}
                    </Renglon>
                    {pisosDeVenta > 1 && (
                      <Renglon nombre={`Por ${pisosDeVenta} pisos`}>
                        {formatM2(medidasDeVenta.venta * pisosDeVenta)}
                      </Renglon>
                    )}
                    {medidasDeVenta.lote > 0 && <Renglon nombre="Lote">{formatM2(medidasDeVenta.lote)}</Renglon>}
                  </>
                )}
              </section>
            )}
            {modo === "venta" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Toda la obra</h3>
                <Renglon nombre="Venta" fuerte>
                  {formatM2(venta.otras.venta + (medidasDeVenta?.venta ?? 0) * pisosDeVenta)}
                </Renglon>
                <Renglon nombre="Obra">
                  {formatM2(venta.otras.obra + (medidasDeVenta?.obra ?? 0) * pisosDeVenta)}
                </Renglon>
                {(venta.otras.lote ?? 0) + (medidasDeVenta?.lote ?? 0) > 0 && (
                  <Renglon nombre="Lote">{formatM2((venta.otras.lote ?? 0) + (medidasDeVenta?.lote ?? 0))}</Renglon>
                )}
              </section>
            )}
            {/* En el modo Electricidad, lo primero son sus bocas: es lo que
                se está contando. */}
            {modo === "electricidad" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Electricidad</h3>
                <MedidasDeElectricidad
                  bocas={conTareaEfectiva(bocas, tareasDeLaBoca)}
                  tareas={tareasDeLaBoca}
                  pisos={
                    pisosDeLaPlanta.length > 0 ? pisosDeLaPlanta.length : Math.max(1, Number(repeticiones) || 1)
                  }
                />
              </section>
            )}
            {modo === "estructura" && hormigon && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Estructura</h3>
                {!hayEstructura && <p style={nota}>Nada todavía.</p>}

                {columnasDeHormigon.length > 0 && (
                  <Grupo titulo="Columnas" total={formatM3(hormigon.totalColumnas)}>
                    {gruposDeColumnas(estructura.columnas, columnasDeHormigon).map((g) => (
                      <Renglon
                        key={g.clave}
                        nombre={`${g.nombre} · h ${formatMedida(g.alto)} · ${g.cantidad} u`}
                      >
                        {formatM3(g.neto)}
                      </Renglon>
                    ))}
                    <Renglon nombre={`Total · ${columnasDeHormigon.length} u`} fuerte>
                      {formatM3(hormigon.totalColumnas)}
                    </Renglon>
                  </Grupo>
                )}

                {/* Las metálicas, por perfil y en metros: es como se piden. */}
                {columnasMetalicas.length > 0 && (
                  <Grupo
                    titulo="Columnas metálicas"
                    total={formatMetros(columnasMetalicas.reduce((t, c) => t + c.alto, 0))}
                  >
                    {gruposDeColumnas(estructura.columnas, columnasMetalicas).map((g) => (
                      <Renglon
                        key={g.clave}
                        nombre={`${g.nombre} · h ${formatMedida(g.alto)} · ${g.cantidad} u`}
                      >
                        {formatMetros(g.largo)}
                      </Renglon>
                    ))}
                    <Renglon nombre={`Total · ${columnasMetalicas.length} u`} fuerte>
                      {formatMetros(columnasMetalicas.reduce((t, c) => t + c.alto, 0))}
                    </Renglon>
                  </Grupo>
                )}

                {vigasDeHormigon.length > 0 && (
                  <Grupo titulo="Vigas" total={formatM3(hormigon.totalVigas)}>
                    {vigasDeHormigon.map((medida) => {
                      const viga = estructura.vigas.find((v) => v.id === medida.id);
                      return (
                        <Renglon
                          key={medida.id}
                          nombre={`${medida.nombre || "Viga"} · ${viga ? formatSeccion(viga.ancho, viga.alto) : ""} · ${formatMetros(medida.largo)}`}
                        >
                          {formatM3(medida.neto)}
                        </Renglon>
                      );
                    })}
                    <Renglon
                      nombre={`Total · ${formatMetros(vigasDeHormigon.reduce((t, v) => t + v.largo, 0))}`}
                      fuerte
                    >
                      {formatM3(hormigon.totalVigas)}
                    </Renglon>
                  </Grupo>
                )}

                {/* Las metálicas, juntas por perfil: al herrero se le piden
                    tantos metros de cada uno, no viga por viga. */}
                {vigasMetalicas.length > 0 && (
                  <Grupo
                    titulo="Vigas metálicas"
                    total={formatMetros(vigasMetalicas.reduce((t, v) => t + v.largo, 0))}
                  >
                    {perfilesDeVigas(estructura.vigas, vigasMetalicas).map((g) => (
                      <Renglon key={g.nombre} nombre={`${g.nombre} · ${g.cantidad} u`}>
                        {formatMetros(g.largo)}
                      </Renglon>
                    ))}
                    <Renglon nombre={`Total · ${vigasMetalicas.length} u`} fuerte>
                      {formatMetros(vigasMetalicas.reduce((t, v) => t + v.largo, 0))}
                    </Renglon>
                  </Grupo>
                )}

                {hormigon.losas.length > 0 && (
                  <Grupo titulo="Losas" total={formatM3(hormigon.totalLosas)}>
                    {hormigon.losas.map((medida) => {
                      const losa = estructura.losas.find((l) => l.id === medida.id);
                      return (
                        <Renglon
                          key={medida.id}
                          nombre={`${medida.nombre || "Losa"} · e ${losa ? formatEspesor(losa.espesor) : ""} · ${formatM2(medida.superficie)}`}
                        >
                          {formatM3(medida.neto)}
                        </Renglon>
                      );
                    })}
                    <Renglon nombre="Total" fuerte>
                      {formatM3(hormigon.totalLosas)}
                    </Renglon>
                  </Grupo>
                )}

                {hayEstructura && (
                  <>
                    <p style={subtitulo}>Toda la estructura</p>
                    <Renglon nombre="Hormigón" fuerte>
                      {formatM3(hormigon.total)}
                    </Renglon>
                    {pisos > 1 && (
                      <Renglon nombre={`En los ${pisos} pisos`}>
                        {formatM3(hormigon.total * pisos)}
                      </Renglon>
                    )}
                    {/* Para que el número no parezca corto contra una cuenta a
                        mano, pieza por pieza. */}
                    {hormigon.descontado > 0.0005 && (
                      <p style={nota}>
                        Los cruces se cuentan una vez: {formatM3(hormigon.descontado)} descontados. El
                        nudo es de la columna, después de la losa y después de la viga.
                      </p>
                    )}
                  </>
                )}
              </section>
            )}

            <section style={bloque}>
              {/* El título sólo hace falta cuando arriba está el hormigón. */}
              {modo === "estructura" && <h3 style={tituloBloque}>Arquitectura</h3>}

              {medidas === null ? (
                <p style={nota}>Marcá la escala para ver las medidas.</p>
              ) : (
                <>
                  <Grupo titulo="Muros" total={formatMetros(medidas.largoDeMuros)}>
                    {medidas.murosPorEspesor.length === 0 && <p style={nota}>Ninguno todavía.</p>}
                    {medidas.murosPorEspesor.map((g) => (
                      <Renglon
                        key={g.espesor}
                        nombre={`${formatEspesor(g.espesor)} · ${g.cantidad} ${g.cantidad === 1 ? "tramo" : "tramos"}`}
                      >
                        {formatMetros(g.largo)}
                      </Renglon>
                    ))}
                    {medidas.murosPorEspesor.length > 0 && (
                      <>
                        <Renglon nombre="Total" fuerte>
                          {formatMetros(medidas.largoDeMuros)}
                        </Renglon>
                        <Renglon nombre="Pared, una cara">{formatM2(medidas.paredUnaCara)}</Renglon>
                        {medidas.vanos > 0 && (
                          <>
                            <Renglon nombre="Vanos">− {formatM2(medidas.vanos)}</Renglon>
                            <Renglon nombre="Pared sin vanos" fuerte>
                              {formatM2(medidas.paredSinVanos)}
                            </Renglon>
                          </>
                        )}
                      </>
                    )}
                  </Grupo>

                  {terminaciones && terminaciones.muros.length > 0 && (
                    <Grupo titulo="Mampostería">
                      {terminaciones.muros.map((fila) => (
                        <Renglon
                          key={fila.capa}
                          nombre={tipoPorId.get(fila.capa)?.nombre ?? "Tarea que ya no está en el catálogo"}
                        >
                          {cantidadDeMuro(fila, tipoPorId.get(fila.capa)?.unidad)}
                        </Renglon>
                      ))}
                      {terminaciones.murosSinTipo > 0.005 && (
                        <Renglon nombre="Muros sin tipo">
                          {formatM2(terminaciones.murosSinTipo)}
                        </Renglon>
                      )}
                      {/* Para que el número no parezca corto contra el largo
                          por la altura: donde hay hormigón no hay ladrillo. */}
                      {terminaciones.hormigonEnMuros > 0.005 && (
                        <p style={detalleRenglon}>
                          Ya descontados {formatM2(terminaciones.hormigonEnMuros)} que ocupan las
                          columnas y las vigas.
                        </p>
                      )}
                    </Grupo>
                  )}

                  {solapes.length > 0 && (
                    <p style={alerta}>
                      {solapes.length === 1
                        ? "Hay dos muros encimados"
                        : `Hay ${solapes.length} pares de muros encimados`}
                      : {formatMetros(largoEncimado)} están contados dos veces. Van en rojo en el
                      plano.
                    </p>
                  )}

                  <Grupo titulo="Ambientes" total={formatM2(medidas.areaDeAmbientes)}>
                    {medidas.ambientes.length === 0 && <p style={nota}>Ninguno todavía.</p>}
                    {medidas.ambientes.map((a) => (
                      <Renglon key={a.id} nombre={a.nombre || "Sin nombre"}>
                        {formatM2(a.area)}
                      </Renglon>
                    ))}
                    {medidas.ambientes.length > 0 && (
                      <Renglon nombre="Total" fuerte>
                        {formatM2(medidas.areaDeAmbientes)}
                      </Renglon>
                    )}
                  </Grupo>

                  {terminaciones && terminaciones.porCapa.length > 0 && (
                    <Grupo titulo="Terminaciones de pared">
                      <FilasDeCapas filas={terminaciones.porCapa} nombres={nombreDeCapa} />
                      {/* Lo que falta: sin esto, un baño terminado y el resto sin
                          tocar se leería como la planta entera. */}
                      {terminaciones.sinTerminacion > 0.005 && (
                        <Renglon nombre="Caras sin terminación">
                          {formatM2(terminaciones.sinTerminacion)}
                        </Renglon>
                      )}
                    </Grupo>
                  )}

                  {terminaciones && terminaciones.zocalos.length > 0 && (
                    <Grupo titulo="Zócalos">
                      {terminaciones.zocalos.map((z) => (
                        <Renglon key={z.capa} nombre={nombreDeCapa.get(z.capa) ?? "?"}>
                          {formatMetros(z.largo)}
                        </Renglon>
                      ))}
                    </Grupo>
                  )}

                  {terminaciones && terminaciones.pisos.length > 0 && (
                    <Grupo titulo="Pisos">
                      <FilasDeCapas filas={terminaciones.pisos} nombres={nombreDeCapa} />
                      {terminaciones.sinPiso > 0.005 && (
                        <Renglon nombre="Ambientes sin piso">
                          {formatM2(terminaciones.sinPiso)}
                        </Renglon>
                      )}
                    </Grupo>
                  )}

                  {/* Las banquinas, todas juntas y en las tres medidas: cuál
                      se lleva cada tarea lo dice su unidad, al pasar al cómputo. */}
                  {terminaciones && terminaciones.banquinas.length > 0 && (
                    <Grupo titulo="Banquinas" total={`${terminaciones.banquinas.length} u`}>
                      <Renglon nombre="Superficie, con los frentes">
                        {formatM2(terminaciones.banquinas.reduce((t, b) => t + b.superficie, 0))}
                      </Renglon>
                      <Renglon nombre="Frentes">
                        {formatMetros(terminaciones.banquinas.reduce((t, b) => t + b.frentes, 0))}
                      </Renglon>
                      <Renglon nombre="Volumen">
                        {formatM3(terminaciones.banquinas.reduce((t, b) => t + b.volumen, 0))}
                      </Renglon>
                    </Grupo>
                  )}

                  {terminaciones && terminaciones.cielorrasos.length > 0 && (
                    <Grupo titulo="Cielorrasos">
                      <FilasDeCapas filas={terminaciones.cielorrasos} nombres={nombreDeCapa} />
                      {terminaciones.sinCielorraso > 0.005 && (
                        <Renglon nombre="Ambientes sin cielorraso">
                          {formatM2(terminaciones.sinCielorraso)}
                        </Renglon>
                      )}
                    </Grupo>
                  )}

                  {medidas.aberturas.length > 0 && (
                    <Grupo titulo="Aberturas" total={`${medidas.cantidadDeAberturas} u`}>
                      {medidas.aberturas.map((g) => (
                        <div
                          key={`${g.tipo}|${g.nombre}|${g.ancho}|${g.alto}|${g.mano}|${g.antepecho}|${g.apertura}|${g.hojas}`}
                        >
                          <Renglon
                            nombre={`${g.nombre || NOMBRE_TIPO[g.tipo]}${g.mano ? ` ${MANO_CORTA[g.mano]}` : ""} · ${formatMedida(g.ancho)} × ${formatMedida(g.alto)} · ${g.cantidad} u`}
                          >
                            {formatM2(g.superficie)}
                          </Renglon>
                          {/* En su propia línea: sumado al renglón de arriba lo
                              alargaba hasta cortarle la cantidad. */}
                          {g.tipo === "ventana" && (
                            <p style={detalleRenglon}>
                              {detalleDeVentana(g)}
                            </p>
                          )}
                        </div>
                      ))}
                      <Renglon nombre={`Total · ${medidas.cantidadDeAberturas} u`} fuerte>
                        {formatM2(medidas.vanos)}
                      </Renglon>
                    </Grupo>
                  )}

                  {/* En el modo de estructura el detalle está arriba, pieza por
                      pieza. */}
                  {modo === "arquitectura" && hormigon && hayEstructura && (
                    <Grupo titulo="Hormigón" total={formatM3(hormigon.total)}>
                      {columnasDeHormigon.length > 0 && (
                        <Renglon nombre={`Columnas · ${columnasDeHormigon.length} u`}>
                          {formatM3(hormigon.totalColumnas)}
                        </Renglon>
                      )}
                      {vigasDeHormigon.length > 0 && (
                        <Renglon nombre={`Vigas · ${vigasDeHormigon.length} u`}>
                          {formatM3(hormigon.totalVigas)}
                        </Renglon>
                      )}
                      {hormigon.losas.length > 0 && (
                        <Renglon nombre={`Losas · ${hormigon.losas.length} u`}>
                          {formatM3(hormigon.totalLosas)}
                        </Renglon>
                      )}
                      <Renglon nombre="Total" fuerte>
                        {formatM3(hormigon.total)}
                      </Renglon>
                      {columnasMetalicas.length > 0 && (
                        <Renglon nombre={`Columnas metálicas · ${columnasMetalicas.length} u`}>
                          {formatMetros(columnasMetalicas.reduce((t, c) => t + c.alto, 0))}
                        </Renglon>
                      )}
                      {vigasMetalicas.length > 0 && (
                        <Renglon nombre={`Vigas metálicas · ${vigasMetalicas.length} u`}>
                          {formatMetros(vigasMetalicas.reduce((t, v) => t + v.largo, 0))}
                        </Renglon>
                      )}
                    </Grupo>
                  )}

                  {pisos > 1 && (
                    <Grupo titulo={`En los ${pisos} pisos`}>
                      <Renglon nombre="Muros">{formatMetros(medidas.largoDeMuros * pisos)}</Renglon>
                      <Renglon nombre={medidas.vanos > 0 ? "Pared sin vanos" : "Pared, una cara"}>
                        {formatM2(medidas.paredSinVanos * pisos)}
                      </Renglon>
                      <Renglon nombre="Ambientes">
                        {formatM2(medidas.areaDeAmbientes * pisos)}
                      </Renglon>
                      {medidas.cantidadDeAberturas > 0 && (
                        <Renglon nombre="Aberturas">{medidas.cantidadDeAberturas * pisos} u</Renglon>
                      )}
                      {hormigon && hayEstructura && (
                        <Renglon nombre="Hormigón">{formatM3(hormigon.total * pisos)}</Renglon>
                      )}
                      {terminaciones?.muros.map((fila) => (
                        <Renglon
                          key={fila.capa}
                          nombre={tipoPorId.get(fila.capa)?.nombre ?? "Tarea eliminada"}
                        >
                          {cantidadDeMuro(
                            {
                              superficie: fila.superficie * pisos,
                              volumen: fila.volumen * pisos,
                            },
                            tipoPorId.get(fila.capa)?.unidad
                          )}
                        </Renglon>
                      ))}
                      {/* Pared, piso y cielorraso juntos: en el edificio entero lo
                          que importa es cuánto hay de cada tarea. */}
                      {terminaciones &&
                        porTarea([
                          ...terminaciones.porCapa,
                          ...terminaciones.pisos,
                          ...terminaciones.cielorrasos,
                        ]).map(({ capa, superficie, volumen }) => (
                          <Renglon key={capa} nombre={nombreDeCapa.get(capa) ?? "Tarea eliminada"}>
                            {formatM2(superficie * pisos)}
                            {volumen > 0 && ` · ${formatM3(volumen * pisos)}`}
                          </Renglon>
                        ))}
                    </Grupo>
                  )}
                </>
              )}
            </section>
          </div>

          <div style={solapa === "planta" ? contenidoDeSolapa : oculto}>
            <section style={bloque}>
              <label style={campo}>
                <span style={rotulo}>Nombre</span>
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => {
                    setNombre(e.target.value);
                    setSucio(true);
                  }}
                  style={ui.input}
                />
              </label>

              <div style={dosCampos}>
                <label style={campo} title="Del piso terminado al fondo de la losa de arriba">
                  <span style={rotulo}>Altura libre (m)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={altura}
                    onChange={(e) => {
                      setAltura(e.target.value);
                      setSucio(true);
                    }}
                    style={ui.input}
                  />
                </label>
                <label style={campo}>
                  <span style={rotulo}>Pisos iguales</span>
                  {/* Con pisos asignados no se escribe: son los que hay. */}
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={pisosDeLaPlanta.length > 0 ? pisosDeLaPlanta.length : repeticiones}
                    disabled={pisosDeLaPlanta.length > 0}
                    onChange={(e) => {
                      setRepeticiones(e.target.value);
                      setSucio(true);
                    }}
                    style={pisosDeLaPlanta.length > 0 ? campoQuieto : ui.input}
                  />
                </label>
              </div>
            </section>

            {/* Un PDF puede venir en otra orientación: se gira acá, con lo
                que ya esté dibujado encima, en cualquier planta, sin perder
                la alineación con las demás. */}
            <section style={bloque}>
              <h3 style={tituloBloque}>Orientación del plano</h3>
              {controlesDeGiro("planta")}
            </section>

            <section style={bloque}>
              <h3 style={tituloBloque}>Pisos</h3>
              {pisosDeLaPlanta.length === 0 ? (
                <p style={nota}>
                  Esta planta todavía no es de ningún piso de la obra: falta decir a qué nivel
                  está.
                </p>
              ) : (
                <>
                  {/* De arriba hacia abajo, como en la definición. */}
                  {[...pisosDeLaPlanta].reverse().map((p) => (
                    <Renglon key={p.numero} nombre={nombreDePiso(p)}>
                      {formatNivel(p.cota)}
                    </Renglon>
                  ))}
                  {/* La altura de un piso es de piso terminado a piso
                      terminado; la de la planta, de piso a techo. Lo que hay
                      entre las dos es donde entran la losa y el piso de
                      arriba, y si no alcanza, una de las dos está mal. */}
                  <Renglon nombre="De NPT a NPT">{rangoDeMetros(alturasDePiso)}</Renglon>
                  <Renglon nombre="Altura libre">{formatMetros(alturaDePlanta)}</Renglon>
                  <Renglon nombre="Queda para losa y piso" fuerte>
                    {rangoDeMetros(alturasDePiso.map((h) => h - alturaDePlanta))}
                  </Renglon>
                  {alturasDePiso.some((h) => h - alturaDePlanta <= 0) && (
                    <p style={alerta}>
                      La altura libre no entra entre un piso terminado y el de arriba:
                      revisá la altura de la planta o la del piso.
                    </p>
                  )}
                </>
              )}
              <button type="button" onClick={() => setDefiniendoPisos(true)} style={botonChico}>
                Definir pisos
              </button>
            </section>

            {modo === "estructura" && cuantasSinTarea > 0 && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Tareas del cómputo</h3>
                <button type="button" onClick={ponerTareasSugeridas} style={botonChico}>
                  Ponerles su tarea a {cuantasSinTarea === 1 ? "la pieza" : `las ${cuantasSinTarea} piezas`} sin tarea
                </button>
              </section>
            )}

            {modo === "estructura" && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Niveles de la estructura</h3>
                {/* La estructura no está al nivel del piso terminado: la losa
                    que sostiene el piso de arriba termina unos centímetros
                    antes. Eso es lo que se carga acá, y de ahí sale todo. */}
                <label style={campo}>
                  <span style={rotulo}>Nivel de la losa, desde el NPT que sostiene (m)</span>
                  <CampoBajoNpt
                    valor={estructura.bajoNpt}
                    vacio={
                      nivelesDeLaLosa.bajoNpt !== null
                        ? `${formatNivel(-nivelesDeLaLosa.bajoNpt)} — lo que deja la altura`
                        : "sin definir"
                    }
                    alCambiar={(bajoNpt) => agregarAEstructura({ bajoNpt })}
                  />
                  <span style={nota}>
                    La cara de arriba de la losa: −0,05 es cinco centímetros bajo el piso terminado.
                  </span>
                </label>
                {pisoAPiso === null ? (
                  <p style={nota}>
                    Esta planta todavía no es de ningún piso de la obra, así que no se sabe a qué
                    nivel está el piso que sostiene: la losa va con su fondo a la altura de piso a
                    techo.
                  </p>
                ) : (
                  <Renglon nombre="NPT que sostiene">{formatNivel(pisoAPiso)}</Renglon>
                )}
                <Renglon nombre="Cara de arriba de la losa">
                  {formatNivel(nivelesDeLaLosa.arriba)}
                </Renglon>
                <Renglon nombre="Fondo de losa">{formatNivel(nivelesDeLaLosa.fondo)}</Renglon>
                <Renglon nombre="Arranque de columnas">
                  {formatNivel(estructura.bajoNpt !== null ? -estructura.bajoNpt : 0)}
                </Renglon>
                <p style={nota}>
                  Medidos desde el piso terminado de esta planta (±0,00), para una losa de{" "}
                  {formatEspesor(espesorDeReferencia)}. Es la estructura de arriba: sostiene el
                  piso siguiente.
                </p>
                {/* El fondo de losa es el techo de la planta: si no coinciden,
                    las paredes se están midiendo hasta otra altura. */}
                {Math.abs(nivelesDeLaLosa.fondo - alturaDePlanta) > 0.005 && (
                  <p style={alerta}>
                    El fondo de losa queda en {formatNivel(nivelesDeLaLosa.fondo)} y la planta
                    tiene {formatMedida(alturaDePlanta)} de altura libre: revisá cuál de los dos
                    es.
                  </p>
                )}
                {alturasDePiso.some((h) => Math.abs(h - alturasDePiso[0]) > 0.0005) && (
                  <p style={nota}>
                    Los pisos de esta planta no miden lo mismo de NPT a NPT: la estructura se
                    calcula con el de más abajo.
                  </p>
                )}
              </section>
            )}

            {modo === "estructura" && hayEstructura && (
              <section style={bloque}>
                <h3 style={tituloBloque}>Encofrado</h3>
                {/* Una tarea para todo el encofrado común de la planta y otra
                    para el fenólico de las caras vistas, en m². */}
                {(
                  [
                    ["encofrado", "Común", encofrado?.comun ?? 0],
                    ["encofradoVisto", "Visto (fenólico)", encofrado?.visto ?? 0],
                  ] as const
                ).map(([clave, nombre, m2]) => (
                  <label key={clave} style={campo}>
                    <span style={rotulo}>
                      {nombre} · {formatM2(m2)}
                    </span>
                    <SelectorDeTipoDeMuro
                      valor={estructura[clave]}
                      tipos={tiposDeMuro.filter((t) => esM2(t.unidad))}
                      alCambiar={(tarea) => agregarAEstructura({ [clave]: tarea })}
                      primero={["Estructuras"]}
                      vacio="Sin tarea: no se pasa"
                    />
                  </label>
                ))}
                <p style={nota}>
                  Las caras de hormigón contra el molde: los costados, y el fondo de losas y vigas,
                  sin lo que toca otra pieza. Las vistas se marcan en cada pieza.
                </p>
                {/* Lo medido sin tarea no llega al cómputo: que se vea por qué. */}
                {((estructura.encofrado === null && (encofrado?.comun ?? 0) > 0.005) ||
                  (estructura.encofradoVisto === null && (encofrado?.visto ?? 0) > 0.005)) && (
                  <p style={alerta}>
                    Sin tarea elegida, ese encofrado no pasa al cómputo. Si no está en la lista,
                    creala en el catálogo de tareas, en m² —Encofrado común, Encofrado fenólico (H°
                    visto)— y elegila acá.
                  </p>
                )}
              </section>
            )}

            <form action={eliminar} style={{ marginTop: "auto" }}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="planta_id" value={planta.id} />
              <BotonConfirmar
                mensaje={`¿Eliminar la planta "${planta.nombre}" con su plano y todo lo dibujado? No se puede deshacer.`}
                style={botonEliminar}
              >
                Eliminar planta
              </BotonConfirmar>
            </form>
          </div>
        </aside>
      </div>

      {/* La barra de estado: la herramienta elegida y qué hace, siempre en el
          mismo lugar, sin tapar el plano. */}
      <div style={mesa.barraDeEstado}>
        <span style={herramientaEnEstado}>
          <IconoHerramienta nombre={herramienta} size={13} />
          {HERRAMIENTAS[modo].find((h) => h.valor === herramienta)?.nombre ?? NOMBRE_SUELTO[herramienta] ?? ""}
        </span>
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
          {pistaDe(
            herramienta,
            modo,
            herramienta === "capa"
              ? puntosDeCapa.length
              : herramienta === "espejo"
                ? Number(!!varios?.eje?.a) + (varios?.eje?.medio ? 2 : 0)
                : enCurso.length,
            reglaMarcada !== null,
            herramienta === "repetir" ? !!moldeDeSuperficie.copia : copiado !== null,
            capaAMano
          )}
        </span>
      </div>

      {definiendoPisos && (
        <DefinicionDePisos
          pisos={pisosDeObra}
          plantas={plantasDeObra}
          guardar={async (nuevos) => {
            const resultado = await guardarPisos(nuevos);
            // Los pisos vienen del servidor: se vuelven a pedir. El dibujo
            // que se está editando no se toca, sigue en esta pantalla.
            if (!resultado.error) router.refresh();
            return resultado;
          }}
          alCerrar={() => setDefiniendoPisos(false)}
        />
      )}
    </div>
  );
}

// ---- Piezas -----------------------------------------------------------------

/** Un texto apoyado al costado de un tramo, a mitad de camino. */
function Cota({
  a,
  b,
  u,
  separacion,
  color = "#111111",
  lado = 1,
  children,
}: {
  a: Punto;
  b: Punto;
  u: number;
  separacion: number;
  color?: string;
  /** 1: arriba o a la izquierda del tramo. -1: del otro lado. */
  lado?: 1 | -1;
  children: React.ReactNode;
}) {
  const largo = distancia(a, b) || 1;
  // La normal que apunta hacia arriba o hacia la izquierda, así el texto no
  // salta de lado según en qué sentido se dibujó el tramo.
  let nx = (b.y - a.y) / largo;
  let ny = -(b.x - a.x) / largo;
  if (ny > 0 || (ny === 0 && nx > 0)) {
    nx = -nx;
    ny = -ny;
  }
  nx *= lado;
  ny *= lado;

  const vertical = Math.abs(nx) > Math.abs(ny);
  // Debajo de un tramo horizontal el texto cuelga de su renglón: hay que
  // bajarlo su propia altura para que quede a la misma distancia que arriba.
  const caida = vertical ? 4 * u : lado === -1 ? 8 * u : 0;

  return (
    <text
      x={(a.x + b.x) / 2 + nx * separacion}
      y={(a.y + b.y) / 2 + ny * separacion + caida}
      textAnchor={vertical ? (lado === 1 ? "end" : "start") : "middle"}
      fontSize={11 * u}
      fill={color}
      stroke="#ffffff"
      strokeWidth={3 * u}
      paintOrder="stroke"
      style={{ pointerEvents: "none" }}
    >
      {children}
    </text>
  );
}

/**
 * Las cotas de una abertura sobre su muro: de la cara del muro que corta el
 * tramo a cada jamba, del lado hacia el que abre. Con `alCambiar`, tocando un
 * número se lo escribe —con coma o con punto— y la abertura se corre para
 * quedar a esa distancia.
 */
function CotasDeAbertura({
  cotas,
  u,
  alCambiar,
  fantasma = false,
}: {
  cotas: {
    desde: Punto;
    hasta: Punto;
    jambaA: Punto;
    jambaB: Punto;
    normal: Punto;
    metrosA: number;
    metrosB: number;
  };
  u: number;
  alCambiar?: (borde: "a" | "b", metros: number) => void;
  fantasma?: boolean;
}) {
  const [editando, setEditando] = useState<"a" | "b" | null>(null);
  const [texto, setTexto] = useState("");
  const { desde, hasta, jambaA, jambaB, normal } = cotas;
  const afuera = 16 * u;
  const p = (q: Punto, k = afuera) => ({ x: q.x + normal.x * k, y: q.y + normal.y * k });
  const largo = distancia(desde, hasta) || 1;
  const d = { x: (hasta.x - desde.x) / largo, y: (hasta.y - desde.y) / largo };
  const marca = (q: Punto) => {
    const t = 4 * u;
    const m = { x: (d.x + normal.x) * t, y: (d.y + normal.y) * t };
    return `M${q.x - m.x} ${q.y - m.y}L${q.x + m.x} ${q.y + m.y}`;
  };
  const tramos = [
    { borde: "a" as const, de: desde, a: jambaA, metros: cotas.metrosA },
    { borde: "b" as const, de: jambaB, a: hasta, metros: cotas.metrosB },
  ].filter((tr) => tr.metros >= 0.005);
  const aplicar = (borde: "a" | "b") => {
    const metros = Number(texto.trim().replace(",", "."));
    setEditando(null);
    if (texto.trim() !== "" && Number.isFinite(metros) && metros >= 0) alCambiar?.(borde, metros);
  };
  const campo = { ancho: 64, alto: 22 };
  return (
    <g opacity={fantasma ? 0.6 : 1}>
      <g style={{ pointerEvents: "none" }}>
        <path
          d={[desde, jambaA, jambaB, hasta]
            .map((q) => `M${p(q, 2 * u).x} ${p(q, 2 * u).y}L${p(q, afuera + 4 * u).x} ${p(q, afuera + 4 * u).y}`)
            .join("")}
          stroke={ACENTO}
          strokeWidth={0.7 * u}
          fill="none"
        />
        {tramos.map((tr) => (
          <path
            key={tr.borde}
            d={`M${p(tr.de).x} ${p(tr.de).y}L${p(tr.a).x} ${p(tr.a).y}${marca(p(tr.de))}${marca(p(tr.a))}`}
            stroke={ACENTO}
            strokeWidth={0.9 * u}
            fill="none"
          />
        ))}
      </g>
      {tramos.map((tr) => {
        const medio = p({ x: (tr.de.x + tr.a.x) / 2, y: (tr.de.y + tr.a.y) / 2 }, afuera + 9 * u);
        if (editando === tr.borde) {
          return (
            <foreignObject
              key={tr.borde}
              x={medio.x - (campo.ancho / 2) * u}
              y={medio.y - (campo.alto / 2) * u}
              width={campo.ancho * u}
              height={campo.alto * u}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div style={{ width: campo.ancho, height: campo.alto, transform: `scale(${u})`, transformOrigin: "0 0" }}>
                <input
                  autoFocus
                  inputMode="decimal"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => aplicar(tr.borde)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") aplicar(tr.borde);
                    if (e.key === "Escape") setEditando(null);
                  }}
                  aria-label="Distancia a la cara del muro, en metros"
                  style={campoDeCota}
                />
              </div>
            </foreignObject>
          );
        }
        return (
          <text
            key={tr.borde}
            x={medio.x}
            y={medio.y + 4 * u}
            textAnchor="middle"
            fontSize={11 * u}
            fontWeight={700}
            fill={ACENTO}
            stroke="#ffffff"
            strokeWidth={3 * u}
            paintOrder="stroke"
            style={{
              pointerEvents: alCambiar ? "auto" : "none",
              cursor: alCambiar ? "text" : undefined,
            }}
            // Se abre al soltar, como la cota del muro: el foco que el lienzo
            // toma con el clic cerraba el campo en el acto.
            onPointerDown={(e) => {
              if (!alCambiar || e.button !== 0) return;
              e.stopPropagation();
              e.preventDefault();
            }}
            onClick={(e) => {
              if (!alCambiar) return;
              e.stopPropagation();
              setTexto(String(Math.round(tr.metros * 1000) / 1000).replace(".", ","));
              setEditando(tr.borde);
            }}
          >
            {formatMetros(tr.metros)}
          </text>
        );
      })}
    </g>
  );
}

/**
 * La cota del muro elegido, como en un plano: una línea de cota afuera del
 * muro —pasando sus capas—, con sus líneas de referencia y sus marcas en las
 * puntas, y el largo bien grande en el medio. Mide la línea marcada, que es la
 * que tiene los puntos para estirar: lo que se le da de largo al muro.
 *
 * Tocando el número se lo escribe, como el Largo del panel: la punta fija
 * queda y la otra va por la línea del muro. Pedido del usuario (13/12/2026):
 * ir al panel para cada cota era lento.
 */
/**
 * La cota de lo elegido a lo de al lado: tocándola se escribe la medida, y lo
 * elegido se corre hasta que la cota mida eso.
 */
function CotaAlLadoEditable({
  cota,
  mpp,
  u,
  alCambiar,
}: {
  cota: CotaAlLado;
  mpp: number;
  u: number;
  /** La distancia que se escribió, en metros. */
  alCambiar: (metros: number) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const { desde, hasta, normal } = cota;
  const medio = { x: (desde.x + hasta.x) / 2, y: (desde.y + hasta.y) / 2 };
  const marca = (q: Punto) => {
    // La marca de arquitecto: un trazo a 45° sobre cada punta.
    const t = 4 * u;
    const m = { x: (normal.x - normal.y) * t, y: (normal.y + normal.x) * t };
    return `M${q.x - m.x} ${q.y - m.y}L${q.x + m.x} ${q.y + m.y}`;
  };
  const leido = formatMetros(cota.largo * mpp);
  const ancho = (leido.length * 6.5 + 12) * u;
  const alto = 16 * u;
  const aplicar = () => {
    if (texto === null) return;
    const metros = Number(texto.trim().replace(",", "."));
    setTexto(null);
    if (texto.trim() !== "" && Number.isFinite(metros) && metros >= 0) alCambiar(metros);
  };
  const campo = { ancho: 76, alto: 24 };
  return (
    <g>
      <g style={{ pointerEvents: "none" }}>
        <line x1={desde.x} y1={desde.y} x2={hasta.x} y2={hasta.y} stroke={ACENTO} strokeWidth={0.8 * u} />
        <path d={`${marca(desde)}${marca(hasta)}`} stroke={ACENTO} strokeWidth={1.4 * u} fill="none" />
      </g>
      {texto !== null ? (
        <foreignObject
          x={medio.x - (campo.ancho / 2) * u}
          y={medio.y - (campo.alto / 2) * u}
          width={campo.ancho * u}
          height={campo.alto * u}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div style={{ width: campo.ancho, height: campo.alto, transform: `scale(${u})`, transformOrigin: "0 0" }}>
            <input
              autoFocus
              inputMode="decimal"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={aplicar}
              onKeyDown={(e) => {
                if (e.key === "Enter") aplicar();
                if (e.key === "Escape") setTexto(null);
              }}
              aria-label="Distancia, en metros"
              style={campoDeCota}
            />
          </div>
        </foreignObject>
      ) : (
        <g
          style={{ cursor: "text" }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={(e) => {
            e.stopPropagation();
            setTexto(String(Math.round(cota.largo * mpp * 1000) / 1000).replace(".", ","));
          }}
        >
          <rect
            x={medio.x - ancho / 2}
            y={medio.y - alto / 2}
            width={ancho}
            height={alto}
            rx={alto / 2}
            fill="#ffffff"
            stroke={ACENTO}
            strokeWidth={0.8 * u}
          />
          <text x={medio.x} y={medio.y + 4 * u} textAnchor="middle" fontSize={11 * u} fontWeight={600} fill={ACENTO}>
            {leido}
          </text>
        </g>
      )}
    </g>
  );
}

function CotaDeMuro({
  muro,
  cuerpo,
  mpp,
  u,
  cantos,
  alCambiar,
}: {
  muro: Muro;
  cuerpo: { ejeA: Punto; grosor: number };
  mpp: number;
  u: number;
  /** El revoque de cada punta, en metros: la cota mide el muro terminado. */
  cantos: { a: number; b: number };
  /** El largo terminado que se escribió, en metros. */
  alCambiar: (metros: number) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const largoMarcado = distancia(muro.a, muro.b);
  if (!(largoMarcado > 0)) return null;
  const d = { x: (muro.b.x - muro.a.x) / largoMarcado, y: (muro.b.y - muro.a.y) / largoMarcado };
  const a = { x: muro.a.x - (d.x * cantos.a) / mpp, y: muro.a.y - (d.y * cantos.a) / mpp };
  const b = { x: muro.b.x + (d.x * cantos.b) / mpp, y: muro.b.y + (d.y * cantos.b) / mpp };
  const largo = distancia(a, b);
  const n = { x: -d.y, y: d.x };
  // Dónde está el muro terminado sobre la normal, desde la línea marcada.
  const centro = (cuerpo.ejeA.x - a.x) * n.x + (cuerpo.ejeA.y - a.y) * n.y;
  const bajo = centro - cuerpo.grosor / 2 - (muro.acabado?.exterior ?? 0) / mpp;
  const alto = centro + cuerpo.grosor / 2 + (muro.acabado?.interior ?? 0) / mpp;
  // Del lado de la línea marcada, o, si va por el eje, arriba o a la izquierda.
  let lado: 1 | -1;
  if (Math.abs(centro) > 1e-6) lado = centro > 0 ? -1 : 1;
  else lado = n.y < 0 || (n.y === 0 && n.x < 0) ? 1 : -1;
  const borde = lado === 1 ? Math.max(0, alto) : Math.max(0, -bajo);
  const o = { x: n.x * lado, y: n.y * lado };
  const enLinea = borde + 22 * u;
  const p = (q: Punto, k: number) => ({ x: q.x + o.x * k, y: q.y + o.y * k });
  const a1 = p(a, enLinea);
  const b1 = p(b, enLinea);
  const marca = (q: Punto) => {
    // La marca de arquitecto: un trazo a 45° sobre cada punta.
    const t = 5 * u;
    const m = { x: (d.x + o.x) * t, y: (d.y + o.y) * t };
    return `M${q.x - m.x} ${q.y - m.y}L${q.x + m.x} ${q.y + m.y}`;
  };
  const medio = p({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, enLinea);
  const leido = formatMetros(largo * mpp);
  const ancho = (leido.length * 7.5 + 14) * u;
  const alto_ = 19 * u;
  const aplicar = () => {
    if (texto === null) return;
    // Con coma o con punto: el del teclado numérico es punto.
    const metros = Number(texto.trim().replace(",", "."));
    setTexto(null);
    if (texto.trim() !== "" && Number.isFinite(metros) && metros > 0) alCambiar(metros);
  };
  const campo = { ancho: 76, alto: 24 };
  return (
    <g>
      <g style={{ pointerEvents: "none" }}>
      <path
        d={`M${p(a, borde + 4 * u).x} ${p(a, borde + 4 * u).y}L${p(a, enLinea + 5 * u).x} ${p(a, enLinea + 5 * u).y}M${p(b, borde + 4 * u).x} ${p(b, borde + 4 * u).y}L${p(b, enLinea + 5 * u).x} ${p(b, enLinea + 5 * u).y}`}
        stroke={ACENTO}
        strokeWidth={0.8 * u}
        fill="none"
      />
      <line x1={a1.x} y1={a1.y} x2={b1.x} y2={b1.y} stroke={ACENTO} strokeWidth={u} />
      <path d={`${marca(a1)}${marca(b1)}`} stroke={ACENTO} strokeWidth={1.6 * u} fill="none" />
      </g>
      {texto !== null ? (
        <foreignObject
          x={medio.x - (campo.ancho / 2) * u}
          y={medio.y - (campo.alto / 2) * u}
          width={campo.ancho * u}
          height={campo.alto * u}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* El campo, de tamaño de pantalla gire el zoom como gire. */}
          <div style={{ width: campo.ancho, height: campo.alto, transform: `scale(${u})`, transformOrigin: "0 0" }}>
            <input
              autoFocus
              inputMode="decimal"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={aplicar}
              onKeyDown={(e) => {
                if (e.key === "Enter") aplicar();
                if (e.key === "Escape") setTexto(null);
              }}
              aria-label="Largo del muro, en metros"
              style={campoDeCota}
            />
          </div>
        </foreignObject>
      ) : (
        <g
          style={{ cursor: "text" }}
          // No llega al lienzo —no es empezar a arrastrar ni elegir otra
          // cosa— y se abre al soltar: si se abriera al apretar, el foco que
          // el lienzo toma con el clic cerraba el campo en el acto.
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={(e) => {
            e.stopPropagation();
            setTexto(String(Math.round(largo * mpp * 1000) / 1000).replace(".", ","));
          }}
        >
          <rect
            x={medio.x - ancho / 2}
            y={medio.y - alto_ / 2}
            width={ancho}
            height={alto_}
            rx={alto_ / 2}
            fill="#ffffff"
            stroke={ACENTO}
            strokeWidth={u}
          />
          <text
            x={medio.x}
            y={medio.y + 4.5 * u}
            textAnchor="middle"
            fontSize={13 * u}
            fontWeight={700}
            fill={ACENTO}
          >
            {leido}
          </text>
        </g>
      )}
    </g>
  );
}

/**
 * Las capas de una terminación, en orden, y el desplegable para sumar otra.
 *
 * Una capa es una tarea del cómputo —azotado, revoque grueso, porcelanato—, y
 * por eso el desplegable es el catálogo de tareas: lo que se elige acá es lo
 * que después se cotiza. Primero van los rubros que tocan —los de pared para
 * una pared, los de piso para un piso— y después el resto.
 *
 * En una pared cada capa dice además hasta dónde sube (`conAltura`): no todas
 * llegan al techo. En un piso o un cielorraso no hay altura que decir.
 */
function EditorDeCapas({
  capas,
  disponibles,
  alCambiar,
  primero,
  conAltura = false,
  conTotal = false,
  alturaCielorraso = null,
}: {
  capas: Capa[];
  disponibles: CapaDisponible[];
  alCambiar: (nuevas: Capa[]) => void;
  /** Los rubros que van arriba en el desplegable. */
  primero: string[];
  conAltura?: boolean;
  /** Si al pie va cuánto suman los espesores: el paquete de un piso. */
  conTotal?: boolean;
  /** La del cielorraso del ambiente, para decirla en la opción. */
  alturaCielorraso?: number | null;
}) {
  const nombres = new Map(disponibles.map((c) => [c.id, c.nombre]));
  const orden = (rubro: string) => {
    const i = primero.findIndex((r) => r.toLowerCase() === rubro.toLowerCase());
    return i === -1 ? primero.length : i;
  };
  const rubros = Array.from(new Set(disponibles.map((c) => c.rubro))).sort(
    (a, b) => orden(a) - orden(b) || a.localeCompare(b, "es")
  );
  const cambiarCapa = (cual: number, hasta: Capa["hasta"]) =>
    alCambiar(capas.map((capa, k) => (k === cual ? { ...capa, hasta } : capa)));
  const ponerEspesor = (cual: number, espesor: number | null) =>
    alCambiar(capas.map((capa, k) => (k === cual ? { ...capa, espesor } : capa)));
  /** Sube una capa un lugar: el orden es parte de lo que se carga. */
  const subir = (cual: number) =>
    alCambiar(
      capas.map((capa, k) =>
        k === cual - 1 ? capas[cual] : k === cual ? capas[cual - 1] : capa
      )
    );
  const total = capas.reduce((t, capa) => t + (capa.espesor ?? 0), 0);
  const sinEspesor = capas.filter((capa) => capa.espesor === null).length;

  return (
    <div style={campo}>
      {capas.map((capa, i) => (
        <div key={`${capa.tarea}-${i}`} style={campo}>
          <div style={renglon}>
            <span style={nombreConMuestra}>
              <span style={{ ...muestra, background: colorDeCapa(capa.tarea) }} />
              <span style={nombreRenglon}>
                {i + 1}. {nombres.get(capa.tarea) ?? "Tarea que ya no está en el catálogo"}
              </span>
            </span>
            <span style={accionesDeCapa}>
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => subir(i)}
                  title="Pasarla antes que la de arriba"
                  aria-label="Subir esta capa"
                  style={botonQuitar}
                >
                  ↑
                </button>
              )}
              <button
                type="button"
                onClick={() => alCambiar(capas.filter((_, k) => k !== i))}
                title="Sacar esta capa"
                aria-label="Sacar esta capa"
                style={botonQuitar}
              >
                ×
              </button>
            </span>
          </div>
          {conAltura && (
            <div style={alturaDeCapa}>
              <span style={rotulo}>hasta</span>
              <select
                value={typeof capa.hasta === "number" ? "otra" : capa.hasta}
                onChange={(e) =>
                  cambiarCapa(
                    i,
                    e.target.value === "otra"
                      ? // Arranca en el cielorraso si hay, que es contra lo que
                        // se suele medir "un poco más" o "un poco menos".
                        alturaCielorraso ?? 2
                      : (e.target.value as "techo" | "cielorraso")
                  )
                }
                style={selectChico}
              >
                {/* "Losa" y no "techo": en un ambiente con cielorraso el techo
                    que se ve es el cielorraso, y la palabra decía lo contrario
                    de lo que hacía. */}
                <option value="techo">Losa</option>
                <option value="cielorraso">
                  Cielorraso{alturaCielorraso ? ` (${formatMedida(alturaCielorraso)})` : ""}
                </option>
                <option value="otra">Altura personalizada</option>
              </select>
              {typeof capa.hasta === "number" && (
                <CampoMetros
                  key={i}
                  valor={capa.hasta}
                  alCambiar={(altura) => cambiarCapa(i, altura)}
                />
              )}
            </div>
          )}
          {/* El espesor, en centímetros, que es como se dice el de un
              revoque o el de una carpeta. De él sale el volumen de material. */}
          <label style={espesorDeCapa}>
            <span style={rotulo}>espesor</span>
            <CampoCm
              key={`${capa.tarea}-${i}`}
              valor={capa.espesor}
              alCambiar={(espesor) => ponerEspesor(i, espesor)}
            />
            <span style={rotulo}>cm</span>
          </label>
        </div>
      ))}
      <select
        value=""
        onChange={(e) => {
          if (e.target.value) alCambiar([...capas, { tarea: e.target.value, hasta: "techo", espesor: null }]);
        }}
        style={ui.input}
      >
        <option value="">
          {capas.length === 0 ? "Agregar la primera capa…" : "Agregar la capa que sigue…"}
        </option>
        {rubros.map((rubro) => (
          <optgroup key={rubro} label={rubro}>
            {disponibles
              .filter((c) => c.rubro === rubro && !capas.some((capa) => capa.tarea === c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      {conTotal && total > 0 && (
        <div style={renglonFuerte}>
          <span style={nombreRenglon}>
            Suman
            {sinEspesor > 0 &&
              ` (sin ${sinEspesor === 1 ? "la que no tiene" : `las ${sinEspesor} que no tienen`} espesor)`}
          </span>
          <span style={valorRenglon}>{formatCm(total)}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Un espesor de capa, escrito en centímetros y guardado en metros.
 *
 * Vacío es "sin cargar", y así se avisa: una capa sin espesor mide sus m²
 * igual. Guarda el texto aparte del número, como `CampoMetros`: mientras se
 * escribe "1," todavía no hay un espesor.
 */
function CampoCm({
  valor,
  alCambiar,
}: {
  /** En metros, o null si no se cargó. */
  valor: number | null;
  alCambiar: (metros: number | null) => void;
}) {
  // Redondeado: 0,015 m por cien da 1,4999999999999998.
  const enCm = (metros: number | null) =>
    metros === null ? "" : String(Math.round(metros * 100000) / 1000);
  const [texto, setTexto] = useState(enCm(valor));
  const [visto, setVisto] = useState(valor);

  if (visto !== valor) {
    setVisto(valor);
    if (valor === null) setTexto("");
    else if (texto === "" || Math.abs(Number(texto) / 100 - valor) > 1e-9) setTexto(enCm(valor));
  }

  return (
    <input
      type="number"
      min="0"
      step="0.5"
      value={texto}
      placeholder="—"
      onChange={(e) => {
        setTexto(e.target.value);
        if (e.target.value === "") {
          alCambiar(null);
          return;
        }
        const cm = Number(e.target.value);
        if (cm > 0) alCambiar(Math.round(cm * 1000) / 100000);
      }}
      style={selectChico}
    />
  );
}

/**
 * Lo que hay de cada capa, con su color: un bloque de las medidas. Los m²
 * siempre; debajo, cuando la capa tiene espesor, los m³ que salen de él —el
 * material—, y si en algún lado le falta, cuánto quedó sin contar.
 */
function FilasDeCapas({
  filas,
  nombres,
}: {
  filas: { capa: string; superficie: number; volumen: number; espesor: number | null }[];
  nombres: Map<string, string>;
}) {
  return (
    <>
      {filas.map(({ capa, superficie, volumen, espesor }) => (
        <div key={capa}>
          <div style={renglon}>
            <span style={nombreConMuestra}>
              <span style={{ ...muestra, background: colorDeCapa(capa) }} />
              <span style={nombreRenglon}>
                {nombres.get(capa) ?? "Tarea que ya no está en el catálogo"}
              </span>
            </span>
            <span style={valorRenglon}>{formatM2(superficie)}</span>
          </div>
          {volumen > 0 && (
            <p style={detalleDeCapa}>
              {espesor !== null ? formatCm(espesor) : "espesores distintos o sin cargar"} ·{" "}
              {formatM3(volumen)}
            </p>
          )}
        </div>
      ))}
    </>
  );
}

/**
 * El tipo de un muro, de los de la obra, con "+ Nuevo" al lado. Borrar un
 * tipo va por el desplegable: "Sin tipo" lo suelta del muro.
 */
/** Una tarea del catálogo del cómputo. */
type TareaDelCatalogo = { id: string; nombre: string; rubro: string; unidad: string };

/**
 * Las tareas de un tipo de abertura: el amure del premarco, la colocación. Se
 * agregan del catálogo, por rubro, y cada una se marca después por separado en
 * el 3D.
 */
function TareasDeAbertura({
  tareas,
  catalogo,
  alCambiar,
}: {
  tareas: string[];
  catalogo: TareaDelCatalogo[];
  alCambiar: (tareas: string[]) => void;
}) {
  const porId = new Map(catalogo.map((c) => [c.id, c] as const));
  const rubros = Array.from(new Set(catalogo.map((c) => c.rubro)));
  return (
    <div style={campo}>
      <span style={rotulo}>Tareas</span>
      {tareas.map((id) => {
        const tarea = porId.get(id);
        return (
          <div key={id} style={renglon}>
            <span style={nombreConMuestra}>
              <span style={{ ...muestra, background: colorDeCapa(id) }} />
              <span style={nombreRenglon}>
                {tarea ? `${tarea.nombre} (${tarea.unidad})` : "Tarea que ya no está en el catálogo"}
              </span>
            </span>
            <button
              type="button"
              onClick={() => alCambiar(tareas.filter((x) => x !== id))}
              title="Sacar esta tarea"
              aria-label="Sacar esta tarea"
              style={botonQuitar}
            >
              ×
            </button>
          </div>
        );
      })}
      <select
        value=""
        onChange={(e) => {
          if (e.target.value) alCambiar([...tareas, e.target.value]);
        }}
        style={ui.input}
        aria-label="Agregar una tarea"
      >
        <option value="">Agregar tarea…</option>
        {rubros.map((rubro) => (
          <optgroup key={rubro} label={rubro}>
            {catalogo
              .filter((c) => c.rubro === rubro && !tareas.includes(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.unidad})
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

function SelectorDeTipo({
  valor,
  tipos,
  alCambiar,
  alCrear,
}: {
  valor: string | null;
  tipos: TipoMuro[];
  alCambiar: (id: string | null) => void;
  alCrear: () => void;
}) {
  return (
    <div style={filaDeTipo}>
      <select
        value={valor ?? ""}
        onChange={(e) => alCambiar(e.target.value || null)}
        style={ui.input}
        aria-label="Tipo de muro"
      >
        <option value="">Sin tipo</option>
        {tipos.map((t) => (
          <option key={t.id} value={t.id}>
            {t.nombre} · {Math.round(espesorTotal(t) * 1000) / 10} cm
          </option>
        ))}
      </select>
      <button type="button" onClick={alCrear} style={botonNuevoTipo} title="Nuevo tipo de muro">
        + Nuevo
      </button>
    </div>
  );
}

const filaDeTipo = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "6px",
};

const botonNuevoTipo = {
  ...ui.secondaryButton,
  padding: "6px 10px",
  fontSize: "12px",
};

const pieDeTipo = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "8px",
};

/**
 * De qué está hecho un muro. Las mamposterías y las estructuras van primero,
 * que es donde está casi todo lo que puede ser un muro; cada opción dice su
 * unidad, porque de ella depende qué se le cuenta.
 */
function SelectorDeTipoDeMuro({
  valor,
  tipos,
  alCambiar,
  primero = RUBROS_DE_MURO,
  vacio = "Sin tipo",
}: {
  valor: string | null;
  tipos: TipoDeMuro[];
  alCambiar: (nuevo: string | null) => void;
  /** Los rubros que van arriba de la lista, en ese orden. */
  primero?: string[];
  /** Cómo se lee la opción de no elegir ninguna. */
  vacio?: string;
}) {
  const orden = (rubro: string) => {
    const i = primero.findIndex((r) => r.toLowerCase() === rubro.toLowerCase());
    return i === -1 ? primero.length : i;
  };
  const rubros = Array.from(new Set(tipos.map((t) => t.rubro))).sort(
    (a, b) => orden(a) - orden(b) || a.localeCompare(b, "es")
  );

  return (
    <select
      value={valor ?? ""}
      onChange={(e) => alCambiar(e.target.value === "" ? null : e.target.value)}
      style={ui.input}
    >
      <option value="">{vacio}</option>
      {/* Un tipo que ya no está en el catálogo igual se muestra: si no, el
          desplegable diría "Sin tipo" con el muro teniendo uno. */}
      {valor !== null && !tipos.some((t) => t.id === valor) && (
        <option value={valor}>Tarea que ya no está en el catálogo</option>
      )}
      {rubros.map((rubro) => (
        <optgroup key={rubro} label={rubro}>
          {tipos
            .filter((t) => t.rubro === rubro)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre} ({t.unidad})
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

function SelectorReferencia<T extends string>({
  valor,
  alCambiar,
  opciones = REFERENCIAS as unknown as readonly { valor: T; nombre: string }[],
}: {
  valor: T;
  alCambiar: (nueva: T) => void;
  /** Las de una viga, por defecto; un muro suma sus caras terminadas. */
  opciones?: readonly { valor: T; nombre: string }[];
}) {
  return (
    <select
      value={valor}
      onChange={(e) => alCambiar(e.target.value as T)}
      style={ui.input}
    >
      {opciones.map((r) => (
        <option key={r.valor} value={r.valor}>
          {r.nombre}
        </option>
      ))}
    </select>
  );
}

function SelectorEspesor({
  valor,
  alCambiar,
}: {
  valor: number;
  alCambiar: (nuevo: number) => void;
}) {
  // Un espesor que no está en la lista (vino de otro lado) igual se muestra.
  const opciones = ESPESORES.includes(valor) ? ESPESORES : [...ESPESORES, valor].sort((a, b) => a - b);

  return (
    <select
      value={valor}
      onChange={(e) => alCambiar(Number(e.target.value))}
      style={ui.input}
    >
      {opciones.map((e) => (
        <option key={e} value={e}>
          {formatEspesor(e)}
        </option>
      ))}
    </select>
  );
}

/**
 * Un campo de metros que se escribe de a poco.
 *
 * Guarda el texto aparte del número: mientras se tipea "0," todavía no hay
 * una medida, y si el campo mostrara el número guardado borraría lo escrito.
 * Avisa sólo cuando lo escrito ya es una medida. Y si el número cambia por
 * afuera —deshacer, o la abertura tomó las medidas de otro tipo— lo sigue.
 */
function CampoMetros({
  valor,
  alCambiar,
  desdeCero = false,
  vacio,
  alVaciar,
}: {
  /** Null: todavía no se cargó, y el campo arranca vacío. */
  valor: number | null;
  alCambiar: (nuevo: number) => void;
  /** Un antepecho puede ser cero; un ancho no. */
  desdeCero?: boolean;
  /** Lo que se lee en el campo cuando no tiene valor. */
  vacio?: string;
  /** Si borrar el campo significa algo: la altura de un muro vuelve a ser la
   *  de la planta. Sin esto, vaciarlo deja el valor que tenía. */
  alVaciar?: () => void;
}) {
  const [texto, setTexto] = useState(valor === null ? "" : String(valor));
  const [visto, setVisto] = useState(valor);

  if (visto !== valor) {
    setVisto(valor);
    if (valor === null) setTexto("");
    else if (texto === "" || Number(texto) !== valor) setTexto(String(valor));
  }

  return (
    <input
      type="number"
      min={desdeCero ? "0" : "0.01"}
      step="0.01"
      value={texto}
      placeholder={vacio}
      onChange={(e) => {
        setTexto(e.target.value);
        // Vacío no es cero: borrar el campo no puede dejar un antepecho en 0.
        if (e.target.value === "") {
          alVaciar?.();
          return;
        }
        const n = Number(e.target.value);
        if (desdeCero ? n >= 0 : n > 0) alCambiar(n);
      }}
      style={ui.input}
    />
  );
}

/**
 * La mano de una puerta, con su regla al lado.
 *
 * La ayuda va siempre: "derecha" sola no dice nada, porque hay dos
 * costumbres para nombrarla —empujando o tirando— y dan lo contrario.
 */
function CampoMano({
  valor,
  alCambiar,
}: {
  valor: Mano;
  alCambiar: (nueva: Mano) => void;
}) {
  return (
    <label style={campo}>
      <span style={rotulo}>Mano</span>
      <select
        value={valor}
        onChange={(e) => alCambiar(e.target.value as Mano)}
        style={ui.input}
      >
        <option value="derecha">Derecha</option>
        <option value="izquierda">Izquierda</option>
      </select>
      <span style={nota}>De frente y empujando: el lado de las bisagras.</span>
    </label>
  );
}

/**
 * Cómo abre una ventana y en cuántas hojas.
 *
 * Las dos pueden venir en null —una ventana guardada antes de que existieran—
 * y entonces el desplegable arranca en "Sin cargar", que no se puede volver a
 * elegir: una vez dicho cómo abre, no hay por qué desdecirlo.
 */
function CamposDeApertura({
  apertura,
  hojas,
  alCambiar,
}: {
  apertura: Apertura | null;
  hojas: number | null;
  alCambiar: (cambios: { apertura: Apertura } | { hojas: number }) => void;
}) {
  return (
    <div style={dosCampos}>
      <label style={campo}>
        <span style={rotulo}>Apertura</span>
        <select
          value={apertura ?? ""}
          onChange={(e) => alCambiar({ apertura: e.target.value as Apertura })}
          style={ui.input}
        >
          {apertura === null && (
            <option value="" disabled>
              Sin cargar
            </option>
          )}
          {APERTURAS.map((a) => (
            <option key={a.valor} value={a.valor}>
              {a.nombre}
            </option>
          ))}
        </select>
      </label>
      <label style={campo}>
        <span style={rotulo}>Hojas</span>
        <select
          value={hojas ?? ""}
          onChange={(e) => alCambiar({ hojas: Number(e.target.value) })}
          style={ui.input}
        >
          {hojas === null && (
            <option value="" disabled>
              Sin cargar
            </option>
          )}
          {Array.from({ length: Math.max(HOJAS_MAXIMO, hojas ?? 0) }, (_, i) => i + 1).map(
            (n) => (
              <option key={n} value={n}>
                {n}
              </option>
            )
          )}
        </select>
      </label>
    </div>
  );
}

/**
 * Un nivel que puede no estar cargado y puede ser negativo: de dónde arranca
 * una columna. Vacío es "lo que le toca", que se lee en el campo.
 *
 * Como `CampoMetros`, guarda el texto aparte del número: mientras se escribe
 * "-" todavía no hay un nivel.
 */
function CampoNivel({
  valor,
  vacio,
  alCambiar,
  etiqueta,
  quieto = false,
}: {
  valor: number | null;
  /** Lo que se lee en el campo cuando no tiene valor. */
  vacio?: string;
  alCambiar: (nuevo: number | null) => void;
  /** Cómo se llama, para quien no ve el dibujo de al lado. */
  etiqueta?: string;
  /** Si no se puede escribir: falta de dónde medirlo. */
  quieto?: boolean;
}) {
  const [texto, setTexto] = useState(valor === null ? "" : String(valor));
  const [visto, setVisto] = useState(valor);

  if (visto !== valor) {
    setVisto(valor);
    if (valor === null) setTexto("");
    else if (texto === "" || Number(texto) !== valor) setTexto(String(valor));
  }

  return (
    <input
      type="number"
      step="0.01"
      aria-label={etiqueta}
      disabled={quieto}
      value={texto}
      placeholder={vacio}
      onChange={(e) => {
        setTexto(e.target.value);
        if (e.target.value === "") {
          alCambiar(null);
          return;
        }
        const n = Number(e.target.value);
        if (Number.isFinite(n)) alCambiar(n);
      }}
      style={quieto ? campoQuieto : ui.input}
    />
  );
}

/**
 * Dónde queda la cara de arriba de una losa respecto del piso terminado que
 * sostiene, **escrito como un nivel**: −0,05.
 *
 * Lo que se guarda es cuánto más abajo queda (`bajoNpt`, en positivo), pero
 * así no lo escribe nadie: un nivel por debajo de otro lleva el signo menos,
 * y el campo que pedía "0,05" rechazaba el "−0,05" sin decir nada. Acá se
 * muestra y se escribe con su signo. Si se lo escribe sin él vale lo mismo:
 * una losa no queda por encima del piso que sostiene.
 */
function CampoBajoNpt({
  valor,
  vacio,
  alCambiar,
}: {
  /** Cuánto más abajo, en metros y en positivo, o null si no se cargó. */
  valor: number | null;
  vacio?: string;
  alCambiar: (bajoNpt: number | null) => void;
}) {
  return (
    <CampoNivel
      // Cero sin signo: "-0" en el campo no dice nada.
      valor={valor === null ? null : valor === 0 ? 0 : -valor}
      vacio={vacio}
      alCambiar={(nivel) => alCambiar(nivel === null ? null : Math.abs(nivel))}
    />
  );
}

/**
 * De dónde a dónde va una columna: de dónde arranca **desde el NPT** de la
 * planta y cuánto sube, como un muro o un tabique. Todo se mide desde el
 * mismo nivel.
 *
 * Vacíos, dicen lo que le toca sola: arranca en la losa de abajo y llega al
 * fondo de la de arriba. Una que se guardó terminando "a tanto del piso de
 * arriba" muestra la altura que eso le da; al escribirle otra, manda la nueva.
 */
function AlturaDeColumna({
  columna,
  medida,
  alCambiar,
}: {
  columna: Columna;
  /** Lo que resulta, en metros sobre el NPT de la planta. */
  medida: { desde: number; hasta: number; alto: number } | null;
  alCambiar: (cambios: { desde?: number | null; altura?: number | null; arriba?: null }) => void;
}) {
  const altura =
    columna.altura ?? (columna.arriba !== null && medida ? Math.round(medida.alto * 1000) / 1000 : null);
  return (
    <div style={dosCampos}>
      <label style={campo}>
        <span style={rotulo}>Desde NPT (m)</span>
        <CampoNivel
          etiqueta="De dónde arranca, desde el NPT"
          valor={columna.desde}
          vacio={medida ? formatNivel(medida.desde) : undefined}
          alCambiar={(desde) => alCambiar({ desde })}
        />
      </label>
      <label style={campo}>
        <span style={rotulo}>Altura (m)</span>
        <CampoMetros
          valor={altura}
          vacio={medida ? formatMedida(medida.alto) : undefined}
          alCambiar={(nueva) => alCambiar({ altura: nueva, arriba: null })}
          alVaciar={() => alCambiar({ altura: null, arriba: null })}
        />
      </label>
    </div>
  );
}

/**
 * De qué es una columna, y si es metálica, qué perfil. El perfil es texto
 * libre: no hay un catálogo de perfiles, y lo que importa es que en Medidas
 * salgan juntas las que son del mismo.
 */
function CamposDeMaterial({
  material,
  perfil,
  alCambiar,
}: {
  material: Material;
  perfil: string;
  alCambiar: (cambios: { material?: Material; perfil?: string }) => void;
}) {
  return (
    <>
      <label style={campo}>
        <span style={rotulo}>Material</span>
        <select
          value={material}
          onChange={(e) => alCambiar({ material: e.target.value as Material })}
          style={ui.input}
        >
          {MATERIALES.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.nombre}
            </option>
          ))}
        </select>
      </label>
      {material === "metalica" && (
        <label style={campo}>
          <span style={rotulo}>Perfil</span>
          <input
            type="text"
            value={perfil}
            placeholder="IPN 200, tubo 100×100×4…"
            onChange={(e) => alCambiar({ perfil: e.target.value })}
            style={ui.input}
          />
        </label>
      )}
    </>
  );
}

/**
 * El giro de una columna, en grados, con el atajo de todos los días: un
 * cuarto de vuelta. Positivo es en el sentido de las agujas del reloj.
 *
 * Como `CampoMetros`, guarda el texto aparte del número: mientras se escribe
 * "-" todavía no hay un ángulo.
 */
function CampoGiro({
  valor,
  alCambiar,
}: {
  valor: number;
  alCambiar: (nuevo: number) => void;
}) {
  const [texto, setTexto] = useState(String(valor));
  const [visto, setVisto] = useState(valor);

  if (visto !== valor) {
    setVisto(valor);
    if (Number(texto) !== valor) setTexto(String(valor));
  }

  return (
    <span style={giroConBoton}>
      <input
        type="number"
        step="1"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n)) alCambiar(normalizarGiro(n));
        }}
        style={ui.input}
      />
      <button
        type="button"
        title="Girar un cuarto de vuelta"
        onClick={() => alCambiar(normalizarGiro(valor + 90))}
        style={botonDeGiro}
      >
        +90°
      </button>
    </span>
  );
}

/**
 * De dónde se agarra una columna: el centro o una de sus cuatro esquinas,
 * elegidos sobre el dibujo de la columna. Es el punto que se marca al ponerla
 * y el que queda quieto si después se le cambia la sección.
 */
function SelectorAncla({
  valor,
  alCambiar,
}: {
  valor: Ancla;
  alCambiar: (nueva: Ancla) => void;
}) {
  return (
    <div style={cajaDeAnclas}>
      {ANCLAS.map((a) => (
        <button
          key={a.valor}
          type="button"
          title={a.nombre}
          aria-label={a.nombre}
          aria-pressed={valor === a.valor}
          onClick={() => alCambiar(a.valor)}
          style={{
            ...puntoDeAnclaje,
            ...LUGAR_DE_ANCLA[a.valor],
            ...(valor === a.valor ? puntoDeAnclajeElegido : null),
          }}
        />
      ))}
    </div>
  );
}

/**
 * Un apartado de Medidas, plegado: su nombre y, si tiene uno que diga algo, su
 * total. Así la solapa entera es una lista corta —muros, ambientes,
 * aberturas, hormigón, cada uno con su número— y el detalle se abre sólo
 * donde hace falta, en vez de una tira que no entra en la ventana.
 */
function Grupo({
  titulo,
  total,
  children,
}: {
  titulo: string;
  total?: string;
  children: React.ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div style={grupo}>
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto(!abierto)}
        style={cabezaDeGrupo}
      >
        <span style={tituloDeGrupo}>
          <span aria-hidden="true" style={flechaDeGrupo}>
            {abierto ? "▾" : "▸"}
          </span>
          {titulo}
        </span>
        {total && <span style={valorRenglon}>{total}</span>}
      </button>
      {abierto && <div style={cuerpoDeGrupo}>{children}</div>}
    </div>
  );
}

function Renglon({
  nombre,
  fuerte = false,
  children,
}: {
  nombre: string;
  fuerte?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={fuerte ? renglonFuerte : renglon}>
      <span style={nombreRenglon}>{nombre}</span>
      <span style={valorRenglon}>{children}</span>
    </div>
  );
}

// ---- Cuentas ----------------------------------------------------------------

/** Los rubros donde está casi todo lo que puede ser un muro. */
const RUBROS_DE_MURO = ["Mamposterías y Tabiquerías", "Estructuras"];

type ClaseConTarea = "columnas" | "vigas" | "tabiques" | "losas";

const esM3 = (unidad: string) => /^m[³3]$/i.test(unidad.trim());
const esM2 = (unidad: string) => /^m[²2]$/i.test(unidad.trim());

/**
 * Las tareas que puede ser una pieza de hormigón: las que se cotizan por
 * volumen, y en una losa también por superficie —la de viguetas va en m²—.
 * Lo que el plano pasa de cada una depende de eso: los m³ o los m².
 */
function tareasDePieza(tipos: TipoDeMuro[], clase: ClaseConTarea): TipoDeMuro[] {
  return tipos.filter((t) => esM3(t.unidad) || (clase === "losas" && esM2(t.unidad)));
}

/** Qué se busca en el nombre de la tarea que le toca a cada clase. */
const SUGERENCIA: Record<ClaseConTarea, RegExp[]> = {
  columnas: [/columna/i],
  vigas: [/viga/i],
  tabiques: [/tabique.*h°/i, /tabique/i],
  // La maciza antes que cualquier otra losa: es la que se dibuja por contorno
  // con su espesor.
  losas: [/losa.*maciza/i, /losa/i],
};

/**
 * La tarea con que arranca el molde de una clase: la del catálogo que la
 * nombra —"Columnas H°A°"—, en m³, del rubro Estructuras si hay. Es sólo un
 * punto de partida: así la primera columna ya sale con su tarea, y si la obra
 * usa otra se cambia en el molde una vez.
 */
function tareaSugerida(tipos: TipoDeMuro[], clase: ClaseConTarea): string | null {
  const candidatas = tipos.filter((t) => esM3(t.unidad));
  for (const patron of SUGERENCIA[clase]) {
    const que = candidatas.filter((t) => patron.test(t.nombre));
    const elegida = que.find((t) => /estructura/i.test(t.rubro)) ?? que[0];
    if (elegida) return elegida.id;
  }
  return null;
}

/**
 * Qué tarea del cómputo es una pieza de hormigón, y el atajo para ponérsela a
 * las otras de su clase que no tienen: casi todas las columnas de una obra son
 * la misma tarea, y elegirla una por una es trabajo sin decisión.
 */
function TareaDePieza({
  valor,
  tipos,
  alCambiar,
  sinTarea = [],
  plural = "",
  ponerA,
}: {
  valor: string | null;
  tipos: TipoDeMuro[];
  alCambiar: (tarea: string | null) => void;
  /** Las otras de su clase sin tarea, si es una pieza ya dibujada. */
  sinTarea?: { id: string }[];
  plural?: string;
  ponerA?: (ids: string[], tarea: string) => void;
}) {
  return (
    <>
      <label style={campo}>
        <span style={rotulo}>Tarea del cómputo</span>
        <SelectorDeTipoDeMuro
          valor={valor}
          tipos={tipos}
          alCambiar={alCambiar}
          primero={["Estructuras"]}
          vacio="Sin tarea: no se pasa"
        />
      </label>
      {valor !== null && ponerA && sinTarea.length > 0 && (
        <button
          type="button"
          onClick={() =>
            ponerA(
              sinTarea.map((p) => p.id),
              valor
            )
          }
          style={botonChico}
        >
          {sinTarea.length === 1
            ? `Ponérsela a la otra de las ${plural} sin tarea`
            : `Ponérsela a las ${sinTarea.length} ${plural} sin tarea`}
        </button>
      )}
    </>
  );
}

/**
 * Las caras de hormigón visto de una pieza, en su ficha: el atajo para
 * marcarle todos los lados, su fondo si tiene, y cuánto encofrado lleva. Cada
 * lado se marca suelto en el plano, con su círculo.
 */
function CarasVistas({
  lados,
  cuantos,
  vistas,
  fondoVisto,
  alCambiar,
  medida,
}: {
  /** Cómo se llama marcarlos todos: "Todos los cantos vistos". */
  lados: string;
  cuantos: number;
  vistas: number[];
  /** Sin fondo —una columna, un tabique— no va. */
  fondoVisto?: boolean;
  alCambiar: (cambios: { vistas?: number[]; fondoVisto?: boolean }) => void;
  medida: { comun: number; visto: number } | undefined;
}) {
  const todos = Array.from({ length: cuantos }, (_, i) => i);
  return (
    <>
      <div style={campo}>
        <span style={rotulo}>Hormigón visto (fenólico)</span>
        <label style={casilla}>
          <input
            type="checkbox"
            checked={vistas.length === cuantos}
            onChange={(e) => alCambiar({ vistas: e.target.checked ? todos : [] })}
          />
          {lados}
        </label>
        {fondoVisto !== undefined && (
          <label style={casilla}>
            <input
              type="checkbox"
              checked={fondoVisto}
              onChange={(e) => alCambiar({ fondoVisto: e.target.checked })}
            />
            Fondo visto
          </label>
        )}
        <span style={nota}>
          {vistas.length > 0 && vistas.length < cuantos
            ? `${vistas.length} de ${cuantos} lados vistos. `
            : ""}
          Cada lado se marca en el plano, con el círculo de afuera.
        </span>
      </div>
      {medida && medida.comun + medida.visto > 0.005 && (
        <>
          <Renglon nombre="Encofrado común">{formatM2(medida.comun)}</Renglon>
          <Renglon nombre="Encofrado visto">{formatM2(medida.visto)}</Renglon>
        </>
      )}
    </>
  );
}

/**
 * Cuánto hay de un tipo de muro, en la unidad en que se cotiza: m³ si su
 * tarea va por volumen, m² si no.
 */
function cantidadDeMuro(
  fila: { superficie: number; volumen: number },
  unidad: string | undefined
) {
  return unidad === "m³"
    ? `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(fila.volumen)} m³`
    : formatM2(fila.superficie);
}

/**
 * Las columnas iguales, juntas: misma sección y misma altura. En una planta
 * hay veinte de 20×20 y tres de 20×40, y en el cómputo importa eso y no
 * cuánto lleva cada una.
 *
 * Una metálica con el perfil cargado se junta y se nombra por su perfil —"IPN
 * 200"—, que es lo que se pide; sin perfil, por su sección, como las de
 * hormigón. De cada grupo salen los m³ y los metros: quien lo muestra elige.
 */
function gruposDeColumnas(
  columnas: Columna[],
  medidas: { id: string; desde: number; hasta: number; neto: number }[]
) {
  const grupos = new Map<
    string,
    { clave: string; nombre: string; alto: number; cantidad: number; neto: number; largo: number }
  >();
  for (const medida of medidas) {
    const columna = columnas.find((c) => c.id === medida.id);
    if (!columna) continue;
    const alto = medida.hasta - medida.desde;
    const nombre =
      columna.material === "metalica" && columna.perfil.trim() !== ""
        ? columna.perfil.trim()
        : formatSeccion(columna.ancho, columna.profundidad);
    const clave = `${nombre}|${alto.toFixed(3)}`;
    const g = grupos.get(clave) ?? { clave, nombre, alto, cantidad: 0, neto: 0, largo: 0 };
    g.cantidad += 1;
    g.neto += medida.neto;
    g.largo += alto;
    grupos.set(clave, g);
  }
  return Array.from(grupos.values());
}

/**
 * Las vigas metálicas, juntas por perfil, con cuántas son y cuántos metros
 * suman. Sin perfil cargado, por su sección.
 */
function perfilesDeVigas(vigas: Viga[], medidas: { id: string; largo: number }[]) {
  const grupos = new Map<string, { nombre: string; cantidad: number; largo: number }>();
  for (const medida of medidas) {
    const viga = vigas.find((v) => v.id === medida.id);
    if (!viga) continue;
    const nombre = nombreDeSeccion(viga);
    const g = grupos.get(nombre) ?? { nombre, cantidad: 0, largo: 0 };
    g.cantidad += 1;
    g.largo += medida.largo;
    grupos.set(nombre, g);
  }
  return Array.from(grupos.values());
}

/** Cómo se nombra la sección de una viga: su perfil si es metálica y lo tiene
 *  cargado, y si no sus medidas. */
function nombreDeSeccion(viga: Viga) {
  // Un tabique se nombra por su espesor, como en la planilla: "M1: 15".
  if (viga.tabique) return String(Math.round(viga.ancho * 1000) / 10).replace(".", ",");
  return viga.material === "metalica" && viga.perfil.trim() !== ""
    ? viga.perfil.trim()
    : formatSeccion(viga.ancho, viga.alto);
}

/** Varias medidas en una: la única que hay, o de la menor a la mayor. */
function rangoDeMetros(valores: number[]) {
  if (valores.length === 0) return "—";
  const menor = Math.min(...valores);
  const mayor = Math.max(...valores);
  return mayor - menor < 0.0005
    ? formatMetros(menor)
    : `${formatMetros(menor)} a ${formatMetros(mayor)}`;
}

/** Una sección de hormigón, en centímetros como se la nombra: "12×45". */
function formatSeccion(ancho: number, alto: number) {
  const cm = (metros: number) =>
    new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(metros * 100);
  return `${cm(ancho)}×${cm(alto)}`;
}

/** Un polígono como lo pide el atributo `points` de SVG. */
function enPuntos(puntos: Punto[]) {
  return puntos.map((p) => `${p.x},${p.y}`).join(" ");
}

/**
 * Lo elegido entre varios, marcado encima del dibujo; o, punteado, dónde
 * caería su copia o su reflejo (`dibujo` es entonces el de lo ya llevado).
 * Las aberturas, las bocas en muro y las capas van con su muro.
 */
function SiluetaDePiezas({
  dibujo,
  piezas,
  mpp,
  u,
  color,
  punteada = false,
}: {
  dibujo: Dibujo;
  piezas: Pieza[];
  mpp: number | null;
  u: number;
  color: string;
  punteada?: boolean;
}) {
  const ids = (tipo: TipoDePieza) => new Set(piezas.filter((p) => p.tipo === tipo).map((p) => p.id));
  const trazo = {
    fill: color,
    fillOpacity: 0.1,
    stroke: color,
    strokeWidth: 2 * u,
    strokeLinejoin: "round" as const,
    strokeDasharray: punteada ? `${5 * u} ${3 * u}` : undefined,
  };
  const muros = ids("muro");
  const ambientes = ids("ambiente");
  const cajones = ids("cajon");
  const banquinas = ids("banquina");
  const losas = ids("losa");
  const superficies = ids("superficie");
  const columnas = ids("columna");
  const vigas = ids("viga");
  const bases = ids("base");
  const tramos = ids("herreria");
  const bocas = ids("boca");
  const contornos = [
    ...dibujo.ambientes.filter((a) => ambientes.has(a.id)),
    ...dibujo.cajones.filter((c) => cajones.has(c.id)),
    ...dibujo.banquinas.filter((b) => banquinas.has(b.id)),
    ...dibujo.estructura.losas.filter((l) => losas.has(l.id)),
    ...dibujo.superficies.filter((s) => superficies.has(s.id)),
  ];
  return (
    <g style={{ pointerEvents: "none" }}>
      {contornos.map((c) => (
        <polygon key={c.id} points={enPuntos(c.puntos)} {...trazo} fillOpacity={0.06} />
      ))}
      {dibujo.muros
        .filter((m) => muros.has(m.id))
        .map((m) => {
          const cuerpo = cuerpoDeMuro(m, dibujo.muros, mpp, u);
          const largo = distancia(cuerpo.a, cuerpo.b);
          if (!(largo > 0)) return null;
          const nx = (-(cuerpo.b.y - cuerpo.a.y) / largo) * (cuerpo.grosor / 2);
          const ny = ((cuerpo.b.x - cuerpo.a.x) / largo) * (cuerpo.grosor / 2);
          const esquinas = [
            { x: cuerpo.a.x + nx, y: cuerpo.a.y + ny },
            { x: cuerpo.b.x + nx, y: cuerpo.b.y + ny },
            { x: cuerpo.b.x - nx, y: cuerpo.b.y - ny },
            { x: cuerpo.a.x - nx, y: cuerpo.a.y - ny },
          ];
          return <polygon key={m.id} points={enPuntos(esquinas)} {...trazo} fillOpacity={0.25} />;
        })}
      {dibujo.estructura.columnas
        .filter((c) => columnas.has(c.id))
        .map((c) =>
          mpp !== null ? (
            <polygon key={c.id} points={enPuntos(huellaDeColumna(c, mpp))} {...trazo} fillOpacity={0.25} />
          ) : (
            <circle key={c.id} cx={c.p.x} cy={c.p.y} r={6 * u} {...trazo} />
          )
        )}
      {dibujo.estructura.vigas
        .filter((v) => vigas.has(v.id))
        .map((v) =>
          mpp !== null ? (
            <polygon key={v.id} points={enPuntos(huellaDeViga(v, mpp))} {...trazo} />
          ) : (
            <line key={v.id} x1={v.a.x} y1={v.a.y} x2={v.b.x} y2={v.b.y} {...trazo} />
          )
        )}
      {dibujo.bases
        .filter((b) => bases.has(b.id))
        .map((b) =>
          mpp !== null ? (
            <polygon key={b.id} points={enPuntos(calcularBase(b, mpp, b.altura).contorno)} {...trazo} />
          ) : (
            <circle key={b.id} cx={b.p.x} cy={b.p.y} r={6 * u} {...trazo} />
          )
        )}
      {dibujo.herreria.tramos
        .filter((t) => tramos.has(t.id))
        .map((t) => (
          <line key={t.id} x1={t.a.x} y1={t.a.y} x2={t.b.x} y2={t.b.y} {...trazo} strokeWidth={4 * u} />
        ))}
      {dibujo.electricidad.bocas.map((b) =>
        b.en === "techo" && bocas.has(b.id) ? (
          <circle key={b.id} cx={b.p.x} cy={b.p.y} r={7 * u} {...trazo} />
        ) : null
      )}
    </g>
  );
}

/** Dos botones de una acción, de la misma familia que `Segmentado`. */
function BotonesDeEspejo({
  alEspejar,
}: {
  alEspejar: (eje: "vertical" | "horizontal" | "linea" | "medio") => void;
}) {
  const ejes = [
    { valor: "vertical" as const, nombre: "Sobre una vertical", icono: "espejoVertical" as const },
    { valor: "horizontal" as const, nombre: "Sobre una horizontal", icono: "espejoHorizontal" as const },
    { valor: "linea" as const, nombre: "Sobre una línea", icono: "espejo" as const },
    { valor: "medio" as const, nombre: "Entre dos puntos", icono: "espejoMedio" as const },
  ];
  return (
    <div style={botonesDeEspejo}>
      {ejes.map((e) => (
        <button
          key={e.valor}
          type="button"
          title={e.nombre}
          aria-label={e.nombre}
          onClick={() => alEspejar(e.valor)}
          style={botonDeEspejo}
        >
          <IconoHerramienta nombre={e.icono} size={16} />
        </button>
      ))}
    </div>
  );
}

const botonesDeEspejo = {
  display: "inline-flex",
  gap: "2px",
  background: "#F3F4F6",
  borderRadius: "6px",
  padding: "2px",
};

const botonDeEspejo = {
  width: "30px",
  height: "24px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid transparent",
  borderRadius: "4px",
  background: "transparent",
  color: "#4A525D",
  padding: 0,
  cursor: "pointer",
};

function medio(a: Punto, b: Punto): Punto {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * La línea de un tramo vista desde su punta fija: arranca ahí y sigue en
 * dirección a la otra hasta mucho más allá del plano. No pasa para atrás de la
 * punta fija: un tramo que se estira no se da vuelta.
 */
function ejeDesde(fija: Punto, movil: Punto): Eje | null {
  const largo = distancia(fija, movil);
  if (!(largo > 0)) return null;
  const cuanto = LEJOS / largo;
  return {
    a: fija,
    b: { x: fija.x + (movil.x - fija.x) * cuanto, y: fija.y + (movil.y - fija.y) * cuanto },
  };
}

/** Los lados de un polígono cerrado, de a uno. */
function ladosDe(puntos: Punto[]): { a: Punto; b: Punto }[] {
  return puntos.map((p, i) => ({ a: p, b: puntos[(i + 1) % puntos.length] }));
}

// Los rubros que van primero en el desplegable de capas, según qué se
// termina: los que tocan arriba y el resto del catálogo después.
const RUBROS_DE_PARED = ["Revoques", "Revestimientos", "Pintura", "Aislaciones"];
const RUBROS_DE_PISO = ["Contrapisos", "Pisos", "Aislaciones"];
const RUBROS_DE_CIELORRASO = ["Cielorrasos", "Pintura"];
// La banquina es albañilería: el rubro de la obra y, en el catálogo de la
// revista, donde están los ladrillos, los revoques y las carpetas.
const RUBROS_DE_BANQUINA = ["Albañilería", "Mamposterías y Tabiquerías", "Revoques", "Contrapisos"];
// La herrería: el rubro de la obra arriba de todo.
const RUBROS_DE_HERRERIA = ["Herrería", "Herrería y Carpintería Metálica", "Carpintería Metálica"];
// El revestimiento de una banquina: los cerámicos y porcelanatos del
// catálogo, y los zócalos, que van por metro.
const RUBROS_DE_REVESTIMIENTO = ["Revestimientos", "Zócalos", "Pisos"];

/** Las capas de una cara en una línea, cada una con su altura si no llega al
 *  techo: es lo que no se deduce mirando el nombre. */
function detalleDeCapas(cara: CaraMedida, nombres: Map<string, string>) {
  if (cara.capas.length === 0) return "sin terminación";
  return cara.capas
    .map(
      (capa) =>
        (nombres.get(capa.tarea) ?? "?") +
        (capa.alto < cara.alto - 1e-9 ? ` hasta ${formatMedida(capa.alto)}` : "")
    )
    .join(" + ");
}

/** Dos listas de capas son la misma si tienen las mismas tareas, en el mismo
 *  orden, hasta la misma altura y del mismo espesor. */
function firmaDeCapas(capas: Capa[]) {
  return capas.map((capa) => `${capa.tarea}@${capa.hasta}@${capa.espesor}`).join("|");
}

/** Las capas en una línea: "Revoque + Porcelanato", o que no hay ninguna. */
function resumenDeCapas(capas: Capa[], nombres: Map<string, string>) {
  return capas.length === 0
    ? "ninguna"
    : capas.map((capa) => nombres.get(capa.tarea) ?? "?").join(" + ");
}

/** Sólo lo que es de la capa: las que vienen de una cara medida traen además
 *  cuánto miden ahí, que no se guarda. */
function soloLaCapa({ tarea, hasta, espesor }: Capa): Capa {
  return { tarea, hasta, espesor };
}

/** Junta por tarea: la misma en la pared y en el piso es una sola cantidad. */
function porTarea(filas: { capa: string; superficie: number; volumen: number }[]) {
  const sumas = new Map<string, { superficie: number; volumen: number }>();
  for (const { capa, superficie, volumen } of filas) {
    const ya = sumas.get(capa) ?? { superficie: 0, volumen: 0 };
    sumas.set(capa, { superficie: ya.superficie + superficie, volumen: ya.volumen + volumen });
  }
  return Array.from(sumas, ([capa, suma]) => ({ capa, ...suma }));
}

/** Un espesor de capa, en centímetros: "1,5 cm". */
function formatCm(metros: number) {
  return `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(metros * 100)} cm`;
}

/**
 * El color de una capa: siempre el mismo para la misma tarea, así el
 * porcelanato es rojo en el plano, en la ficha y en las medidas.
 */
function colorDeCapa(id: string) {
  let suma = 0;
  for (const letra of id) suma = (suma * 31 + letra.charCodeAt(0)) >>> 0;
  return PALETA_DE_CAPAS[suma % PALETA_DE_CAPAS.length];
}

/** Junta los tramos que son la misma cara: la misma clave. */
function juntarCaras<
  T extends { clave: string; largo: number; superficie: number; partes: ParteDeCara[] },
>(caras: T[]): T[] {
  const juntas = new Map<string, T>();
  for (const cara of caras) {
    const ya = juntas.get(cara.clave);
    juntas.set(
      cara.clave,
      ya
        ? {
            ...ya,
            largo: ya.largo + cara.largo,
            superficie: ya.superficie + cara.superficie,
            partes: [...ya.partes, ...cara.partes],
          }
        : cara
    );
  }
  return Array.from(juntas.values());
}

/**
 * De qué está hecha una cara que tiene aberturas: cuánto de paño de piso a
 * techo, y cada dintel y cada antepecho con sus medidas. Es la cuenta de su
 * superficie, escrita para poder revisarla.
 */
function desgloseDePartes(partes: ParteDeCara[]): string {
  const renglones: string[] = [];

  const panos = partes.filter((p) => p.tipo === "pano");
  if (panos.length > 0) {
    const ancho = panos.reduce((t, p) => t + p.ancho, 0);
    renglones.push(`${formatMedida(ancho)} m de paño × ${formatMedida(panos[0].alto)}`);
  }
  for (const p of partes) {
    if (p.tipo === "pano") continue;
    renglones.push(
      `${p.tipo} de ${p.abertura || "la abertura"} ${formatMedida(p.ancho)} × ${formatMedida(p.alto)}`
    );
  }

  return renglones.join(" · ");
}

/** Un espesor se dice en centímetros: "15 cm", no "0,15 m". */
function formatEspesor(metros: number) {
  return `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(metros * 100)} cm`;
}

/** Una medida de carpintería: "0,80", siempre con dos decimales. */
function formatMedida(metros: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(metros);
}

/** Una medida con el medio centímetro, si lo tiene: 0,895. */
function formatMedidaFina(metros: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }).format(metros);
}

function aMolde(inicial: {
  nombre: string;
  ancho: number;
  alto: number;
  antepecho: number | null;
  apertura: Apertura | null;
  hojas: number | null;
  marco: number | null;
  tareas?: string[];
}): Molde {
  return {
    marco: inicial.marco,
    tareas: inicial.tareas ?? [],
    nombre: inicial.nombre,
    ancho: String(inicial.ancho),
    alto: String(inicial.alto),
    antepecho: inicial.antepecho === null ? "" : String(inicial.antepecho),
    mano: "derecha",
    // Sólo cuentan en la ventana; en la puerta van para completar el molde.
    apertura: inicial.apertura ?? "corrediza",
    hojas: inicial.hojas ?? 2,
  };
}

/** El muro más cercano a un punto, si hay alguno a mano. */
function muroCercano(p: Punto, muros: Muro[], alcance: number): Muro | null {
  let mejor: Muro | null = null;
  let menor = alcance;
  for (const muro of muros) {
    const d = distancia(p, proyectar(p, muro.a, muro.b));
    if (d <= menor) {
      menor = d;
      mejor = muro;
    }
  }
  return mejor;
}

/**
 * A qué altura del muro queda una abertura que se quiere poner en `p`.
 *
 * Devuelve la fracción del largo donde va su centro, corrida lo necesario
 * para que la abertura entre entera: una puerta no puede asomar por la punta
 * del muro. Si es más ancha que el muro, va al medio.
 */
/** Cuánto se acerca una caja al eje de otra del mismo muro antes de pegarse
 *  a él, en píxeles de pantalla. */
const IMAN_DE_CAJA = 8;

function posicionEnMuro(p: Punto, muro: Muro, ancho: number, mpp: number | null): number {
  const dx = muro.b.x - muro.a.x;
  const dy = muro.b.y - muro.a.y;
  const largo2 = dx * dx + dy * dy;
  if (largo2 === 0) return 0.5;

  const t = ((p.x - muro.a.x) * dx + (p.y - muro.a.y) * dy) / largo2;
  // Sin escala no se sabe cuánto ocupa: sólo se la deja adentro del muro.
  const medio = mpp !== null ? ancho / mpp / 2 / Math.sqrt(largo2) : 0;
  if (medio >= 0.5) return 0.5;
  return Math.min(1 - medio, Math.max(medio, t));
}

/**
 * El rectángulo de una abertura sobre su muro: de su ancho a lo largo y un
 * poco más que el espesor a lo ancho, para que tape el trazo del muro.
 */
function formaDeAbertura(
  muro: Muro,
  t: number,
  ancho: number,
  mpp: number | null,
  u: number
) {
  const largo = distancia(muro.a, muro.b) || 1;
  const dx = (muro.b.x - muro.a.x) / largo;
  const dy = (muro.b.y - muro.a.y) / largo;
  // Sin escala no se puede dibujar a medida: un tamaño fijo en pantalla.
  const medio = mpp !== null ? ancho / mpp / 2 : 14 * u;
  const medioGrosor = (mpp !== null ? Math.max(muro.espesor / mpp, 3 * u) : 5 * u) / 2 + 2 * u;
  const centro = {
    x: muro.a.x + (muro.b.x - muro.a.x) * t,
    y: muro.a.y + (muro.b.y - muro.a.y) * t,
  };
  const en = (alLargo: number, alAncho: number): Punto => ({
    x: centro.x + dx * alLargo - dy * alAncho,
    y: centro.y + dy * alLargo + dx * alAncho,
  });
  // Lo que suman las capas dibujadas de cada lado: el vano las corta también,
  // y el blanco tiene que taparlas hasta la cara terminada.
  const afuera = mpp !== null && muro.acabado ? muro.acabado.exterior / mpp : 0;
  const adentro = mpp !== null && muro.acabado ? muro.acabado.interior / mpp : 0;

  return {
    a: en(-medio, 0),
    b: en(medio, 0),
    medio,
    en,
    medioGrosor,
    /** Medio espesor del cuerpo del muro, sin el aire de `medioGrosor`. */
    medioCuerpo: medioGrosor - 2 * u,
    /** Lo que suman las capas dibujadas afuera (−normal) y adentro (+normal). */
    afuera,
    adentro,
    puntos: [
      en(-medio, -medioGrosor - afuera),
      en(medio, -medioGrosor - afuera),
      en(medio, medioGrosor + adentro),
      en(-medio, medioGrosor + adentro),
    ]
      .map((p) => `${p.x},${p.y}`)
      .join(" "),
  };
}

/**
 * De qué lado del muro quedó un punto: 1 o -1 sobre su normal. Es hacia donde
 * abre la puerta que se coloca con ese clic.
 */
function ladoDe(p: Punto, muro: Muro): 1 | -1 {
  const dx = muro.b.x - muro.a.x;
  const dy = muro.b.y - muro.a.y;
  // El mismo sentido que usa `formaDeAbertura` para "a lo ancho".
  return (p.x - muro.a.x) * -dy + (p.y - muro.a.y) * dx < 0 ? -1 : 1;
}

/** El marco de una puerta a lo largo del muro, y el espesor de su hoja, en metros. */
const MARCO = 0.05;
const HOJA_DE_PUERTA = 0.04;

/**
 * Una puerta como se dibuja en un plano: un **marco** en cada jamba —el ancho
 * del muro, 5 cm a lo largo—, la **hoja** con su espesor, abierta a 90° desde
 * el marco de la bisagra, y el arco que barre hasta el otro marco.
 *
 * La mano se mira **de frente y empujando**: quien empuja está del lado
 * contrario a donde abre, y las bisagras le quedan a la derecha o a la
 * izquierda. De ahí sale en qué jamba va la bisagra.
 */
function puertaEnPlanta(
  forma: ReturnType<typeof formaDeAbertura>,
  mano: Mano,
  lado: 1 | -1,
  mpp: number | null,
  u: number,
  /** De cara a cara, en metros; null: el del muro con sus capas. */
  profundidad: number | null = null
): { marcos: string[]; hoja: string; arco: string; jambas: string[] } {
  const { medio, medioCuerpo, afuera, adentro, en } = forma;
  const haciaDonde = lado === -1 ? -1 : 1;
  const sentido = (mano === "derecha" ? 1 : -1) * -haciaDonde;
  const marco = Math.min(mpp !== null ? MARCO / mpp : 3 * u, medio / 3);
  const espesor = mpp !== null ? Math.max(HOJA_DE_PUERTA / mpp, u) : 2 * u;
  const luz = Math.max(medio - marco, 0);
  const puntos = (pp: Punto[]) => pp.map((p) => `${p.x},${p.y}`).join(" ");
  // Las caras terminadas del muro, sobre la normal.
  const cara0 = -(medioCuerpo + afuera);
  const cara1 = medioCuerpo + adentro;
  // El marco va al ras de la cara hacia donde abre; si es del muro, de cara a cara.
  const hondo = profundidad !== null && mpp !== null ? Math.min(profundidad / mpp, cara1 - cara0) : cara1 - cara0;
  const [m0, m1] = haciaDonde > 0 ? [cara1 - hondo, cara1] : [cara0, cara0 + hondo];
  const marcos = [-1, 1].map((s) =>
    puntos([en(s * medio, m0), en(s * luz, m0), en(s * luz, m1), en(s * medio, m1)])
  );
  // Las puntas del muro en el vano, de cara a cara: donde el muro termina.
  const jambas = [-1, 1].map((s) => puntos([en(s * medio, cara0), en(s * medio, cara1)]));
  // La hoja sale del marco de la bisagra, contra la cara hacia donde abre.
  const cara = haciaDonde > 0 ? m1 : m0;
  const largoDeHoja = 2 * luz;
  const hoja = puntos([
    en(sentido * luz, cara),
    en(sentido * (luz - espesor), cara),
    en(sentido * (luz - espesor), cara + haciaDonde * largoDeHoja),
    en(sentido * luz, cara + haciaDonde * largoDeHoja),
  ]);
  const punta = en(sentido * luz, cara + haciaDonde * largoDeHoja);
  const cerrada = en(-sentido * luz, cara);
  const bisagra = en(sentido * luz, cara);
  const giro =
    (punta.x - bisagra.x) * (cerrada.y - bisagra.y) - (punta.y - bisagra.y) * (cerrada.x - bisagra.x);
  const arco = `M ${punta.x} ${punta.y} A ${largoDeHoja} ${largoDeHoja} 0 0 ${giro > 0 ? 1 : 0} ${cerrada.x} ${cerrada.y}`;
  return { marcos, hoja, arco, jambas };
}

/**
 * Lo que aclara a una ventana debajo de su renglón: cómo abre, en cuántas
 * hojas y a qué altura. Lo que no se cargó se dice, no se saltea: una planilla
 * que calla el dato parece completa.
 */
function detalleDeVentana(g: {
  apertura: Apertura | null;
  hojas: number | null;
  antepecho: number | null;
}): string {
  const partes: string[] = [];

  partes.push(g.apertura === null ? "apertura sin cargar" : nombreDeApertura(g.apertura));
  if (g.hojas !== null) {
    // Un paño fijo no tiene hojas: tiene paños.
    const unidad = g.apertura === "fijo" ? "paño" : "hoja";
    partes.push(`${g.hojas} ${unidad}${g.hojas === 1 ? "" : "s"}`);
  }
  partes.push(
    g.antepecho === null
      ? "antepecho sin cargar"
      : g.antepecho === 0
        ? "al piso"
        : `antepecho ${formatMetros(g.antepecho)}`
  );

  return partes.join(" · ");
}

/** La vista que muestra el plano entero, centrado y con un poco de aire. */
function encuadrar(
  tamano: { w: number; h: number },
  imagen: { ancho: number; alto: number }
): Vista {
  const k = Math.min(tamano.w / imagen.ancho, tamano.h / imagen.alto) * 0.96 || 1;
  return {
    k,
    x: (imagen.ancho - tamano.w / k) / 2,
    y: (imagen.alto - tamano.h / k) / 2,
  };
}

/** Un largo en centímetros, con un decimal: 17,1 cm. */
const enCm = (m: number) => `${(Math.round(m * 1000) / 10).toLocaleString("es-AR")} cm`;

/**
 * Lo que se le pone a una escalera, la nueva o la elegida: la forma, los
 * escalones —pedada y alzada máxima; la app saca cuántos y de cuánto—, el
 * descanso, la nariz y sus tareas. Abajo, lo que resulta.
 */
function CamposDeEscalera({
  valores,
  calculo,
  pisoAPiso,
  proximo,
  tareasDeHormigon,
  tareasDeNariz,
  alCambiar,
}: {
  valores: Omit<Escalera, "id" | "p" | "giro">;
  calculo: CalculoDeEscalera | null;
  pisoAPiso: number | null;
  /** El nombre que le toca si se deja vacío. */
  proximo: string;
  tareasDeHormigon: TipoDeMuro[];
  tareasDeNariz: TipoDeMuro[];
  alCambiar: (cambios: Partial<Escalera>, alHistorial?: boolean) => void;
}) {
  const { forma } = valores;
  const conDescanso = forma !== "recta" || valores.descanso > 0;
  return (
    <>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>Nombre</span>
          <input
            type="text"
            value={valores.nombre}
            placeholder={proximo}
            onChange={(e) => alCambiar({ nombre: e.target.value }, false)}
            style={ui.input}
          />
        </label>
        <label style={campo}>
          <span style={rotulo}>Forma</span>
          <select
            value={forma}
            onChange={(e) => alCambiar({ forma: e.target.value as Escalera["forma"] })}
            style={ui.input}
          >
            {FORMAS_DE_ESCALERA.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>
      {forma !== "recta" && (
        <label style={campo}>
          <span style={rotulo}>El segundo tramo dobla hacia</span>
          <select
            value={valores.vuelta}
            onChange={(e) => alCambiar({ vuelta: e.target.value === "izquierda" ? "izquierda" : "derecha" })}
            style={ui.input}
          >
            <option value="derecha">La derecha, subiendo</option>
            <option value="izquierda">La izquierda, subiendo</option>
          </select>
        </label>
      )}

      <h4 style={subtitulo}>Escalones</h4>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>Pedada (m)</span>
          <CampoMetros valor={valores.pedada} alCambiar={(pedada) => alCambiar({ pedada })} />
        </label>
        <label style={campo}>
          <span style={rotulo}>Alzada máxima (m)</span>
          <CampoMetros valor={valores.alzadaMaxima} alCambiar={(alzadaMaxima) => alCambiar({ alzadaMaxima })} />
        </label>
      </div>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>Altura a salvar (m)</span>
          <CampoMetros
            valor={valores.altura}
            vacio={pisoAPiso !== null ? `${formatMetros(pisoAPiso)}, piso a piso` : "La de la planta"}
            alCambiar={(altura) => alCambiar({ altura })}
            alVaciar={() => alCambiar({ altura: null })}
          />
        </label>
        <label style={campo}>
          <span style={rotulo}>Ancho del tramo (m)</span>
          <CampoMetros valor={valores.ancho} alCambiar={(ancho) => alCambiar({ ancho })} />
        </label>
      </div>
      {calculo && (
        <p style={nota}>
          <strong>
            {calculo.alzadas} alzadas de {enCm(calculo.alzada)}
          </strong>{" "}
          y pedada de {enCm(valores.pedada)}: 2 alzadas + 1 pedada = {enCm(calculo.paso)}.
          {calculo.tramos.length > 1 &&
            ` Tramos de ${calculo.tramos.map((t) => t.alzadas).join(" + ")} alzadas (${calculo.tramos
              .map((t) => formatMetros(t.largo))
              .join(" y ")} de largo).`}
          {calculo.tramos.length === 1 && ` Un tramo de ${formatMetros(calculo.tramos[0].largo)} de largo.`}
        </p>
      )}

      <h4 style={subtitulo}>Descanso</h4>
      {forma === "L" ? (
        <p style={nota}>En L el descanso es un cuadrado del ancho del tramo.</p>
      ) : (
        <div style={dosCampos}>
          <label style={campo}>
            <span style={rotulo}>{forma === "recta" ? "Largo (m), 0 sin descanso" : "Fondo (m)"}</span>
            <CampoMetros valor={valores.descanso} desdeCero alCambiar={(descanso) => alCambiar({ descanso })} />
          </label>
          {forma === "U" && (
            <label style={campo}>
              <span style={rotulo}>Ojo entre tramos (m)</span>
              <CampoMetros valor={valores.ojo} desdeCero alCambiar={(ojo) => alCambiar({ ojo })} />
            </label>
          )}
        </div>
      )}
      {conDescanso && (
        <label style={campo}>
          <span style={rotulo}>Alzadas hasta el descanso</span>
          <CampoMetros
            valor={valores.primerTramo}
            vacio={calculo && calculo.tramos.length > 1 ? `${calculo.tramos[0].alzadas}, la mitad` : "La mitad"}
            alCambiar={(n) => alCambiar({ primerTramo: Math.max(1, Math.round(n)) })}
            alVaciar={() => alCambiar({ primerTramo: null })}
          />
        </label>
      )}

      <h4 style={subtitulo}>Hormigón</h4>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>Losa rampa (m)</span>
          <CampoMetros valor={valores.espesor} alCambiar={(espesor) => alCambiar({ espesor })} />
        </label>
        {conDescanso && (
          <label style={campo}>
            <span style={rotulo}>Losa del descanso (m)</span>
            <CampoMetros
              valor={valores.espesorDescanso}
              alCambiar={(espesorDescanso) => alCambiar({ espesorDescanso })}
            />
          </label>
        )}
      </div>
      <p style={nota}>
        La de la rampa es la garganta, medida en perpendicular a la losa, por debajo del rincón de los escalones.
      </p>
      <label style={campo}>
        <span style={rotulo}>Tarea del cómputo</span>
        <SelectorDeTipoDeMuro
          valor={valores.tarea}
          tipos={tareasDeHormigon}
          alCambiar={(tarea) => alCambiar({ tarea })}
          primero={["Estructuras"]}
          vacio="Sin tarea: no se pasa"
        />
      </label>

      <h4 style={subtitulo}>Nariz</h4>
      <label style={casilla}>
        <input
          type="checkbox"
          checked={valores.nariz}
          onChange={(e) => alCambiar({ nariz: e.target.checked })}
          style={casillaAzul}
        />
        Ángulo L en el borde de cada escalón
      </label>
      {valores.nariz && (
        <>
          <label style={campo}>
            <span style={rotulo}>Perfil</span>
            <input
              type="text"
              value={valores.perfilNariz}
              placeholder='L 1 1/4" × 1/8"'
              onChange={(e) => alCambiar({ perfilNariz: e.target.value }, false)}
              style={ui.input}
            />
          </label>
          <label style={campo}>
            <span style={rotulo}>Tarea del cómputo (ml o u)</span>
            <SelectorDeTipoDeMuro
              valor={valores.tareaNariz}
              tipos={tareasDeNariz}
              alCambiar={(tareaNariz) => alCambiar({ tareaNariz })}
              primero={["Herrería", "Estructuras"]}
              vacio="Sin tarea: no se pasa"
            />
          </label>
        </>
      )}

      {calculo && (
        <Medidas
          valores={[
            { valor: formatM3(calculo.hormigon), nombre: "de hormigón" },
            { valor: formatM2(calculo.proyeccion), nombre: "en planta" },
            valores.nariz
              ? { valor: formatMetros(calculo.metrosDeNariz), nombre: `de nariz (${calculo.narices.length})` }
              : { valor: String(calculo.alzadas), nombre: "alzadas" },
          ]}
        />
      )}
      {calculo?.avisos.map((a) => (
        <p key={a} style={alerta}>
          {a}
        </p>
      ))}
    </>
  );
}

/**
 * Una escalera en planta, como en un plano: el contorno de tramos y
 * descansos, una línea por escalón, el ángulo de nariz en gris acero sobre el
 * borde de cada escalón, y la línea de huella —un círculo donde se arranca y
 * una flecha hacia donde se sube—.
 */
function DibujoDeEscalera({
  calculo,
  nombre,
  color,
  u,
}: {
  calculo: CalculoDeEscalera;
  nombre: string | null;
  color: string;
  u: number;
}) {
  const huella = calculo.huella;
  const fin = huella[huella.length - 1];
  const antes = huella[huella.length - 2];
  const flecha = (() => {
    if (!fin || !antes) return null;
    const largo = Math.hypot(fin.x - antes.x, fin.y - antes.y);
    if (!(largo > 0)) return null;
    const d = { x: (fin.x - antes.x) / largo, y: (fin.y - antes.y) / largo };
    const t = 9 * u;
    return `${fin.x},${fin.y} ${fin.x - d.x * t - d.y * t * 0.5},${fin.y - d.y * t + d.x * t * 0.5} ${fin.x - d.x * t + d.y * t * 0.5},${fin.y - d.y * t - d.x * t * 0.5}`;
  })();
  return (
    <g style={{ pointerEvents: "none" }}>
      {calculo.contornos.map((c, i) => (
        <polygon
          key={`c${i}`}
          points={c.puntos.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="#ffffff"
          fillOpacity={0.85}
          stroke={color}
          strokeWidth={1.4 * u}
        />
      ))}
      {calculo.escalones.map((p, i) => (
        <polygon key={`p${i}`} points={p.map((q) => `${q.x},${q.y}`).join(" ")} fill="none" stroke={color} strokeWidth={0.8 * u} />
      ))}
      {calculo.narices.map((n, i) => (
        <line key={`n${i}`} x1={n.a.x} y1={n.a.y} x2={n.b.x} y2={n.b.y} stroke={ACERO} strokeWidth={2.4 * u} strokeLinecap="butt" />
      ))}
      {huella.length > 1 && (
        <polyline
          points={huella.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke={color}
          strokeWidth={1 * u}
          strokeDasharray={`${5 * u} ${3 * u}`}
        />
      )}
      {huella[0] && <circle cx={huella[0].x} cy={huella[0].y} r={3 * u} fill="#ffffff" stroke={color} strokeWidth={1.2 * u} />}
      {flecha && <polygon points={flecha} fill={color} />}
      {nombre && huella[0] && (
        <text
          x={huella[0].x}
          y={huella[0].y - 8 * u}
          textAnchor="middle"
          fontSize={11 * u}
          fontWeight={600}
          fill={color}
          stroke="#ffffff"
          strokeWidth={3 * u}
          paintOrder="stroke"
        >
          {nombre}
        </text>
      )}
    </g>
  );
}

/**
 * Lo que se le pone a una base, la nueva o la elegida: el tipo —un atajo que
 * acomoda las cotas—, A1 y A2, las cotas del eje a cada borde como en el
 * plano, D y T, el tronco, la limpieza y sus tareas. Abajo, lo que resulta.
 */
function CamposDeBase({
  valores,
  calculo,
  proximo,
  tareasDeHormigon,
  tareasDeLimpieza,
  cotaDePlanta,
  alCambiar,
}: {
  valores: MoldeDeBase;
  calculo: CalculoDeBase | null;
  /** El nivel de la planta en la obra, si es de un solo piso: para decir en
   *  qué nivel de la obra queda la base. */
  cotaDePlanta: number | null;
  /** El nombre que le toca si se deja vacío. */
  proximo: string;
  tareasDeHormigon: TipoDeMuro[];
  tareasDeLimpieza: TipoDeMuro[];
  alCambiar: (cambios: Partial<Base>, alHistorial?: boolean) => void;
}) {
  const { tipo, lado, esquina, centrada } = tipoDeBase(valores);
  const a1 = calculo?.a1 ?? valores.izquierda + valores.derecha;
  const a2 = calculo?.a2 ?? valores.arriba + valores.abajo;
  const cota = (l: LadoDeBase, nombre: string) => (
    <label style={campo}>
      <span style={rotulo}>{nombre}</span>
      {/* A1 y A2 quedan fijos: la cota opuesta se acomoda sola. */}
      <CampoMetros valor={valores[l]} alCambiar={(n) => alCambiar(conCota(valores, l, n))} />
    </label>
  );
  const igualar = (sentido: "a1" | "a2", titulo: string) => {
    const [x, y] = sentido === "a1" ? [valores.izquierda, valores.derecha] : [valores.arriba, valores.abajo];
    const iguales = Math.abs(x - y) < 0.0005;
    return (
      // Un rótulo vacío arriba, como el de los campos: el botón queda a la
      // altura de los dos números y del mismo alto.
      <div style={{ display: "grid", gridTemplateRows: "auto 1fr", gap: "6px" }}>
        <span style={rotulo} aria-hidden>
          &nbsp;
        </span>
        <button
          type="button"
          onClick={() => alCambiar(igualarCotas(valores, sentido))}
          disabled={iguales}
          title={iguales ? "Ya son iguales" : titulo}
          aria-label={titulo}
          style={{
            ...botonHerramienta,
            padding: "0 10px",
            fontSize: "16px",
            fontWeight: 700,
            opacity: iguales ? 0.4 : 1,
            cursor: iguales ? "default" : "pointer",
          }}
        >
          =
        </button>
      </div>
    );
  };
  return (
    <>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>Nombre</span>
          <input
            type="text"
            value={valores.nombre}
            placeholder={proximo}
            onChange={(e) => alCambiar({ nombre: e.target.value }, false)}
            style={ui.input}
          />
        </label>
        <label style={campo}>
          <span style={rotulo}>Giro (°)</span>
          <CampoGiro valor={valores.giro} alCambiar={(giro) => alCambiar({ giro })} />
        </label>
      </div>
      <label style={campo}>
        <span style={rotulo}>Tipo</span>
        <select
          value={tipo}
          onChange={(e) => alCambiar(cotasPorTipo(valores, e.target.value as TipoDeBase))}
          style={ui.input}
        >
          {TIPOS_DE_BASE.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.valor === "aislada" && !centrada ? "Aislada, columna corrida" : t.nombre}
            </option>
          ))}
        </select>
      </label>
      {tipo === "aislada" && !centrada && (
        <button type="button" onClick={() => alCambiar(cotasPorTipo(valores, "aislada"))} style={botonChico}>
          Centrar la columna
        </button>
      )}
      {tipo === "medianera" && (
        <label style={campo}>
          <span style={rotulo}>Tronco al ras del lado</span>
          <select
            value={lado ?? "abajo"}
            onChange={(e) => alCambiar(cotasPorTipo(valores, "medianera", e.target.value as LadoDeBase))}
            style={ui.input}
          >
            {LADOS_DE_BASE.map((l) => (
              <option key={l.valor} value={l.valor}>
                {l.nombre}
              </option>
            ))}
          </select>
        </label>
      )}
      {tipo === "esquina" && (
        <label style={campo}>
          <span style={rotulo}>Tronco en la esquina</span>
          <select
            value={esquina ?? "ii"}
            onChange={(e) =>
              alCambiar(cotasPorTipo(valores, "esquina", undefined, e.target.value as (typeof ESQUINAS_DE_BASE)[number]["valor"]))
            }
            style={ui.input}
          >
            {ESQUINAS_DE_BASE.map((q) => (
              <option key={q.valor} value={q.valor}>
                {q.nombre}
              </option>
            ))}
          </select>
        </label>
      )}

      <EsquemaDeBase valores={valores} calculo={calculo} />

      <h4 style={subtitulo}>Base</h4>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>A1 (m)</span>
          <CampoMetros
            valor={Math.round(a1 * 10000) / 10000}
            alCambiar={(n) => alCambiar(conLados(valores, Math.max(n, valores.troncoAncho), a2))}
          />
        </label>
        <label style={campo}>
          <span style={rotulo}>A2 (m)</span>
          <CampoMetros
            valor={Math.round(a2 * 10000) / 10000}
            alCambiar={(n) => alCambiar(conLados(valores, a1, Math.max(n, valores.troncoProfundidad)))}
          />
        </label>
      </div>
      <span style={rotulo}>Del eje de la columna a cada borde (m)</span>
      {/* Entre cada par, "=" las iguala: la columna al centro en ese
          sentido, con A1 y A2 como estaban. */}
      <div style={paresDeCotas}>
        {cota("izquierda", "Izquierda")}
        {igualar("a1", "Igualar izquierda y derecha: la columna al centro de A1")}
        {cota("derecha", "Derecha")}
      </div>
      <div style={paresDeCotas}>
        {cota("arriba", "Arriba")}
        {igualar("a2", "Igualar arriba y abajo: la columna al centro de A2")}
        {cota("abajo", "Abajo")}
      </div>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>D, altura (m)</span>
          <CampoMetros valor={valores.altura} alCambiar={(altura) => alCambiar({ altura })} />
        </label>
        <label style={campo}>
          <span style={rotulo}>T, talón (m)</span>
          <CampoMetros valor={valores.talon} desdeCero alCambiar={(talon) => alCambiar({ talon })} />
        </label>
      </div>

      <h4 style={subtitulo}>Tronco</h4>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>B1 (m)</span>
          <CampoMetros
            valor={valores.troncoAncho}
            alCambiar={(n) => alCambiar(conTronco(valores, n, valores.troncoProfundidad))}
          />
        </label>
        <label style={campo}>
          <span style={rotulo}>B2 (m)</span>
          <CampoMetros
            valor={valores.troncoProfundidad}
            alCambiar={(n) => alCambiar(conTronco(valores, valores.troncoAncho, n))}
          />
        </label>
      </div>
      {/* En cuña (pedido del usuario, 29/12/2026): la medida de arriba, donde
          apoya la viga. Vacío, igual que abajo. */}
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>
            B1 arriba (m) <span style={{ color: "#888", fontWeight: 400 }}>opcional</span>
          </span>
          <CampoMetros
            valor={valores.troncoAnchoArriba}
            vacio={String(valores.troncoAncho).replace(".", ",")}
            alCambiar={(n) => alCambiar({ troncoAnchoArriba: n })}
            alVaciar={() => alCambiar({ troncoAnchoArriba: null })}
          />
        </label>
        <label style={campo}>
          <span style={rotulo}>
            B2 arriba (m) <span style={{ color: "#888", fontWeight: 400 }}>opcional</span>
          </span>
          <CampoMetros
            valor={valores.troncoProfundidadArriba}
            vacio={String(valores.troncoProfundidad).replace(".", ",")}
            alCambiar={(n) => alCambiar({ troncoProfundidadArriba: n })}
            alVaciar={() => alCambiar({ troncoProfundidadArriba: null })}
          />
        </label>
      </div>
      {/* Hasta dónde llega, desde el piso terminado de la planta (pedido del
          usuario, 30/12/2026). Vacío sigue saliendo solo, y se lee en el
          campo. */}
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>Llega hasta (m)</span>
          <CampoNivel
            etiqueta="Hasta dónde llega el tronco, desde el NPT de la planta"
            valor={valores.troncoNivel}
            vacio={calculo ? formatNivel(calculo.troncoHasta) : undefined}
            alCambiar={(troncoNivel) => alCambiar({ troncoNivel })}
          />
        </label>
        {calculo && (
          <p style={{ ...nota, alignSelf: "end", paddingBottom: "10px" }}>
            Sube {enCentimetros(calculo.alturaDeTronco)} cm.
          </p>
        )}
      </div>
      <p style={nota}>
        Desde el piso terminado de esta planta
        {cotaDePlanta !== null ? ` (${formatNivel(cotaDePlanta)} en la obra)` : ""}, que es el fondo de la base.
        Vacío: hasta el fondo de la viga que pasa por encima, de esta planta o de la de arriba; sin viga, hasta
        donde arranca la estructura de arriba.
      </p>
      {calculo && cotaDePlanta !== null && (
        <Renglon nombre="En la obra, fondo a tronco">
          {formatNivel(cotaDePlanta)} a {formatNivel(cotaDePlanta + calculo.troncoHasta)}
        </Renglon>
      )}
      <label style={campo}>
        <span style={rotulo}>Tarea del cómputo</span>
        <SelectorDeTipoDeMuro
          valor={valores.tarea}
          tipos={tareasDeHormigon}
          alCambiar={(tarea) => alCambiar({ tarea })}
          primero={["Estructuras"]}
          vacio="Sin tarea: no se pasa"
        />
      </label>

      {/* Como el resto del panel: el espesor en media columna, con su
          aclaración al lado, y la tarea a todo el ancho, como la de la base
          (pedido del usuario, 29/12/2026: "eso se debería ver prolijo"; el
          rótulo largo partía en dos renglones y la tarea se cortaba). */}
      <h4 style={subtitulo}>Hormigón de limpieza</h4>
      <div style={dosCampos}>
        <label style={campo}>
          <span style={rotulo}>Espesor (m)</span>
          <CampoMetros valor={valores.limpieza} desdeCero alCambiar={(limpieza) => alCambiar({ limpieza })} />
        </label>
        <p style={{ ...nota, alignSelf: "end", paddingBottom: "10px" }}>Con 0, sin limpieza.</p>
      </div>
      <label style={campo}>
        <span style={rotulo}>Tarea del cómputo (m³ o m²)</span>
        <SelectorDeTipoDeMuro
          valor={valores.tareaLimpieza}
          tipos={tareasDeLimpieza}
          alCambiar={(tareaLimpieza) => alCambiar({ tareaLimpieza })}
          primero={["Estructuras"]}
          vacio="Sin tarea: no se pasa"
        />
      </label>

      {calculo && (
        <Medidas
          valores={[
            { valor: formatM3(calculo.hormigon), nombre: "de hormigón" },
            { valor: formatM3(calculo.hormigonLimpieza), nombre: "de limpieza" },
            { valor: formatM2(calculo.superficie), nombre: "en planta" },
          ]}
        />
      )}
      {calculo?.avisos.map((a) => (
        <p key={a} style={alerta}>
          {a}
        </p>
      ))}
    </>
  );
}

/**
 * El esquema de la base en su panel (pedido del usuario, 29/12/2026: "un
 * gráfico de la base indicando qué es lo que se configura para entender más
 * rápido"): arriba la planta, con A1, A2, el tronco y las cotas del eje a cada
 * borde; abajo el corte, con la limpieza, el talón, la pirámide, el tronco y
 * la viga de fundación. Se dibuja **con las medidas de la base**, a escala: la
 * columna corrida o el tronco al ras de la medianera se ven como quedaron.
 * Las letras son las de los campos.
 */
function EsquemaDeBase({ valores, calculo }: { valores: MoldeDeBase; calculo: CalculoDeBase | null }) {
  const c = calculo?.cotas ?? cotasDe(valores);
  const a1 = c.izquierda + c.derecha;
  const a2 = c.arriba + c.abajo;
  const b1 = valores.troncoAncho;
  const b2 = valores.troncoProfundidad;
  const D = Math.max(valores.altura, 0.01);
  const T = Math.min(Math.max(valores.talon, 0), D);
  const cm = enCentimetros;

  const ANCHO = 280;
  const linea = "#475569";
  const cota = ESQUEMA_COTA;
  const texto = { fontSize: 10, fill: "#334155" } as const;

  // ---- Planta: lo ancho en A1, lo alto en A2, a la misma escala.
  const ep = Math.min(170 / a1, 100 / a2);
  const pw = a1 * ep;
  const ph = a2 * ep;
  const px = (ANCHO - pw) / 2;
  const py = 26;
  const ex = px + c.izquierda * ep;
  const ey = py + c.arriba * ep;
  const tronco = { x: ex - (b1 / 2) * ep, y: ey - (b2 / 2) * ep, w: b1 * ep, h: b2 * ep };
  // En cuña, el tronco de arriba: más chico, pegado a la medianera si la hay.
  const sup = troncoDeArriba(valores);
  const troncoSup = { x: ex + sup.u0 * ep, y: ey + sup.v0 * ep, w: sup.ancho * ep, h: sup.profundidad * ep };
  const altoPlanta = py + ph + 30;

  // ---- Corte por el eje, en el sentido de A1: la misma escala a lo ancho;
  // a lo alto, D entra en 60 px. El tronco y la viga, de un alto fijo: suben
  // hasta donde diga la viga, que no entra a escala.
  const ev = 60 / D;
  const base0 = altoPlanta + 128; // el nivel de fundación
  const zT = base0 - T * ev;
  const zD = base0 - D * ev;
  const altoTronco = 22;
  const tx0 = ex - (b1 / 2) * ep;
  const tx1 = ex + (b1 / 2) * ep;
  const ux0 = ex + sup.u0 * ep;
  const ux1 = ex + sup.u1 * ep;
  const limpieza = valores.limpieza > 0 ? 6 : 0;
  const alto = base0 + limpieza + 20;

  /** Una cota horizontal entre dos x, a la altura y, con su texto arriba. */
  const horizontal = (x0: number, x1: number, y: number, rotulo: string, abajo = false) =>
    x1 - x0 > 0.5 && (
      <g>
        <line x1={x0} y1={y} x2={x1} y2={y} stroke={cota} strokeWidth={0.8} />
        <line x1={x0} y1={y - 3} x2={x0} y2={y + 3} stroke={cota} strokeWidth={0.8} />
        <line x1={x1} y1={y - 3} x2={x1} y2={y + 3} stroke={cota} strokeWidth={0.8} />
        <text x={(x0 + x1) / 2} y={abajo ? y + 11 : y - 3} textAnchor="middle" {...texto}>
          {rotulo}
        </text>
      </g>
    );
  /** Una cota vertical entre dos y, en la x, con su texto a un costado. */
  const vertical = (y0: number, y1: number, x: number, rotulo: string, aLaDerecha = false) =>
    y1 - y0 > 0.5 && (
      <g>
        <line x1={x} y1={y0} x2={x} y2={y1} stroke={cota} strokeWidth={0.8} />
        <line x1={x - 3} y1={y0} x2={x + 3} y2={y0} stroke={cota} strokeWidth={0.8} />
        <line x1={x - 3} y1={y1} x2={x + 3} y2={y1} stroke={cota} strokeWidth={0.8} />
        <text
          x={aLaDerecha ? x + 4 : x - 4}
          y={(y0 + y1) / 2 + 3}
          textAnchor={aLaDerecha ? "start" : "end"}
          {...texto}
        >
          {rotulo}
        </text>
      </g>
    );

  return (
    <svg
      viewBox={`0 0 ${ANCHO} ${alto}`}
      width="100%"
      role="img"
      aria-label="Esquema de la base: planta y corte con sus medidas"
      style={{ display: "block", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6 }}
    >
      <defs>
        <pattern id="rayado-del-esquema" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke={HORMIGON} strokeWidth="1" />
        </pattern>
      </defs>

      <text x={8} y={13} {...texto} fontWeight={700}>
        Planta
      </text>
      {/* Del eje a cada borde, arriba y a la izquierda. */}
      {horizontal(px, ex, py - 6, cm(c.izquierda))}
      {horizontal(ex, px + pw, py - 6, cm(c.derecha))}
      {vertical(py, ey, px - 6, cm(c.arriba))}
      {vertical(ey, py + ph, px - 6, cm(c.abajo))}
      <rect x={px} y={py} width={pw} height={ph} fill="#ffffff" stroke={linea} strokeWidth={1.2} />
      {[
        [px, py, tronco.x, tronco.y],
        [px + pw, py, tronco.x + tronco.w, tronco.y],
        [px + pw, py + ph, tronco.x + tronco.w, tronco.y + tronco.h],
        [px, py + ph, tronco.x, tronco.y + tronco.h],
      ].map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={linea} strokeWidth={0.7} />
      ))}
      {sup.enCuna ? (
        <>
          <rect {...{ x: tronco.x, y: tronco.y, width: tronco.w, height: tronco.h }} fill="#ffffff" stroke={HORMIGON} strokeWidth={1} />
          {[
            [tronco.x, tronco.y, troncoSup.x, troncoSup.y],
            [tronco.x + tronco.w, tronco.y, troncoSup.x + troncoSup.w, troncoSup.y],
            [tronco.x + tronco.w, tronco.y + tronco.h, troncoSup.x + troncoSup.w, troncoSup.y + troncoSup.h],
            [tronco.x, tronco.y + tronco.h, troncoSup.x, troncoSup.y + troncoSup.h],
          ].map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={HORMIGON} strokeWidth={0.6} />
          ))}
          <rect {...{ x: troncoSup.x, y: troncoSup.y, width: troncoSup.w, height: troncoSup.h }} fill="url(#rayado-del-esquema)" stroke={HORMIGON} strokeWidth={1} />
        </>
      ) : (
        <rect {...{ x: tronco.x, y: tronco.y, width: tronco.w, height: tronco.h }} fill="url(#rayado-del-esquema)" stroke={HORMIGON} strokeWidth={1} />
      )}
      <path d={`M${ex - 5} ${ey}h10M${ex} ${ey - 5}v10`} stroke={ACENTO} strokeWidth={1} />
      {/* A1 abajo, A2 a la derecha, el tronco al lado del suyo. */}
      {horizontal(px, px + pw, py + ph + 8, `A1 ${cm(a1)}`, true)}
      {vertical(py, py + ph, px + pw + 6, `A2 ${cm(a2)}`, true)}
      <text x={tronco.x + tronco.w + 3} y={tronco.y - 3} {...texto} fill={HORMIGON}>
        B1×B2 {cm(b1)}×{cm(b2)}
      </text>
      {sup.enCuna && (
        <text x={tronco.x + tronco.w + 3} y={tronco.y + 9} {...texto} fill={HORMIGON}>
          arriba {cm(sup.ancho)}×{cm(sup.profundidad)}
        </text>
      )}

      <text x={8} y={altoPlanta + 8} {...texto} fontWeight={700}>
        Corte
      </text>
      {/* La viga de fundación, cortada, y el tronco que llega a su fondo. */}
      <rect
        x={Math.min(tx0, ux0) - 26}
        y={zD - altoTronco - 14}
        width={Math.max(tx1, ux1) - Math.min(tx0, ux0) + 52}
        height={14}
        fill="none"
        stroke={linea}
        strokeWidth={0.8}
        strokeDasharray="3 2"
      />
      <text x={Math.max(tx1, ux1) + 30} y={zD - altoTronco - 4} {...texto}>
        Viga de fundación
      </text>
      <path
        d={`M${tx0} ${zD}L${ux0} ${zD - altoTronco}H${ux1}L${tx1} ${zD}Z`}
        fill="url(#rayado-del-esquema)"
        stroke={HORMIGON}
        strokeWidth={1}
      />
      {horizontal(ux0, ux1, zD - altoTronco - 18, sup.enCuna ? `B1 arriba ${cm(sup.ancho)}` : `B1 ${cm(b1)}`)}
      <text x={tx1 + 4} y={zD - altoTronco / 2 + 3} {...texto} fill={HORMIGON}>
        {sup.enCuna ? `Tronco, abajo ${cm(b1)}` : "Tronco"}
      </text>
      {/* La pirámide y el talón. */}
      <path
        d={`M${px} ${base0}V${zT}L${tx0} ${zD}H${tx1}L${px + pw} ${zT}V${base0}Z`}
        fill="#ffffff"
        stroke={linea}
        strokeWidth={1.2}
      />
      <line x1={px} y1={zT} x2={px + pw} y2={zT} stroke={linea} strokeWidth={0.5} strokeDasharray="2 2" />
      {vertical(zD, base0, px - 18, `D ${cm(D)}`)}
      {vertical(zT, base0, px - 6, `T ${cm(T)}`)}
      {/* La limpieza, debajo del nivel de fundación. */}
      {limpieza > 0 && (
        <>
          <rect x={px - 4} y={base0} width={pw + 8} height={limpieza} fill="#e7e5e4" stroke="#a8a29e" strokeWidth={0.6} />
          <text x={px + pw + 8} y={base0 + limpieza + 2} {...texto}>
            Limpieza {cm(valores.limpieza)}
          </text>
        </>
      )}
      <line x1={8} y1={base0} x2={px + pw + 30} y2={base0} stroke={ACENTO} strokeWidth={0.6} strokeDasharray="4 2" />
      <text x={8} y={base0 + limpieza + 12} {...texto} fill={ACENTO}>
        Nivel de fundación
      </text>
    </svg>
  );
}

const ESQUEMA_COTA = "#64748b";

/**
 * Una base en planta, como en la planilla del plano: el contorno, las aristas
 * de la pirámide de cada esquina a la del tronco, el tronco rayado, el eje de
 * la columna, el rótulo arriba y las cotas del eje a cada borde, del lado que
 * no da a la medianera.
 */
function DibujoDeBase({
  base,
  calculo,
  rotulo: lineas,
  cotas,
  color,
  u,
}: {
  base: Base;
  calculo: CalculoDeBase;
  rotulo: string[] | null;
  cotas: boolean;
  color: string;
  u: number;
}) {
  const { contorno, tronco, troncoArriba, aristasDelTronco, aristas, ras } = calculo;
  const [si, sd, id, ii] = contorno;
  const centro = {
    x: (si.x + sd.x + id.x + ii.x) / 4,
    y: (si.y + sd.y + id.y + ii.y) / 4,
  };
  /** La cota de un borde partida en el pie del eje: un tramo a cada lado. */
  const cotasDeBorde = (a: Punto, b: Punto, textoA: string, textoB: string, clave: string) => {
    const largo = distancia(a, b);
    if (!(largo > 0)) return null;
    const t = ((base.p.x - a.x) * (b.x - a.x) + (base.p.y - a.y) * (b.y - a.y)) / (largo * largo);
    const pie = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    // Del lado de afuera: Cota pone el texto arriba o a la izquierda del
    // tramo con lado 1, así que se mira hacia dónde queda eso.
    let nx = (b.y - a.y) / largo;
    let ny = -(b.x - a.x) / largo;
    if (ny > 0 || (ny === 0 && nx > 0)) {
      nx = -nx;
      ny = -ny;
    }
    const medio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const lado: 1 | -1 = nx * (medio.x - centro.x) + ny * (medio.y - centro.y) > 0 ? 1 : -1;
    return (
      <g key={clave}>
        <Cota a={a} b={pie} u={u} separacion={10 * u} color={color} lado={lado}>
          {textoA}
        </Cota>
        <Cota a={pie} b={b} u={u} separacion={10 * u} color={color} lado={lado}>
          {textoB}
        </Cota>
      </g>
    );
  };
  const c = calculo.cotas;
  const conMedida = (m: number) => enCentimetros(m);
  const arriba = Math.min(...contorno.map((p) => p.y));
  const abajo = Math.max(...contorno.map((p) => p.y));
  const izquierda = Math.min(...contorno.map((p) => p.x));
  const renglon = 11 * u;
  // El rótulo va arriba y las cotas abajo; en la de medianera de abajo, al
  // revés, como en la planilla: las cotas no caen sobre la medianera.
  const rotuloAbajo = ras.includes("abajo");
  return (
    <g style={{ pointerEvents: "none" }}>
      <polygon points={enPuntos(contorno)} fill="#ffffff" fillOpacity={0.85} stroke={color} strokeWidth={1.4 * u} />
      {aristas.map(([p, q], i) => (
        <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={color} strokeWidth={0.8 * u} />
      ))}
      <polygon points={enPuntos(tronco)} fill="#ffffff" />
      {/* En cuña, el tronco de abajo en línea, sus aristas y el de arriba —donde
          apoya la columna— rayado. */}
      {aristasDelTronco.length > 0 && (
        <>
          <polygon points={enPuntos(tronco)} fill="none" stroke={color} strokeWidth={1 * u} />
          {aristasDelTronco.map(([p, q], i) => (
            <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={color} strokeWidth={0.7 * u} />
          ))}
        </>
      )}
      <polygon points={enPuntos(troncoArriba)} fill="url(#rayado-de-hormigon)" stroke={color} strokeWidth={1.2 * u} />
      <path
        d={`M${base.p.x - 5 * u} ${base.p.y}h${10 * u}M${base.p.x} ${base.p.y - 5 * u}v${10 * u}`}
        stroke={color}
        strokeWidth={0.8 * u}
      />
      {cotas && (
        <>
          {ras.includes("abajo")
            ? cotasDeBorde(si, sd, conMedida(c.izquierda), conMedida(c.derecha), "h")
            : cotasDeBorde(ii, id, conMedida(c.izquierda), conMedida(c.derecha), "h")}
          {ras.includes("derecha")
            ? cotasDeBorde(si, ii, conMedida(c.arriba), conMedida(c.abajo), "v")
            : cotasDeBorde(sd, id, conMedida(c.arriba), conMedida(c.abajo), "v")}
        </>
      )}
      {lineas && (
        <text
          x={izquierda}
          y={rotuloAbajo ? abajo + 6 * u + 9 * u : arriba - (lineas.length - 1) * renglon - 6 * u}
          fontSize={9 * u}
          fill={color}
          stroke="#ffffff"
          strokeWidth={3 * u}
          paintOrder="stroke"
        >
          {lineas.map((l, i) => (
            <tspan key={i} x={izquierda} dy={i === 0 ? 0 : renglon} fontWeight={i === 0 ? 700 : 400}>
              {l}
            </tspan>
          ))}
        </text>
      )}
    </g>
  );
}

/** Las hojas de una puerta o un portón de herrería: la hoja abierta y su barrido. */
function HojasDeHerreria({ hojas, color, u }: { hojas: HojaEnPlanta[]; color: string; u: number }) {
  return (
    <>
      {hojas.map((h, i) => (
        <g key={i}>
          <path
            d={`M ${h.punta.x} ${h.punta.y} A ${h.radio} ${h.radio} 0 0 ${h.barrido} ${h.cierre.x} ${h.cierre.y} L ${h.gozne.x} ${h.gozne.y} Z`}
            fill={color}
            fillOpacity={0.06}
          />
          <path
            d={`M ${h.punta.x} ${h.punta.y} A ${h.radio} ${h.radio} 0 0 ${h.barrido} ${h.cierre.x} ${h.cierre.y}`}
            fill="none"
            stroke={color}
            strokeWidth={1 * u}
            strokeDasharray={`${4 * u} ${3 * u}`}
          />
          <line x1={h.gozne.x} y1={h.gozne.y} x2={h.punta.x} y2={h.punta.y} stroke={color} strokeWidth={2 * u} />
        </g>
      ))}
    </>
  );
}

function pistaDe(
  herramienta: Herramienta,
  modo: Modo,
  puntos: number,
  reglaMarcada: boolean,
  copiado: boolean,
  capaAMano = false
) {
  switch (herramienta) {
    case "capa":
      if (!capaAMano) return "Clic adentro de un ambiente: la capa va por todo su perímetro. Afuera, por las caras de afuera.";
      return puntos === 0
        ? "Clic sobre la cara de un muro donde empieza la capa."
        : "Clic en cada punto, sobre las caras. Doble clic o Enter para terminar.";
    case "cajon":
      return puntos < 3
        ? "Clic en cada esquina del cajón: su fondo y sus frentes, los lados que no van contra un muro."
        : "Para cerrarlo, clic en la primera esquina o Enter.";
    case "superficie":
      return puntos < 3
        ? "Clic en cada esquina de lo que se vende."
        : "Para cerrarla, clic en la primera esquina o Enter.";
    case "construccion":
      return puntos < 3
        ? "Clic en cada esquina de lo que se construye."
        : "Para cerrarla, clic en la primera esquina o Enter.";
    case "lote":
      return puntos < 3
        ? "Clic en cada esquina del terreno."
        : "Para cerrarlo, clic en la primera esquina o Enter.";
    case "banquina":
      return puntos < 3
        ? "Clic en cada esquina de la banquina: lo de arriba y sus frentes, los lados que no van contra un muro."
        : "Para cerrarla, clic en la primera esquina o Enter.";
    case "pegar":
      return "Clic donde va la copia: se pega a las esquinas y a las guías. Esc para terminar.";
    case "espejo":
      // Con 2 y 3, entre dos puntos: el eje es el medio entre los dos.
      if (puntos === 2) return "Clic en el punto de lo elegido que se lleva.";
      if (puntos === 3) return "Clic donde tiene que caer: el eje queda en el medio.";
      return puntos === 0 ? "Clic en un punto de la línea del espejo." : "Clic en el otro punto de la línea.";
    case "copiar":
      return copiado
        ? "Clic en cada uno que va igual. Esc para tomar otro."
        : "Clic en un muro, una abertura o un ambiente para tomar sus propiedades.";
    case "repetir":
      return copiado
        ? "Clic donde va la siguiente: se pega a las esquinas. Esc para tomar otra."
        : "Clic en una superficie para tomar su unidad entera.";
    case "boca":
      return "Clic sobre la cara del muro donde va la caja. Con Seleccionar se desliza a lo largo del muro y pasa de cara.";
    case "centro":
      return "Clic en el techo del ambiente donde va el centro: se pega a las esquinas y las guías.";
    case "debiles":
      return "Clic sobre la cara del muro donde va; la campanilla, también en el cielorraso.";
    case "tablero":
      return "Clic sobre la cara del muro donde va el tablero.";
    case "seleccionar":
      if (modo === "venta") {
        return "Clic en una superficie para verla y corregirla. Doble clic en un lado le suma un punto. Supr borra.";
      }
      if (modo === "electricidad") {
        return "Clic en una boca para verla y moverla: la caja se desliza por su muro, el centro va adonde lo lleves. Supr borra.";
      }
      return modo === "estructura"
        ? "Clic en una columna, una viga, una losa o una escalera para verla y moverla. La punta de una viga se estira derecha; lejos de su línea, gira. Doble clic en un lado de una losa le suma un punto. Supr borra."
        : "Clic en algo para verlo y moverlo. La punta de un muro se estira derecha; lejos de su línea, gira. Doble clic parte un muro o suma un punto a un ambiente. Un rectángulo o Shift+clic eligen varios. Supr borra.";
    case "esquina":
      return modo === "estructura"
        ? "Clic en una viga y después en la otra: se alargan o se recortan hasta unirse en escuadra."
        : "Clic en un muro y después en el otro: se alargan o se recortan hasta unirse en escuadra.";
    case "cortar":
      return "Pasá por un muro: el corte se engancha en las caras de los muros que llegan. Clic parte el muro.";
    case "columna":
      return "Clic donde va la columna: se pega a las esquinas y las caras de los muros por el punto del que se agarra.";
    case "viga":
      return puntos === 0
        ? "Clic donde empieza la viga."
        : "Clic donde termina: la siguiente arranca ahí. Doble clic o Esc para cortar.";
    case "losa":
      return puntos < 3
        ? "Clic en cada esquina de la losa."
        : "Para cerrarla, clic en la primera esquina o Enter.";
    case "mover":
      return "Arrastrá para mover el plano. La rueda acerca y aleja en cualquier herramienta.";
    case "guia":
      return "Clic en el mismo lugar del edificio que en las otras plantas: una esquina de medianera o el eje de una columna. Se pega a las esquinas.";
    case "escala":
      if (reglaMarcada) return "Escribí a la derecha cuántos metros hay entre los dos puntos.";
      return puntos === 0
        ? "Clic en un extremo de la regla o de una cota conocida del plano."
        : "Clic en el otro extremo.";
    case "muro":
      return puntos === 0
        ? "Clic donde empieza el muro, por su eje."
        : "Clic donde termina: el siguiente arranca ahí. Doble clic o Esc para cortar.";
    case "ambiente":
      return puntos < 3
        ? "Clic en cada esquina del ambiente."
        : "Para cerrarlo, clic en la primera esquina o Enter.";
    case "enderezar":
      return puntos === 0
        ? "Clic en un punto de una línea que tendría que ser derecha: una medianera, el frente. Esc para cancelar."
        : "Clic en otro punto de la misma línea, lo más lejos que se pueda: el plano gira lo justo para dejarla derecha.";
    case "medir":
      return puntos === 0
        ? "Clic en dos puntos para ver cuánto hay entre ellos. No se guarda."
        : "Clic en el otro punto. Sin la escuadra se puede medir en diagonal.";
    case "abertura":
      return "Clic sobre un muro, del lado hacia donde abre. Con Seleccionar se desliza a lo largo del muro.";
    case "herreria":
      return puntos === 0
        ? "Baranda: clic en cada punto. Puerta o portón: clic sobre una baranda, del lado hacia donde abre."
        : "Clic donde termina: el siguiente arranca ahí. Doble clic o Esc para cortar.";
    case "base":
      return "Clic en el eje de la columna. La base se pega por sus bordes a los muros, las guías y las otras bases.";
    case "escalera":
      return puntos === 0
        ? "Clic en el medio del primer escalón, donde se arranca a subir."
        : "Clic hacia donde sube. Con A escuadra va derecha. Esc para soltarla.";
  }
}

// ---- Estilos ----------------------------------------------------------------

const ACENTO = "#e8590c";
/** El campo que aparece sobre la cota del muro para escribirle el largo. */
const campoDeCota = {
  width: "100%",
  height: "100%",
  boxSizing: "border-box" as const,
  border: `1.5px solid ${ACENTO}`,
  borderRadius: 12,
  padding: "0 6px",
  fontSize: 13,
  fontWeight: 700,
  textAlign: "center" as const,
  background: "#ffffff",
  color: ACENTO,
  outline: "none",
};
const AZUL = "#1d4ed8";
/** El del punto guía: verde, que no es nada de lo que se dibuja. */
const GUIA = "#047857";
/** El de la planta superpuesta al calcar: magenta, que no se confunda con lo
 *  dibujado en ésta. */
const CALCO = "#c026d3";
/** Hasta dónde, en píxeles de pantalla, un clic agarra la mira del calco. */
const RADIO_DE_LA_MIRA = 18;
/** El de la buña: una línea del cielorraso, que no es ni muro ni ambiente. */
const BUNA = "#a16207";
/** El de la banquina: ladrillo apagado, que no se confunda con lo elegido. */
const BANQUINA = "#8c4a3c";
/** El de la herrería: el gris azulado del hierro. */
const HERRERIA = "#3d5a73";
/** El de los lados revestidos de una banquina: el gris azulado del
 *  porcelanato, como en el 3D. */
const REVESTIMIENTO_DE_BANQUINA = "#4f7391";
/** El color de lo que se mide y no queda: distinto de todo lo que se guarda. */
const VIOLETA = "#7c3aed";
/** El de las guías: finito y frío, para que no se confunda con el trazo. */
const CELESTE = "#0891b2";
/** El de las líneas auxiliares: rosa, trazo y punto como las de AutoCAD. */
const AUXILIAR = "#db2777";
/** El del hormigón: toda la estructura va de un color que no usa nada más. */
const HORMIGON = "#3730a3";
/** El de las caras de hormigón visto: van con fenólico. */
const VISTO = "#0d9488";
/** Lo que queda por debajo del plano de corte: se ve, en gris claro. */
const GRIS_BAJO_EL_CORTE = "#b4b4b4";
const FONDO_BAJO_EL_CORTE = "#ececec";
/** El de lo metálico: un gris acero, para no confundirlo con el hormigón. */
const ACERO = "#475569";
const MODOS: { valor: Modo; nombre: string }[] = [
  { valor: "arquitectura", nombre: "Arquitectura" },
  { valor: "estructura", nombre: "Estructura" },
  { valor: "electricidad", nombre: "Electricidad" },
  { valor: "venta", nombre: "Superficies" },
];

/** El color de cada tipo de superficie de venta: el mismo en el 3D. */
const COLOR_DE_SUPERFICIE: Record<TipoDeSuperficie, string> = {
  cubierta: "#2563eb",
  semicubierta: "#0d9488",
  descubierta: "#ca8a04",
};
/** El color de una superficie: la de venta, el de su tipo; las otras, el de su clase. */
function colorDeSuperficie(s: Pick<Superficie, "clase" | "tipo">): string {
  return s.clase === "obra" ? COLOR_DE_OBRA : s.clase === "lote" ? COLOR_DEL_LOTE : COLOR_DE_SUPERFICIE[s.tipo];
}

/** Cómo se llama una superficie sin nombre. */
function nombreDeSuperficie(s: Pick<Superficie, "clase" | "tipo">): string {
  if (s.clase === "lote") return "Lote";
  if (s.clase === "obra") return `Construcción ${NOMBRE_DE_TIPO[s.tipo].toLowerCase()}`;
  return NOMBRE_DE_TIPO[s.tipo];
}

/** En qué orden se apilan en el plano: el lote abajo, la venta arriba. */
const ORDEN_DE_CLASE: Record<ClaseDeSuperficie, number> = { lote: 0, obra: 1, venta: 2 };

/** Parada, el largo va de arriba a abajo en el plano; acostada, de costado. */
const SENTIDOS_DE_COCHERA = [
  { valor: "parada" as const, nombre: "Parada (2,5 × 5)" },
  { valor: "acostada" as const, nombre: "Acostada (5 × 2,5)" },
];

/** El nombre, en la barra de estado, de las herramientas que no están en la
 *  caja: se llega a ellas desde lo elegido. */
const NOMBRE_SUELTO: Partial<Record<Herramienta, string>> = {
  pegar: "Copiar lo elegido",
  espejo: "Espejar",
  enderezar: "Enderezar",
};

/** Cómo sale la unidad repetida: igual, o espejada para la de enfrente. */
const SENTIDOS_DE_COPIA = [
  { valor: "igual" as const, nombre: "Igual" },
  { valor: "espejada" as const, nombre: "Espejada" },
];

/** Cuartos de vuelta de la unidad repetida. */
const GIROS_DE_COPIA = [
  { valor: "0" as const, nombre: "0°" },
  { valor: "1" as const, nombre: "90°" },
  { valor: "2" as const, nombre: "180°" },
  { valor: "3" as const, nombre: "270°" },
];

const NOMBRE_DE_TIPO = Object.fromEntries(TIPOS_DE_SUPERFICIE.map((t) => [t.valor, t.nombre])) as Record<
  TipoDeSuperficie,
  string
>;
const formatPorcentaje = (n: number) =>
  `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(n)} %`;
const COLOR_ABERTURA: Record<TipoAbertura, string> = {
  puerta: "#b45309",
  ventana: "#0e7490",
};
const NOMBRE_TIPO: Record<TipoAbertura, string> = { puerta: "Puerta", ventana: "Ventana" };
const MANO_CORTA: Record<Mano, string> = { derecha: "der.", izquierda: "izq." };
/**
 * Las cuatro esquinas de una abertura: de qué jamba (a lo largo del muro) y
 * de qué cara (a lo ancho).
 */
const ESQUINAS_DE_ABERTURA: [1 | -1, 1 | -1][] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
/** A cuántos píxeles de pantalla de un muro se puede soltar una abertura. */
const ALCANCE_ABERTURA = 24;
const PALETA_DE_CAPAS = [
  "#dc2626",
  "#16a34a",
  "#2563eb",
  "#d97706",
  "#9333ea",
  "#0891b2",
  "#be185d",
  "#65a30d",
  "#ea580c",
  "#4f46e5",
];
const COLORES = ["#2563eb", "#059669", "#d97706", "#7c3aed", "#db2777", "#0891b2"];
/** Los rellenos de los ambientes: pasteles, uno por cada color de arriba. */
const PASTELES = ["#dbe6f8", "#d7efe3", "#f8e8d2", "#e6defa", "#f9dde9", "#d5eef2"];

/**
 * La mesa de trabajo (lib/mesa-tecnica.ts): las barras de título y de
 * información arriba; debajo, las herramientas, el plano y el panel; y la
 * barra de estado al pie. **Mide el alto de la ventana**: todo se ve a la vez
 * y la página no se corre. Lo único que puede tener barra propia es el
 * contenido del panel, cuando una ficha es más larga que la ventana.
 */
const marco = mesa.marcoDeMesa;

/** Las casillas de la mesa, en el azul de lo activo. */
const casillaAzul = { margin: 0, accentColor: mesa.MESA.acento };

/** La herramienta elegida, al principio de la barra de estado. */
const herramientaEnEstado = {
  flex: "0 0 auto",
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontWeight: 600,
  color: mesa.MESA.acentoOscuro,
};

/**
 * El rótulo de una superficie de venta, del tamaño de la superficie: la unidad
 * arriba y, abajo, qué es y lo que mide; en una franja baja (un balcón), todo
 * en un renglón. La letra se achica hasta caber en el ancho, y si igual no
 * cabe se deja lo que mide: antes los rótulos de dos balcones vecinos se
 * pisaban. El 100 % no se escribe: es lo de siempre, y el panel lo dice.
 *
 * Los tamaños van en píxeles de pantalla: el que dibuja los multiplica por `u`.
 */
function rotuloDeSuperficie(
  s: Superficie,
  medida: { area: string; porcentaje: string } | null,
  u: number
): { lineas: { texto: string; tamano: number; fuerte: boolean }[] } {
  const xs = s.puntos.map((p) => p.x);
  const ys = s.puntos.map((p) => p.y);
  const ancho = (Math.max(...xs) - Math.min(...xs)) / u;
  const alto = (Math.max(...ys) - Math.min(...ys)) / u;
  const unidad = s.unidad.trim();
  const que = s.nombre || nombreDeSuperficie(s);
  // "Cochera 3", y no "Cochera 3 · Cochera".
  const repetido = unidad !== "" && s.nombre !== "" && claveDeUnidad(unidad).startsWith(claveDeUnidad(s.nombre));
  const titulo = unidad || que;
  const subtitulo = unidad && !repetido ? que : "";
  const mide = medida ? [medida.area, medida.porcentaje.startsWith("100 ") ? "" : medida.porcentaje].filter(Boolean).join(" · ") : "";
  /** La letra más grande, hasta `tope`, con la que el texto entra en el ancho. */
  const cabe = (texto: string, tope: number) => Math.min(tope, (ancho * 0.9) / Math.max(1, texto.length * 0.56));
  const MINIMA = 7.5;

  if (alto >= 34 && ancho >= 56) {
    let abajo = [subtitulo, mide].filter(Boolean).join(" · ");
    if (cabe(abajo, 10.5) < MINIMA) abajo = mide;
    const lineas = [{ texto: titulo, tamano: Math.max(MINIMA, cabe(titulo, 12)), fuerte: true }];
    if (abajo) lineas.push({ texto: abajo, tamano: Math.max(MINIMA, cabe(abajo, 10.5)), fuerte: false });
    return { lineas };
  }
  // Una franja: un solo renglón, de lo más completo a lo más corto que entre.
  const opciones = [[titulo, subtitulo, mide], [titulo, mide], [mide || titulo]].map((o) => o.filter(Boolean).join(" · "));
  const tope = Math.min(10.5, Math.max(MINIMA, alto * 0.75));
  const texto = opciones.find((o) => cabe(o, tope) >= MINIMA) ?? opciones[opciones.length - 1];
  return { lineas: [{ texto, tamano: Math.max(6, cabe(texto, tope)), fuerte: true }] };
}

/** El 3D en la pestaña de las vistas: el mismo cubo que en la barra lateral. */
function IconoEdificio() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 1.8 14 5v6l-6 3.2L2 11V5z" />
      <path d="M2 5l6 3.2L14 5M8 8.2v6" />
    </svg>
  );
}

/** Un campo que muestra un dato que sale de otro lado y no se escribe. */
const campoQuieto = {
  ...ui.input,
  background: "#f5f5f5",
  color: "#777777",
};

const cuerpo = {
  flex: "1 1 auto",
  minHeight: 0,
  display: "grid",
  // El panel tiene ancho fijo y el plano se queda con lo que sobra: en una
  // ventana angosta se achica el plano, no se corta el panel.
  gridTemplateColumns: "168px minmax(0, 1fr) 320px",
  gap: 0,
};

/** La caja de herramientas, a la izquierda del plano: una paleta fija. */
const herramientas = {
  ...mesa.paleta,
  padding: "0 8px 8px",
  gap: "2px",
  borderRight: `1px solid ${mesa.MESA.linea}`,
  // Con muchas herramientas en una ventana baja, se corre ella y no la página.
  overflowY: "auto" as const,
};

const botonHerramienta = {
  background: "#ffffff",
  color: "#111111",
  border: "1px solid #dcdcdc",
  borderRadius: "999px",
  padding: "8px 14px",
  fontSize: "13px",
  cursor: "pointer",
};

/** El dibujo de la columna a la izquierda y sus tres medidas a la derecha. */
const giroConBoton = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "6px",
};

const botonDeGiro = {
  background: "#ffffff",
  color: "#111111",
  border: "1px solid #dcdcdc",
  borderRadius: "10px",
  padding: "0 8px",
  fontSize: "12px",
  cursor: "pointer",
};

/** La columna en chico, con sus cinco puntos de agarre encima. */
const cajaDeAnclas = {
  position: "relative" as const,
  width: "56px",
  height: "56px",
  margin: "8px",
  background: "#e0e7ff",
  border: `2px solid ${HORMIGON}`,
};

const puntoDeAnclaje = {
  position: "absolute" as const,
  width: "16px",
  height: "16px",
  padding: 0,
  borderRadius: "999px",
  background: "#ffffff",
  border: `2px solid ${HORMIGON}`,
  cursor: "pointer",
  transform: "translate(-50%, -50%)",
};

const puntoDeAnclajeElegido = {
  background: ACENTO,
  border: `2px solid ${ACENTO}`,
};

const LUGAR_DE_ANCLA: Record<Ancla, { left: string; top: string }> = {
  si: { left: "0%", top: "0%" },
  sd: { left: "100%", top: "0%" },
  centro: { left: "50%", top: "50%" },
  ii: { left: "0%", top: "100%" },
  id: { left: "100%", top: "100%" },
};

const cajaLienzo = {
  position: "relative" as const,
  minWidth: 0,
  minHeight: 0,
  background: mesa.MESA.mesa,
  overflow: "hidden" as const,
  outline: "none",
};

/** La manija de un borde del plano de donde se sacan las líneas auxiliares. */
const manijaDeAuxiliar = {
  position: "absolute" as const,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#ffffff",
  border: "1px solid #d4d4d4",
  borderRadius: "4px",
  boxShadow: "0 1px 2px rgba(0, 0, 0, 0.08)",
  touchAction: "none" as const,
  zIndex: 1,
};

/** Los marcos que se ofrecen: los de los tabiques de todos los días. */
const MARCOS = [0.08, 0.1, 0.12, 0.15, 0.18, 0.2];

/**
 * El marco de una puerta: el del muro, uno de la lista o uno escrito. "Otro"
 * abre el campo para escribirlo.
 */
function SelectorDeMarco({
  valor,
  alCambiar,
}: {
  valor: number | null;
  alCambiar: (marco: number | null) => void;
}) {
  const deLaLista = valor !== null && MARCOS.some((m) => Math.abs(m - valor) < 1e-6);
  const [otro, setOtro] = useState(valor !== null && !deLaLista);
  const elegido = otro ? "otro" : valor === null ? "muro" : String(valor);
  return (
    <div style={{ display: "grid", gap: "6px" }}>
      <select
        value={elegido}
        onChange={(e) => {
          const v = e.target.value;
          setOtro(v === "otro");
          if (v === "muro") alCambiar(null);
          else if (v !== "otro") alCambiar(Number(v));
        }}
        style={ui.input}
      >
        <option value="muro">El del muro</option>
        {MARCOS.map((m) => (
          <option key={m} value={String(m)}>
            {formatEspesor(m)}
          </option>
        ))}
        <option value="otro">Otro</option>
      </select>
      {otro && (
        <CampoNumero
          valor={valor}
          unidad="cm"
          factor={100}
          paso={0.5}
          vacio="de cara a cara"
          alCambiar={(m) => alCambiar(m && m > 0 ? m : null)}
        />
      )}
    </div>
  );
}

/** En la lista de tipologías, la opción de crear una: no choca con un nombre. */
const NUEVO_TIPO = "\u0000nuevo";

/** Lo que se ve del plano: se abre debajo del botón Capas, sobre el plano. */
const menuDeCapas = {
  position: "absolute" as const,
  top: "34px",
  right: 0,
  display: "grid",
  gap: "8px",
  padding: "10px 12px",
  background: "#ffffff",
  border: `1px solid ${mesa.MESA.linea}`,
  borderRadius: "6px",
  boxShadow: "0 8px 20px rgba(28, 32, 38, 0.12)",
  whiteSpace: "nowrap" as const,
  zIndex: 30,
};

const ayuda = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "12px",
  color: mesa.MESA.tinta3,
  cursor: "pointer",
};

/** El panel de la derecha: una paleta fija, como la caja de herramientas. */
const panel = {
  ...mesa.paleta,
  borderLeft: `1px solid ${mesa.MESA.linea}`,
};

/** Lo de una solapa. Es lo único del editor que puede correrse: una ficha con
 *  muchas capas no entra en una ventana baja. */
const contenidoDeSolapa = {
  flex: "1 1 auto",
  minHeight: 0,
  overflowY: "auto" as const,
  display: "flex",
  flexDirection: "column" as const,
  gap: "20px",
  padding: "16px",
};

/** La solapa que no se está mirando: sigue montada, para no perder lo que se
 *  estaba escribiendo en sus campos, pero no se ve. */
const oculto = { display: "none" };

const bloque = {
  display: "grid",
  // Con `minmax(0, …)` y no la columna automática: un renglón con un nombre
  // largo estiraba la columna más allá del panel y empujaba la página entera.
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "10px",
};

const tituloBloque = {
  fontSize: "14px",
  fontWeight: 600,
  margin: 0,
};

const grupo = {
  borderTop: "1px solid #eeeeee",
};

const cabezaDeGrupo = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  width: "100%",
  padding: "10px 0 0",
  background: "none",
  border: "none",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "#111111",
  textAlign: "left" as const,
  cursor: "pointer",
};

const tituloDeGrupo = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  minWidth: 0,
  fontWeight: 600,
};

const flechaDeGrupo = {
  flex: "0 0 auto",
  width: "12px",
  fontSize: "11px",
  color: "#888888",
};

const cuerpoDeGrupo = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "8px",
  padding: "10px 0 4px 18px",
};

const subtitulo = {
  fontSize: "11px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  color: "#111111",
  fontWeight: 600,
  margin: "8px 0 0",
};

const campo = {
  display: "grid",
  gap: "6px",
  alignContent: "start" as const,
};

const dosCampos = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "10px",
};

/** Dos cotas con el botón de igualarlas en el medio. */
const paresDeCotas = {
  display: "grid",
  gridTemplateColumns: "1fr auto 1fr",
  gap: "6px",
};

const rotulo = {
  fontSize: "13px",
  color: "#555555",
};

const casilla = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "#333333",
};

const nota = {
  fontSize: "13px",
  color: "#777777",
  lineHeight: 1.5,
  margin: 0,
};

/** La segunda línea de un renglón: un dato que lo aclara, sin número propio. */
const detalleRenglon = {
  fontSize: "12px",
  color: "#8a8a8a",
  margin: "2px 0 0",
};

/** Algo que no cierra y hay que mirar: en rojo, que es el color de lo que falta. */
const alerta = {
  fontSize: "13px",
  color: ui.ROJO,
  lineHeight: 1.5,
  margin: 0,
};

const renglon = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  fontSize: "14px",
  color: "#333333",
};

const renglonFuerte = {
  ...renglon,
  fontWeight: 600,
  color: "#111111",
  borderTop: "1px solid #eeeeee",
  paddingTop: "6px",
};

/** El nombre de un renglón. Si es largo baja a otra línea: cortado con puntos
 *  suspensivos, dos ladrillos distintos se leían igual. */
const nombreRenglon = {
  minWidth: 0,
  overflowWrap: "anywhere" as const,
};

const valorRenglon = {
  whiteSpace: "nowrap" as const,
  fontVariantNumeric: "tabular-nums" as const,
};

/** El cuadradito de color que acompaña el nombre de una capa. */
const muestra = {
  flex: "0 0 auto",
  width: "10px",
  height: "10px",
  borderRadius: "3px",
};

const nombreConMuestra = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  minWidth: 0,
};

const botonQuitar = {
  flex: "0 0 auto",
  background: "none",
  border: "none",
  padding: "0 4px",
  color: "#999999",
  fontSize: "16px",
  lineHeight: 1,
  cursor: "pointer",
};

/** La altura de una capa, en un renglón chico debajo de su nombre. */
const alturaDeCapa = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr) 84px",
  alignItems: "center",
  gap: "8px",
  paddingLeft: "18px",
};

/** Una terminación del ambiente —su piso, su cielorraso— en su propia caja:
 *  lo que hay adentro es de ella y de nada más. */

/** Un panel hecho con las piezas de `PanelPropiedades`: sin espacio entre
 *  secciones, que ya traen su raya y su aire. */
const bloqueDePanel = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)" };

/** Los rubros que van arriba en la tarea de una capa. */
const RUBROS_DE_CAPA = ["Revoques", "Revestimientos", "Pintura", "Aislaciones"];

/** Tarea, espesor y altura de una capa: la nueva y la elegida. */
function CamposDeCapa({
  capa,
  tareas,
  alto,
  alCambiar,
}: {
  capa: Omit<CapaDibujada, "id" | "tramos">;
  tareas: TipoDeMuro[];
  alto: number;
  alCambiar: (cambios: Partial<CapaDibujada>) => void;
}) {
  return (
    <>
      <Fila icono="tarea" nombre="Tarea">
        <SelectorDeTarea
          valor={capa.tarea}
          tareas={tareas}
          primero={RUBROS_DE_CAPA}
          alCambiar={(tarea) => alCambiar({ tarea })}
        />
      </Fila>
      <Fila icono="espesor" nombre="Espesor">
        <CampoNumero
          valor={capa.espesor}
          unidad="cm"
          factor={100}
          paso={0.5}
          alCambiar={(espesor) => alCambiar({ espesor: espesor ?? 0 })}
        />
      </Fila>
      <AlturaDeCapa
        alto={alto}
        cielorraso={null}
        desde={capa.desde}
        hasta={capa.hasta}
        color={capa.tarea ? colorDeCapa(capa.tarea) : "#9a9a9a"}
        alCambiar={alCambiar}
      />
    </>
  );
}

/** El color del núcleo, en la cabecera y en el corte de un muro: el gris
 *  oscuro con que se lo dibuja en la planta, que no se confunde con las capas. */
const LADRILLO = "#55524c";

/** Una pastilla para escribir texto, como las de `PanelPropiedades`. */
const textoEnPastilla = {
  width: "100%",
  boxSizing: "border-box" as const,
  height: "28px",
  border: "none",
  borderRadius: "6px",
  background: "#F3F4F6",
  padding: "0 8px",
  fontSize: "13px",
  fontFamily: "inherit",
};

/** Un desplegable con su botón al lado. */
const conBoton = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 28px",
  gap: "4px",
  alignItems: "center",
};

const casillaChica = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "13px",
  color: "#555555",
};

/**
 * De qué línea se agarra un muro, dibujado: el muro en corte —revoque,
 * ladrillo, revoque— y en rojo la línea.
 */
function FiguraDeAgarre({ referencia }: { referencia: ReferenciaDeMuro }) {
  const x = {
    exteriorTerminada: 3,
    exterior: 7,
    centro: 12,
    interior: 17,
    interiorTerminada: 21,
  }[referencia];
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true">
      <rect x="3" y="2" width="4" height="14" fill="#d6d3cc" />
      <rect x="7" y="2" width="10" height="14" fill="#c9a08c" />
      <rect x="17" y="2" width="4" height="14" fill="#d6d3cc" />
      <line x1={x} x2={x} y1="0" y2="18" stroke="#d92d20" strokeWidth="1.6" />
    </svg>
  );
}

/**
 * Las capas de una cara: las que lleva, con su × para sacarlas de esa cara, y
 * las que el muro lleva en otras caras, con su + para que ésta las lleve
 * también —el revoque que da la vuelta por el canto—. Al final, una nueva.
 */
function CapasDeLaCara({
  enLaCara,
  delMuro,
  nombre,
  alSumar,
  alQuitar,
}: {
  enLaCara: CapaDibujada[];
  delMuro: CapaDibujada[];
  nombre: (c: CapaDibujada) => string;
  /** Una capa del muro, por su id, o una nueva (`null`). */
  alSumar: (id: string | null) => void;
  alQuitar: (id: string) => void;
}) {
  const color = (c: CapaDibujada) => (c.tarea ? colorDeCapa(c.tarea) : "#9a9a9a");
  return (
    <div style={capasDeCara}>
      {enLaCara.map((c) => (
        <span key={c.id} style={fichaDeCapa} title={nombre(c)}>
          <span style={{ width: 10, height: 10, borderRadius: 2, background: color(c), flex: "0 0 auto" }} />
          <span style={textoDeFicha}>{nombre(c)}</span>
          <button
            type="button"
            onClick={() => alQuitar(c.id)}
            aria-label={`Sacar ${nombre(c)} de esta cara`}
            title="Sacar de esta cara"
            style={botonDeFicha}
          >
            ×
          </button>
        </span>
      ))}
      {delMuro.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => alSumar(c.id)}
          title={`Que esta cara lleve también ${nombre(c)}`}
          style={fichaParaSumar}
        >
          <span style={{ color: "#888888" }}>+</span>
          <span style={{ width: 10, height: 10, borderRadius: 2, background: color(c), flex: "0 0 auto" }} />
          <span style={textoDeFicha}>{nombre(c)}</span>
        </button>
      ))}
      <button type="button" onClick={() => alSumar(null)} title="Una capa nueva en esta cara" style={fichaParaSumar}>
        <span style={{ color: "#888888" }}>+</span> nueva
      </button>
    </div>
  );
}

const capasDeCara = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: "6px",
  padding: "4px 0",
};

const fichaDeCapa = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  maxWidth: "100%",
  background: "#F3F4F6",
  borderRadius: "6px",
  padding: "3px 4px 3px 8px",
  fontSize: "12px",
};

const fichaParaSumar = {
  ...fichaDeCapa,
  padding: "3px 8px",
  background: "transparent",
  border: "1px dashed #cccccc",
  cursor: "pointer",
  fontFamily: "inherit",
  color: "#555555",
};

const textoDeFicha = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap" as const,
  maxWidth: "170px",
};

const botonDeFicha = {
  border: "none",
  background: "none",
  color: "#999999",
  fontSize: "14px",
  lineHeight: 1,
  cursor: "pointer",
  padding: "0 4px",
};

/** Cómo se pone una capa, dibujado: el contorno entero o una polilínea suelta. */
function FiguraDeModo({ aMano }: { aMano: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {aMano ? (
        <>
          <path d="M5 19V8h12" />
          <circle cx="5" cy="19" r="1.8" fill="currentColor" />
          <circle cx="5" cy="8" r="1.8" fill="currentColor" />
          <circle cx="17" cy="8" r="1.8" fill="currentColor" />
        </>
      ) : (
        <rect x="4" y="5" width="16" height="14" />
      )}
    </svg>
  );
}

const cabezaDeParedes = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const selectorDeParedes = {
  display: "inline-flex",
  border: "1px solid #dcdcdc",
  borderRadius: "999px",
  overflow: "hidden",
};

const opcion = {
  background: "#ffffff",
  border: "none",
  padding: "4px 10px",
  fontSize: "12px",
  color: "#555555",
  cursor: "pointer",
};

const opcionElegida = {
  ...opcion,
  background: "#111111",
  color: "#ffffff",
};

/** Una capa del ambiente, como la edita la lista de capas. */
function aCapaDeMuro(c: Capa): CapaDeMuro {
  return { tarea: c.tarea || null, espesor: c.espesor ?? 0, desde: c.desde ?? 0, hasta: c.hasta };
}

/**
 * Y de vuelta. Una capa sin tarea todavía se guarda con la tarea vacía: si se
 * la descartara, la fila recién agregada desaparecería antes de elegirla. Las
 * cuentas no la miden.
 */
function aCapas(capas: CapaDeMuro[]): Capa[] {
  return capas.map((c) => ({
    tarea: c.tarea ?? "",
    espesor: c.espesor > 0 ? c.espesor : null,
    hasta: c.hasta,
    ...(c.desde > 0 ? { desde: c.desde } : {}),
  }));
}

const cajaDeCapas = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "10px",
  padding: "12px",
  border: "1px solid #e8e8e8",
  borderRadius: "12px",
  background: "#fafafa",
};

const tituloDeCaja = {
  fontSize: "14px",
  fontWeight: 600,
  color: "#111111",
  margin: 0,
};

const accionesDeCapa = {
  flex: "0 0 auto",
  display: "flex",
  alignItems: "center",
};

/** El espesor de una capa: un campo chico con su unidad al lado. */
const espesorDeCapa = {
  display: "grid",
  gridTemplateColumns: "auto 72px auto",
  justifyContent: "start",
  alignItems: "center",
  gap: "8px",
  paddingLeft: "18px",
};

/** El volumen de una capa, debajo de sus m² y alineado con su nombre. */
const detalleDeCapa = {
  fontSize: "12px",
  color: "#8a8a8a",
  margin: "2px 0 0 18px",
  textAlign: "right" as const,
};

const selectChico = {
  ...ui.input,
  padding: "6px 8px",
  fontSize: "13px",
};

const botonDeCara = {
  display: "grid",
  gap: "2px",
  textAlign: "left" as const,
  background: "#ffffff",
  border: "1px solid #e5e5e5",
  borderRadius: "10px",
  padding: "8px 10px",
  cursor: "pointer",
};

const botonDeCaraElegida = {
  ...botonDeCara,
  border: "1px solid #111111",
  background: "#f5f5f5",
};

const tituloDeCara = {
  fontSize: "13px",
  color: "#111111",
};

const botonChico = {
  ...botonHerramienta,
  justifySelf: "start" as const,
};

/** El mismo botón, mientras lo que prende está prendido. */
const botonChicoPuesto = {
  ...botonChico,
  background: BUNA,
  borderColor: BUNA,
  color: "#ffffff",
};

const botonBorrar = {
  ...botonHerramienta,
  justifySelf: "start" as const,
  color: ui.ROJO,
};

const botonEliminar = {
  background: "none",
  border: "none",
  padding: 0,
  color: "#999999",
  fontSize: "13px",
  textDecoration: "underline",
  cursor: "pointer",
};

const errorBox = {
  border: "1px solid #111111",
  padding: "14px",
  marginBottom: "12px",
  fontSize: "14px",
};

/** Baja y abre las líneas de un DWG guardadas en Drive (un JSON con gzip). */
async function bajarFondoCad(url: string): Promise<FondoCad> {
  const respuesta = await fetch(url);
  if (!respuesta.ok || !respuesta.body) throw new Error("sin líneas");
  const texto = await new Response(respuesta.body.pipeThrough(new DecompressionStream("gzip"))).text();
  const fondo = leerFondoCad(JSON.parse(texto));
  if (!fondo) throw new Error("líneas rotas");
  return fondo;
}

/**
 * Las líneas y los textos de un DWG como vectores: un solo trazo para todas
 * las líneas, con el grosor fijo en pantalla (`non-scaling-stroke`), así no se
 * rehace al acercarse. El del plano, en tinta; el del calco, en magenta.
 */
function dibujarFondoCad(fondo: FondoCad, colorDeLineas: string, colorDeTextos: string) {
  const s = fondo.segmentos;
  const partes: string[] = [];
  for (let i = 0; i < s.length; i += 4) partes.push(`M${s[i]} ${s[i + 1]}L${s[i + 2]} ${s[i + 3]}`);
  return (
    <g style={{ pointerEvents: "none" }}>
      <path
        d={partes.join("")}
        fill="none"
        stroke={colorDeLineas}
        strokeWidth={1}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {fondo.textos?.map((t, i) => {
        const { inicio, interlineado } = inicioDeTexto(t.alto, t.renglones.length, t.vertical);
        return (
          <text
            key={i}
            transform={`translate(${t.x} ${t.y}) rotate(${t.giro})`}
            fontSize={t.alto}
            fontFamily="sans-serif"
            fill={colorDeTextos}
            textAnchor={t.horizontal === 0 ? "start" : t.horizontal === 1 ? "middle" : "end"}
          >
            {t.renglones.map((r, j) => (
              <tspan key={j} x={0} y={inicio + j * interlineado}>
                {r}
              </tspan>
            ))}
          </text>
        );
      })}
    </g>
  );
}
