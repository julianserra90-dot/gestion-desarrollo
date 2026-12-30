/**
 * Del dibujo de las plantas al cómputo de la obra.
 *
 * El dibujo ya sabe cuánto lleva cada piso: los m² de cada tipo de muro, de
 * cada capa de pared, de piso y de cielorraso, y los m³ de cada pieza de la
 * estructura. Y cada una de esas cosas **es una tarea del catálogo** —el tipo
 * de un muro, la capa de una terminación y la tarea de una columna se eligen
 * de ahí—, así que no hay nada que emparejar: lo que falta es llevar el número.
 *
 * Acá se arman los renglones de medición y se los compara con lo que el
 * cómputo ya tiene, para mostrar qué cambia antes de escribir nada:
 *
 *   terminaciones y muros   **uno por tarea y por piso** —"Revoque grueso ·
 *                           2.º piso · Paredes · 85,40 m²"—. Una planta tipo
 *                           son cientos de caras, y la cuenta cara por cara ya
 *                           se revisa en el editor.
 *   estructura              **uno por pieza** —"V03 · 2.º piso · 0,12 × 0,45 ×
 *                           3,80"—, que es como se computa un hormigón: cada
 *                           pieza tiene nombre y se controla contra la
 *                           planilla de estructura.
 *
 * Sin React y sin base: recibe lo dibujado y lo guardado, y devuelve cuentas.
 */

import { cantidadEnUnidad, esPorMetro, esPorUnidad, queMide } from "@/lib/avance-del-plano";
import { cantidadDeElemento, type Forma } from "@/lib/medicion";
import { nombreDePiso, type Piso } from "@/lib/pisos";
import { metrosPorPixel, type Dibujo, type Escala } from "@/lib/planta-dibujo";
import { armadosEnLista, contarBocas, sumarArmados, type ArmadoDeTarea } from "@/lib/planta-electricidad";
import { medirEstructura, troncosHasta, vigasSobre } from "@/lib/planta-estructura";
import { calcularBase } from "@/lib/planta-bases";
import { medirEncofrado } from "@/lib/planta-encofrado";
import { medirHerreria } from "@/lib/planta-herreria";
import { calcularEscalera } from "@/lib/planta-escaleras";
import type { Composicion } from "@/lib/tipos-de-muro";
import { cuantoDeBanquina, cuantoDelRevestimiento, medirCaras, type FilaDeCapa } from "@/lib/planta-trazo";

/** Lo que hace falta de una planta para computarla. */
export type PlantaParaComputar = {
  id: string;
  nombre: string;
  /** De piso a techo, en metros. */
  altura: number;
  /** Cuántos pisos son esta planta, si no tiene pisos asignados. */
  repeticiones: number;
  escala: Escala | null;
  dibujo: Dibujo;
};

/** Un renglón de medición que sale del dibujo. */
export type RenglonDelPlano = {
  tareaId: string;
  /** El piso: su nombre en la definición de pisos, o el de la planta. */
  nivel: string;
  /**
   * De qué parte del dibujo sale —Muros, Paredes, Pisos, Cielorrasos—, o el
   * nombre de la pieza de estructura: C01, V03, L1.
   */
  etiqueta: string;
  forma: Forma;
  /** El ancho de una columna o una viga. */
  a: number | null;
  /** El espesor, o la profundidad de una columna, o el alto de una viga. */
  b: number | null;
  /** La superficie o el largo; o el volumen, si no hay cuenta que mostrar. */
  c: number | null;
  /** Cuántos pisos iguales: uno, salvo la planta sin pisos asignados. */
  unidades: number;
  cantidad: number;
};

/** Los m² del edificio que el dibujo todavía no puede pasar. */
export type Pendientes = {
  murosSinTipo: number;
  sinTerminacion: number;
  sinPiso: number;
  sinCielorraso: number;
  /** Piezas de hormigón dibujadas, sin tarea: su hormigón no se pasa. */
  piezasSinTarea: number;
  /** Piezas metálicas: se cotizan en kg, y el plano todavía no da el peso. */
  metalicas: number;
  /** Bocas de electricidad sin tarea: chicotes que todavía no se sabe qué son. */
  bocasADefinir: number;
};

export type LoDelPlano = {
  renglones: RenglonDelPlano[];
  /**
   * Las tareas que el dibujo usa y no se pueden pasar: se cotizan en una
   * unidad que el plano no da (ml, u, gl). `unidad` null es una tarea que ya
   * no está en el catálogo.
   */
  noSeMiden: { tareaId: string; unidad: string | null }[];
  /** Las plantas que no miden porque no tienen escala. */
  sinEscala: string[];
  pendientes: Pendientes;
  /**
   * Lo que llevan las cajas de cada tarea de bocas —caja, bastidor, módulos,
   * tapa—, sumado en todos los pisos. Es lo que el pase pone en el desglose
   * de la tarea en vez de lo que diga su composición.
   */
  armados: ArmadoDeTarea[];
};

const ETIQUETAS = {
  zocalos: "Zócalos",
  bunas: "Buñas",
  muros: "Muros",
  paredes: "Paredes",
  pisos: "Pisos",
  cielorrasos: "Cielorrasos",
  banquinas: "Banquinas",
  bocas: "Bocas",
} as const;

const alCentimetro = (n: number) => Math.round(n * 100) / 100;
const alMilimetro = (n: number) => Math.round(n * 1000) / 1000;
/**
 * Un volumen ya hecho, con los seis decimales que guarda la medición: una viga
 * de 0,15048 m³ redondeada al litro pierde medio litro, y en un edificio son
 * cientos de vigas.
 */
const alCentimetroCubico = (n: number) => Math.round(n * 1e6) / 1e6;

const esSuperficie = (unidad: string) => /^m[²2]$/i.test(unidad.trim());
const esVolumen = (unidad: string) => /^m[³3]$/i.test(unidad.trim());
const esLargo = esPorMetro;
/** Un global: la herrería se cotiza así, y el plano cuenta cuántas piezas son. */
const esGlobal = (unidad: string) => /^gl\.?$/i.test(unidad.trim());

/**
 * En qué pisos está una planta.
 *
 * Los que la tienen asignada en la definición de pisos, cada uno con su nombre
 * y su altura de piso a piso —de donde cuelga la estructura que les saca lugar
 * a los muros—. Si no la tiene ninguno, la planta misma, por los pisos iguales
 * que se le cargaron.
 */
function ubicacionesDe(planta: PlantaParaComputar, pisos: Piso[]) {
  const suyos = pisos.filter((p) => p.plantaId === planta.id);
  if (suyos.length > 0) {
    return suyos.map((p) => ({
      nivel: nombreDePiso(p),
      pisoAPiso: p.altura,
      unidades: 1,
    }));
  }
  return [
    {
      nivel: planta.nombre.trim() || "Sin nivel",
      pisoAPiso: null as number | null,
      unidades: Math.max(1, planta.repeticiones),
    },
  ];
}

/**
 * Lo que el dibujo de las plantas mide para el cómputo.
 *
 * `unidadDe` dice en qué se cotiza cada tarea: la unidad que tiene en el
 * cómputo de la obra si ya está —alguien pudo cambiársela—, y si no la del
 * catálogo. De ahí sale qué número se lleva:
 *
 *   m²   la superficie.
 *   m³   la superficie por el espesor. Con un espesor único el renglón muestra
 *        la cuenta —0,02 × 85,40—; con varios, el volumen ya sumado. Una capa
 *        sin espesor cargado queda en cero, a la vista: es lo que falta.
 *   otra no se pasa, y se avisa.
 *
 * Una subtarea —el pastinado del porcelanato— lleva los mismos renglones que
 * su madre, si se cotiza en algo que mide lo mismo. Las de una pieza de
 * estructura se miden cada una en su unidad: la mano de obra de una losa de
 * hormigón (m³) va por sus m², como se cotiza.
 *
 * Las aberturas van **un renglón por tipo** —"V01 · 2.º piso"—, con cuántas
 * hay: por unidad cuentan una cada una, en m² su vano y en metros su perímetro.
 *
 * Las banquinas van **un renglón por tarea y por piso**, y la unidad elige
 * entre todo lo que miden: m³ su volumen, m² su superficie, metros sus
 * frentes, por unidad cuántas son. Su revestimiento va igual, con lo suyo:
 * m² lo revestido, metros esos lados, por unidad las banquinas que lo llevan.
 *
 * Los renglones salen en el orden del edificio: los pisos de abajo hacia
 * arriba, y en cada uno los muros, las paredes, los pisos y los cielorrasos.
 */
export function delPlano(
  plantas: PlantaParaComputar[],
  pisos: Piso[],
  unidadDe: (tareaId: string) => string | null,
  tipos: Map<string, Composicion> = new Map(),
  /** Las subtareas de cada tarea: llevan los renglones de su madre. */
  subtareas: Map<string, string[]> = new Map()
): LoDelPlano {
  // `hijasHechas`: las subtareas de ese renglón ya se midieron en su propia
  // unidad (las de una pieza de estructura) y no se copian de la madre.
  // `borde`: los metros de borde de un cielorraso, para una subtarea en
  // metros.
  const renglones: (RenglonDelPlano & { orden: number; hijasHechas?: true; borde?: number })[] = [];
  const noSeMiden = new Map<string, string | null>();
  const sinEscala: string[] = [];
  const pendientes: Pendientes = {
    murosSinTipo: 0,
    sinTerminacion: 0,
    sinPiso: 0,
    sinCielorraso: 0,
    piezasSinTarea: 0,
    metalicas: 0,
    bocasADefinir: 0,
  };
  const armados = new Map<string, { bocas: number; piezas: Map<string, number> }>();

  // El lugar de cada piso en el edificio, para ordenar los renglones.
  const lugar = new Map(pisos.map((p, i) => [nombreDePiso(p), i] as const));

  plantas.forEach((planta, indice) => {
    const mpp = metrosPorPixel(planta.escala);
    if (mpp === null) {
      sinEscala.push(planta.nombre);
      return;
    }

    // Lo que falta en la estructura se cuenta por pieza dibujada, no por piso:
    // es lo que hay que ir a completar.
    const { columnas, vigas, losas } = planta.dibujo.estructura;
    for (const pieza of [...columnas, ...vigas]) {
      if (pieza.material === "metalica") pendientes.metalicas += 1;
      else if (pieza.tarea === null) pendientes.piezasSinTarea += 1;
    }
    pendientes.piezasSinTarea += losas.filter((l) => l.tarea === null).length;
    pendientes.piezasSinTarea += planta.dibujo.escaleras.filter((e) => e.tarea === null).length;
    pendientes.piezasSinTarea += planta.dibujo.bases.filter((b) => b.tarea === null).length;

    for (const lugarDePlanta of ubicacionesDe(planta, pisos)) {
      const medida = medirCaras(
        planta.dibujo,
        mpp,
        planta.altura,
        lugarDePlanta.pisoAPiso,
        tipos
      );
      if (!medida) continue;

      const { nivel, unidades } = lugarDePlanta;
      pendientes.murosSinTipo += medida.murosSinTipo * unidades;
      pendientes.sinTerminacion += medida.sinTerminacion * unidades;
      pendientes.sinPiso += medida.sinPiso * unidades;
      pendientes.sinCielorraso += medida.sinCielorraso * unidades;

      // Los pisos definidos van primero y en su orden; las plantas sueltas,
      // después, en el de la lista.
      const orden = lugar.get(nivel) ?? pisos.length + indice;

      const agregar = (etiqueta: string, fila: FilaDeCapa, borde?: number) => {
        const unidad = unidadDe(fila.capa);
        const medidas = medidasDe(fila, unidad);
        if (!medidas) {
          noSeMiden.set(fila.capa, unidad);
          return;
        }
        const elemento = { ...medidas, a: null, unidades };
        const cantidad = cantidadDeElemento(elemento);
        // Una capa con espesor pero sin superficie no es un pendiente: no
        // está. Sin espesor sí se guarda, en cero, para que se vea que falta.
        if (cantidad <= 0 && fila.superficie < 0.005) return;
        renglones.push({
          tareaId: fila.capa,
          nivel,
          etiqueta,
          ...elemento,
          cantidad,
          orden,
          ...(borde !== undefined ? { borde } : {}),
        });
      };

      // La estructura primero: es el orden de la obra.
      const estructura = medirEstructura(
        planta.dibujo.estructura,
        mpp,
        planta.altura,
        lugarDePlanta.pisoAPiso,
      );
      const agregarPieza = (
        tareaId: string | null,
        nombre: string,
        medidas: (
          unidad: string,
        ) => {
          forma: Forma;
          a: number | null;
          b: number | null;
          c: number | null;
        } | null,
      ) => {
        if (tareaId === null) return;
        // La pieza se mide en la unidad de cada tarea que lleva, la suya y la
        // de sus subtareas: el hormigón de la losa en m³ y su mano de obra,
        // que se cotiza por m² de losa, en m². Copiarle a la hija el renglón
        // de la madre le daría metros cúbicos a una tarea de metros cuadrados.
        const medir = (id: string, hija: boolean) => {
          const unidad = unidadDe(id);
          const elegidas = unidad === null ? null : medidas(unidad);
          if (!elegidas) {
            noSeMiden.set(id, unidad);
            return false;
          }
          const elemento = { ...elegidas, unidades };
          const cantidad = cantidadDeElemento(elemento);
          // Una pieza que queda entera adentro de otra no tiene hormigón propio.
          if (cantidad <= 0) return false;
          renglones.push({
            tareaId: id,
            nivel,
            etiqueta: nombre.trim() || "Sin nombre",
            ...elemento,
            cantidad,
            orden,
            ...(hija ? {} : { hijasHechas: true as const }),
          });
          return true;
        };
        if (!medir(tareaId, false)) return;
        for (const hija of subtareas.get(tareaId) ?? []) medir(hija, true);
      };

      if (estructura) {
        for (const c of planta.dibujo.estructura.columnas) {
          if (c.material === "metalica") continue;
          const m = estructura.columnas.find((x) => x.id === c.id);
          if (!m) continue;
          agregarPieza(c.tarea, c.nombre, (unidad) =>
            esVolumen(unidad)
              ? cuentaDePrisma(m, c.ancho, c.profundidad, m.alto)
              : null,
          );
        }
        for (const v of planta.dibujo.estructura.vigas) {
          if (v.material === "metalica") continue;
          const m = estructura.vigas.find((x) => x.id === v.id);
          if (!m) continue;
          agregarPieza(v.tarea, v.nombre, (unidad) => {
            // Un tabique, de losa a losa: su alto es el que le toca, no el de viga.
            const alto = v.tabique ? m.hasta - m.desde : v.alto;
            if (esVolumen(unidad)) return cuentaDePrisma(m, v.ancho, alto, m.largo);
            // Un tabique también por su cara, largo × alto, una vez: el del
            // núcleo del ascensor no tiene losa encima ni al lado, así que su
            // mano de obra no entra en el m² de losa y se cotiza por el suyo.
            // Sale del volumen ya descontado, sobre el espesor: con el largo
            // estirado hasta la esquina, las cuatro del núcleo iban dos veces.
            if (v.tabique && esSuperficie(unidad) && v.ancho > 0) {
              return { forma: "directo", a: null, b: null, c: alCentimetro(m.neto / v.ancho) };
            }
            return null;
          });
        }
        for (const l of planta.dibujo.estructura.losas) {
          const m = estructura.losas.find((x) => x.id === l.id);
          if (!m) continue;
          agregarPieza(l.tarea, l.nombre, (unidad) => {
            // Una losa de viguetas se cotiza por su superficie.
            if (esSuperficie(unidad)) {
              return {
                forma: "directo",
                a: null,
                b: null,
                c: alCentimetro(m.superficie),
              };
            }
            if (!esVolumen(unidad)) return null;
            return Math.abs(m.bruto - m.neto) < 0.0005
              ? {
                  forma: "superficie",
                  a: null,
                  b: l.espesor,
                  c: alCentimetro(m.superficie),
                }
              : { forma: "directo", a: null, b: null, c: alCentimetroCubico(m.neto) };
          });
        }

        // Las bases, una por una: "B1 · Fundación". El hormigón de la base y su
        // tronco en m³ —el tronco llega al fondo de la viga de fundación—, y
        // la limpieza en su propia tarea: en m³, o en m² de superficie.
        const troncos = troncosHasta(
          planta.dibujo.bases,
          planta.dibujo.estructura,
          mpp,
          planta.altura,
          lugarDePlanta.pisoAPiso,
          estructura,
          // Las vigas de fundación dibujadas en la planta de arriba también
          // cortan el tronco: el nudo se cuenta una vez, en la viga.
          vigasSobre(planta, plantas, pisos),
        );
        for (const b of planta.dibujo.bases) {
          const calculo = calcularBase(b, mpp, troncos.get(b.id)?.hasta ?? b.altura);
          agregarPieza(b.tarea, b.nombre, (unidad) =>
            esVolumen(unidad)
              ? { forma: "directo", a: null, b: null, c: alCentimetroCubico(calculo.hormigon) }
              : null,
          );
          if (calculo.limpieza) {
            agregarPieza(b.tareaLimpieza, `${b.nombre.trim() || "Base"} · limpieza`, (unidad) =>
              esVolumen(unidad)
                ? { forma: "directo", a: null, b: null, c: alCentimetroCubico(calculo.hormigonLimpieza) }
                : esSuperficie(unidad)
                  ? { forma: "directo", a: null, b: null, c: alCentimetro(calculo.superficie) }
                  : null,
            );
          }
        }

        // El encofrado, en m²: el común y el fenólico de las caras vistas, cada
        // uno en la tarea que eligió la planta, un renglón por pieza.
        const { encofrado, encofradoVisto } = planta.dibujo.estructura;
        if (encofrado !== null || encofradoVisto !== null) {
          const delEncofrado = medirEncofrado(
            planta.dibujo.estructura,
            mpp,
            planta.altura,
            lugarDePlanta.pisoAPiso,
            estructura
          );
          for (const [tareaId, cual] of [
            [encofrado, "comun"],
            [encofradoVisto, "visto"],
          ] as const) {
            if (tareaId === null || !delEncofrado) continue;
            const unidad = unidadDe(tareaId);
            if (unidad === null || !esSuperficie(unidad)) {
              noSeMiden.set(tareaId, unidad);
              continue;
            }
            for (const pieza of delEncofrado.piezas) {
              const elemento = { forma: "directo" as const, a: null, b: null, c: alCentimetro(pieza[cual]), unidades };
              const cantidad = cantidadDeElemento(elemento);
              if (cantidad <= 0) continue;
              renglones.push({
                tareaId,
                nivel,
                etiqueta: pieza.nombre.trim() || "Sin nombre",
                ...elemento,
                cantidad,
                orden,
              });
            }
          }
        }
      }

      // Las escaleras, una por una: "E1 · 1.º piso". Cada piso con su altura
      // de piso a piso, que es de donde salen sus escalones. El hormigón en
      // m³ —o la proyección en planta si la tarea va en m², que es como el
      // contratista cobra la mano de obra—, y el ángulo de nariz en metros
      // —o por unidad, uno por escalón—.
      for (const e of planta.dibujo.escaleras) {
        const calculo = calcularEscalera(e, mpp, lugarDePlanta.pisoAPiso, planta.altura);
        if (!calculo) continue;
        agregarPieza(e.tarea, e.nombre, (unidad) =>
          esVolumen(unidad)
            ? { forma: "directo", a: null, b: null, c: alCentimetroCubico(calculo.hormigon) }
            : esSuperficie(unidad)
              ? { forma: "directo", a: null, b: null, c: alCentimetro(calculo.proyeccion) }
              : null,
        );
        if (e.nariz) {
          agregarPieza(e.tareaNariz, `${e.nombre.trim() || "Escalera"} · nariz`, (unidad) =>
            esLargo(unidad)
              ? { forma: "directo", a: null, b: null, c: alCentimetro(calculo.metrosDeNariz) }
              : esPorUnidad(unidad)
                ? { forma: "directo", a: null, b: null, c: calculo.narices.length }
                : null,
          );
        }
      }

      for (const m of medida.muros) {
        // El muro trae su volumen ya hecho: cada uno tiene su espesor.
        agregar(ETIQUETAS.muros, { ...m, espesor: null });
      }
      for (const c of medida.porCapa) agregar(ETIQUETAS.paredes, c);
      for (const c of medida.pisos) agregar(ETIQUETAS.pisos, c);
      const bordes = new Map(medida.bordesDeCielorraso.map((b) => [b.capa, b.largo] as const));
      for (const c of medida.cielorrasos) agregar(ETIQUETAS.cielorrasos, c, bordes.get(c.capa));

      // Las banquinas: cada capa en la unidad de su tarea, que es la que dice
      // qué medida le toca —el ladrillo en m³ su volumen, el revoque en m² lo
      // de arriba y los frentes, en metros los frentes, por unidad una—. Un
      // renglón por tarea y por piso, como las terminaciones.
      const deBanquinas = new Map<string, number>();
      for (const m of medida.banquinas) {
        const banquina = planta.dibujo.banquinas.find((b) => b.id === m.id);
        const tareas = new Set((banquina?.capas ?? []).map((c) => c.tarea).filter((t) => t !== ""));
        for (const tareaId of tareas) {
          const unidad = unidadDe(tareaId);
          const cuanto = unidad === null ? null : cantidadEnUnidad(cuantoDeBanquina(m), unidad);
          if (cuanto === null) {
            noSeMiden.set(tareaId, unidad);
            continue;
          }
          deBanquinas.set(tareaId, (deBanquinas.get(tareaId) ?? 0) + cuanto);
        }
        // El revestimiento de sus lados, como una tarea más: si es la misma
        // que una capa, se suman en el mismo renglón.
        const revestimiento = banquina?.revestimiento;
        if (revestimiento && revestimiento.tarea !== "" && revestimiento.lados.length > 0) {
          const unidad = unidadDe(revestimiento.tarea);
          const cuanto = cuantoDelRevestimiento(m, queMide(unidad));
          if (cuanto === null) noSeMiden.set(revestimiento.tarea, unidad);
          else deBanquinas.set(revestimiento.tarea, (deBanquinas.get(revestimiento.tarea) ?? 0) + cuanto);
        }
      }
      for (const [tareaId, cuanto] of deBanquinas) {
        const unidad = unidadDe(tareaId) ?? "";
        const c = esVolumen(unidad) ? alCentimetroCubico(cuanto) : esPorUnidad(unidad) ? cuanto : alCentimetro(cuanto);
        const elemento = { forma: "directo" as const, a: null, b: null, c, unidades };
        const cantidad = cantidadDeElemento(elemento);
        if (cantidad <= 0) continue;
        renglones.push({ tareaId, nivel, etiqueta: ETIQUETAS.banquinas, ...elemento, cantidad, orden });
      }

      // Lo que el plano da por largo y no por superficie: los zócalos, al pie
      // de las caras que los llevan, y las buñas, por el anillo del
      // cielorraso de cada ambiente.
      for (const [lista, etiqueta] of [
        [medida.zocalos, ETIQUETAS.zocalos],
        [medida.bunas, ETIQUETAS.bunas],
      ] as const) {
        for (const l of lista) {
          const unidad = unidadDe(l.capa);
          if (unidad === null || !esLargo(unidad)) {
            noSeMiden.set(l.capa, unidad);
            continue;
          }
          const elemento = { forma: "directo" as const, a: null, b: null, c: alCentimetro(l.largo), unidades };
          const cantidad = cantidadDeElemento(elemento);
          if (cantidad <= 0) continue;
          renglones.push({ tareaId: l.capa, nivel, etiqueta, ...elemento, cantidad, orden });
        }
      }

      // Las aberturas, por tipo: todas las V01 del piso en un renglón.
      const porTipo = new Map<string, { nombre: string; ancho: number; alto: number; tareas: string[]; cuantas: number }>();
      for (const ab of planta.dibujo.aberturas) {
        if (ab.tareas.length === 0) continue;
        const nombre = ab.nombre.trim() || (ab.tipo === "ventana" ? "Ventanas" : "Puertas");
        const clave = `${ab.tipo}|${nombre}|${ab.ancho}|${ab.alto}|${ab.tareas.join(",")}`;
        const ya = porTipo.get(clave);
        if (ya) ya.cuantas += 1;
        else porTipo.set(clave, { nombre, ancho: ab.ancho, alto: ab.alto, tareas: ab.tareas, cuantas: 1 });
      }
      for (const tipo of porTipo.values()) {
        for (const tareaId of tipo.tareas) {
          const unidad = unidadDe(tareaId);
          const medidas: { forma: Forma; a: number | null; b: number | null; c: number | null } | null =
            unidad === null
              ? null
              : esPorUnidad(unidad)
                ? { forma: "directo", a: null, b: null, c: 1 }
                : esSuperficie(unidad)
                  ? { forma: "superficie", a: null, b: tipo.alto, c: tipo.ancho }
                  : esLargo(unidad)
                    ? { forma: "directo", a: null, b: null, c: alCentimetro(2 * (tipo.ancho + tipo.alto)) }
                    : null;
          if (!medidas) {
            noSeMiden.set(tareaId, unidad);
            continue;
          }
          const elemento = { ...medidas, unidades: tipo.cuantas * unidades };
          const cantidad = cantidadDeElemento(elemento);
          if (cantidad <= 0) continue;
          renglones.push({ tareaId, nivel, etiqueta: tipo.nombre, ...elemento, cantidad, orden });
        }
      }

      // La herrería, por tipo: "B1 · 1.º piso". Se cotiza como un global por
      // tipo (pedido del usuario, 16/12/2026): el plano cuenta cuántas hay
      // —las barandas por corrida, las puertas y portones de a uno—. Si la
      // tarea se cotiza en metros o en m², va su largo o su paño.
      for (const medida of medirHerreria(planta.dibujo.herreria, mpp)) {
        const tareaId = medida.tipo.tarea;
        if (!tareaId) continue;
        const unidad = unidadDe(tareaId);
        const medidas: { forma: Forma; a: number | null; b: number | null; c: number | null } | null =
          unidad === null
            ? null
            : esPorUnidad(unidad) || esGlobal(unidad)
              ? { forma: "directo", a: null, b: null, c: medida.cuantas }
              : esLargo(unidad)
                ? { forma: "directo", a: null, b: null, c: alCentimetro(medida.metros) }
                : esSuperficie(unidad)
                  ? { forma: "superficie", a: null, b: medida.tipo.alto, c: alCentimetro(medida.metros) }
                  : null;
        if (!medidas) {
          noSeMiden.set(tareaId, unidad);
          continue;
        }
        const elemento = { ...medidas, unidades };
        const cantidad = cantidadDeElemento(elemento);
        if (cantidad <= 0) continue;
        renglones.push({ tareaId, nivel, etiqueta: medida.tipo.nombre.trim() || "Herrería", ...elemento, cantidad, orden });
      }

      // Las bocas de electricidad, por tarea: "Boca de tomacorriente doble ·
      // 2.º piso · Bocas · 14 u". La tarea es el armado, y su composición
      // lleva las piezas al Listado de materiales. Las que no tienen tarea
      // son "a definir": no se pasan, se cuentan en los pendientes.
      sumarArmados(planta.dibujo.electricidad.bocas, unidades, armados);
      for (const grupo of contarBocas(planta.dibujo.electricidad.bocas)) {
        if (grupo.tarea === null) {
          pendientes.bocasADefinir += grupo.total * unidades;
          continue;
        }
        const unidad = unidadDe(grupo.tarea);
        if (unidad === null || !esPorUnidad(unidad)) {
          noSeMiden.set(grupo.tarea, unidad);
          continue;
        }
        const elemento = { forma: "directo" as const, a: null, b: null, c: grupo.total, unidades };
        const cantidad = cantidadDeElemento(elemento);
        if (cantidad <= 0) continue;
        renglones.push({ tareaId: grupo.tarea, nivel, etiqueta: ETIQUETAS.bocas, ...elemento, cantidad, orden });
      }
    }
  });

  // Cada subtarea, detrás de su madre y con sus mismos renglones: el
  // pastinado mide lo que mide el porcelanato. Sólo si se cotiza en algo que
  // mide lo mismo; una en gl no se pasa, y se avisa. La excepción es una en
  // metros de un cielorraso: la buña perimetral va por su borde.
  const conSubtareas = renglones.flatMap((r) => [
    r,
    ...(r.hijasHechas ? [] : subtareas.get(r.tareaId) ?? []).flatMap((hija) => {
      const mide = queMide(unidadDe(hija));
      if (mide === "largo" && r.borde !== undefined) {
        const elemento = { forma: "directo" as const, a: null, b: null, c: alCentimetro(r.borde), unidades: r.unidades };
        const cantidad = cantidadDeElemento(elemento);
        return cantidad > 0 ? [{ ...r, tareaId: hija, ...elemento, cantidad }] : [];
      }
      if (mide === null || mide !== queMide(unidadDe(r.tareaId))) {
        noSeMiden.set(hija, unidadDe(hija));
        return [];
      }
      return [{ ...r, tareaId: hija }];
    }),
  ]);

  return {
    // `sort` es estable: dentro de un piso queda el orden en que se agregaron.
    renglones: conSubtareas
      .sort((a, b) => a.orden - b.orden)
      .map((r) => ({
        tareaId: r.tareaId,
        nivel: r.nivel,
        etiqueta: r.etiqueta,
        forma: r.forma,
        a: r.a,
        b: r.b,
        c: r.c,
        unidades: r.unidades,
        cantidad: r.cantidad,
      })),
    noSeMiden: Array.from(noSeMiden, ([tareaId, unidad]) => ({
      tareaId,
      unidad,
    })),
    sinEscala,
    pendientes,
    armados: armadosEnLista(armados),
  };
}

/**
 * El renglón de una columna o una viga: ancho × alto × largo, como en la
 * planilla de estructura, **si la pieza no comparte nada con otra**. Si le
 * tocó ceder un nudo —la viga que entra en una columna, o que la losa cubre—
 * la cuenta de sus tres medidas daría la pieza entera y contaría el nudo dos
 * veces: va su volumen, ya descontado.
 */
function cuentaDePrisma(
  medida: { bruto: number; neto: number },
  ancho: number,
  segunda: number,
  largo: number,
): { forma: Forma; a: number | null; b: number | null; c: number | null } {
  if (Math.abs(medida.bruto - medida.neto) < 0.0005) {
    return { forma: "prisma", a: ancho, b: segunda, c: alMilimetro(largo) };
  }
  return { forma: "directo", a: null, b: null, c: alCentimetroCubico(medida.neto) };
}

/** Qué medidas lleva el renglón de una capa, según en qué se cotiza su tarea. */
function medidasDe(
  fila: FilaDeCapa,
  unidad: string | null,
): { forma: Forma; b: number | null; c: number | null } | null {
  if (unidad === null) return null;

  if (esSuperficie(unidad)) {
    return { forma: "directo", b: null, c: alCentimetro(fila.superficie) };
  }
  if (esVolumen(unidad)) {
    if (fila.espesor !== null && fila.espesor > 0) {
      return {
        forma: "superficie",
        b: fila.espesor,
        c: alCentimetro(fila.superficie),
      };
    }
    const volumen = alMilimetro(fila.volumen);
    return { forma: "directo", b: null, c: volumen > 0 ? volumen : null };
  }
  return null;
}

/* ============================ Contra el cómputo ============================ */

/** Un renglón de medición como está guardado. */
export type RenglonGuardado = {
  origen: "mano" | "plano";
  nivel: string | null;
  etiqueta: string | null;
  forma: Forma;
  a: number | null;
  b: number | null;
  c: number | null;
  unidades: number;
  cantidad: number;
};

/** Una tarea del cómputo, con su medición. */
export type ItemGuardado = {
  id: string;
  tareaId: string | null;
  cantidad: number;
  medicion: RenglonGuardado[];
};

/** Qué le pasa a una tarea si se pasa el plano al cómputo. */
export type LineaDelPase = {
  tareaId: string;
  /** Null: la tarea todavía no está en el cómputo, y se agrega. */
  itemId: string | null;
  /** La cantidad que la tarea tiene hoy. */
  hoy: number;
  /** Lo que el plano mide ahora. */
  delPlano: number;
  /** Lo que tiene medido a mano, que se queda como está. */
  aMano: number;
  /** La cantidad con la que queda: lo del plano más lo medido a mano. */
  queda: number;
  /**
   * Tenía la cantidad escrita a mano, sin medición: con los renglones del
   * plano pasa a ser la suma, y ese número se pierde.
   */
  pisaLaEscrita: boolean;
  /** Si lo guardado como del plano no es lo que el plano mide ahora. */
  cambia: boolean;
  /** Los renglones que quedan para esta tarea. */
  renglones: RenglonDelPlano[];
};

const firmaDe = (r: {
  nivel: string | null;
  etiqueta: string | null;
  forma: Forma;
  a: number | null;
  b: number | null;
  c: number | null;
  unidades: number;
}) =>
  [
    (r.nivel ?? "").trim(),
    (r.etiqueta ?? "").trim(),
    r.forma,
    r.a == null ? "" : r.a.toFixed(4),
    r.b == null ? "" : r.b.toFixed(4),
    r.c == null ? "" : r.c.toFixed(4),
    r.unidades.toFixed(4),
  ].join("|");

/**
 * Lo que el plano mide, tarea por tarea, contra lo que el cómputo tiene.
 *
 * Entran las tareas que el plano mide y las que el cómputo tiene con
 * renglones del plano: una capa que se sacó del dibujo sigue guardada, y
 * pasar el plano la tiene que sacar.
 *
 * Lo medido a mano no se toca nunca: la cantidad de una tarea queda en lo del
 * plano **más** lo de mano. Si mide lo mismo dos veces, eso se ve en `aMano`,
 * que es lo que la pantalla avisa.
 *
 * Una tarea que queda sin ningún renglón —el plano dejó de medirla y a mano no
 * tenía nada— queda en cero: su cantidad había salido del dibujo, y el dibujo
 * ya no la dice.
 */
export function compararConComputo(
  renglones: RenglonDelPlano[],
  items: ItemGuardado[],
): LineaDelPase[] {
  const porTarea = new Map<string, RenglonDelPlano[]>();
  for (const r of renglones) {
    const lista = porTarea.get(r.tareaId) ?? [];
    lista.push(r);
    porTarea.set(r.tareaId, lista);
  }

  // Una tarea del catálogo está una sola vez en el cómputo.
  const itemDe = new Map<string, ItemGuardado>();
  for (const i of items) {
    if (i.tareaId && !itemDe.has(i.tareaId)) itemDe.set(i.tareaId, i);
  }

  const tareas = new Set(porTarea.keys());
  for (const [tareaId, item] of itemDe) {
    if (item.medicion.some((m) => m.origen === "plano")) tareas.add(tareaId);
  }

  return Array.from(tareas, (tareaId): LineaDelPase => {
    const nuevos = porTarea.get(tareaId) ?? [];
    const item = itemDe.get(tareaId) ?? null;
    const guardados = (item?.medicion ?? []).filter(
      (m) => m.origen === "plano",
    );
    const deMano = (item?.medicion ?? []).filter((m) => m.origen === "mano");

    const delPlano = nuevos.reduce((t, r) => t + r.cantidad, 0);
    const aMano = deMano.reduce((t, m) => t + m.cantidad, 0);

    const antes = guardados.map(firmaDe).sort().join("\n");
    const despues = nuevos.map(firmaDe).sort().join("\n");

    return {
      tareaId,
      itemId: item?.id ?? null,
      hoy: item?.cantidad ?? 0,
      delPlano: alMilimetro(delPlano),
      aMano: alMilimetro(aMano),
      queda: alMilimetro(delPlano + aMano),
      pisaLaEscrita:
        item !== null &&
        item.medicion.length === 0 &&
        item.cantidad > 0 &&
        nuevos.length > 0,
      cambia: item === null || antes !== despues,
      renglones: nuevos,
    };
  });
}
