/**
 * Las unidades funcionales de una obra: los departamentos, las cocheras, los
 * locales, cada uno con lo que mide, su precio, su estado y su comprador.
 *
 * Sin base de datos: son cuentas, y las usan la pantalla de Unidades y el 3D.
 *
 * **Salen del plano** (pedido del usuario, 13/12/2026: "tipo BIM, que todo
 * esté vinculado"). Cada superficie de venta dice de qué unidad es ("A"), y
 * una planta tipo repite sus unidades en cada piso que la usa: la "A" de la
 * planta tipo de 1.º a 4.º son cuatro unidades, 1.º A a 4.º A. Lo que mide
 * una unidad es la suma de sus superficies, cada una por su porcentaje.
 *
 * Lo que no sale del plano —el precio, si está vendida, a quién— va en la
 * tabla `unidades`, una fila por unidad que se tocó, y se la reconoce por su
 * piso y su nombre. Así cambiar el plano no pierde lo cargado: si la unidad
 * sigue, encuentra su fila; si desaparece, la fila queda a la vista como "ya
 * no está en el plano" para decidir qué hacer con ella.
 */

import type { Piso } from "@/lib/pisos";
import {
  claveDeUnidad,
  medirSuperficies,
  TIPOS_DE_SUPERFICIE,
  type PorcentajesDeVenta,
  type Superficie,
  type TipoDeSuperficie,
} from "@/lib/planta-superficies";

/**
 * Los tipos que se ofrecen siempre. Una obra puede sumar los suyos (pedido del
 * usuario, 15/12/2026: "casa, dúplex o la opción de agregar tipologías"): el
 * tipo de una unidad es un texto libre.
 */
export const TIPOS_DE_UNIDAD = ["Departamento", "Casa", "Dúplex", "Cochera", "Local", "Oficina", "Baulera", "Otro"] as const;
export type TipoDeUnidad = string;

/** Una tipología escrita a mano, prolija: sin espacios de más. */
export function limpiarTipo(tipo: string) {
  return tipo.trim().replace(/\s+/g, " ");
}

export const ESTADOS_DE_UNIDAD = ["Disponible", "Reservada", "Vendida", "No a la venta"] as const;
export type EstadoDeUnidad = (typeof ESTADOS_DE_UNIDAD)[number];

/** El color de cada estado, en la tabla y en el 3D. */
export const COLOR_DE_ESTADO: Record<EstadoDeUnidad, string> = {
  Disponible: "#15803d",
  Reservada: "#d97706",
  Vendida: "#b91c1c",
  "No a la venta": "#6b7280",
};

/** Lo que es una unidad nueva, por su nombre: "Cochera 3" es una cochera. */
export function tipoPorNombre(nombre: string): TipoDeUnidad {
  const n = nombre.toLocaleLowerCase("es");
  if (/cochera|garage|garaje/.test(n)) return "Cochera";
  if (/local/.test(n)) return "Local";
  if (/oficina/.test(n)) return "Oficina";
  if (/baulera/.test(n)) return "Baulera";
  return "Departamento";
}

/** Lo que mide una unidad: por tipo de superficie, entero y de venta. */
export type MedidaDeUnidad = Record<TipoDeSuperficie, { area: number; venta: number }> & {
  /** Los m² de venta: cada superficie por su porcentaje. */
  venta: number;
};

/** Una unidad como sale del plano. */
export type UnidadDelPlano = {
  /** El piso, o null si su planta no está en la definición de pisos. */
  piso: number | null;
  /** Como se escribió en el plano: "A". Si la planta sin pisos se repite,
   *  lleva el número de repetición: "A (2)". */
  nombre: string;
  /** "1.º A", "PB Cochera 3": cómo se la nombra en una lista. */
  rotulo: string;
  plantaId: string;
  plantaNombre: string;
  medida: MedidaDeUnidad;
  /** Las superficies del plano que la forman. */
  superficies: string[];
};

/** El piso corto, para el rótulo: "PB", "1.º", "SS1", o su nombre. */
export function pisoCorto(piso: Pick<Piso, "numero" | "nombre"> | null): string {
  if (!piso) return "";
  if (piso.nombre.trim()) return piso.nombre.trim();
  if (piso.numero === 0) return "PB";
  return piso.numero > 0 ? `${piso.numero}.º` : `SS${-piso.numero}`;
}

/** La clave con que se encuentra una unidad: su piso y su nombre. */
export function claveDe(u: { piso: number | null; nombre: string }): string {
  return `${u.piso ?? "-"}|${claveDeUnidad(u.nombre)}`;
}

type PlantaParaUnidades = {
  id: string;
  nombre: string;
  repeticiones: number;
  mpp: number | null;
  superficies: Superficie[];
};

/**
 * Las unidades que salen de las plantas: cada unidad escrita en una planta,
 * una vez por cada piso que la usa. Ordenadas de abajo hacia arriba y, en
 * cada piso, por nombre.
 *
 * Una planta sin escala no mide y queda afuera. Una que no está en la
 * definición de pisos se toma por sus pisos iguales, sin piso.
 */
export function unidadesDelPlano(
  plantas: PlantaParaUnidades[],
  pisos: Piso[],
  porcentajes: PorcentajesDeVenta
): UnidadDelPlano[] {
  const unidades = new Map<string, UnidadDelPlano>();

  for (const planta of plantas) {
    if (planta.mpp === null) continue;
    // Sólo lo que se vende: lo de construcción y el lote no son de una unidad.
    const conUnidad = planta.superficies.filter((s) => s.clase === "venta" && s.unidad.trim());
    if (conUnidad.length === 0) continue;
    const { superficies: medidas } = medirSuperficies(conUnidad, planta.mpp, porcentajes);

    // Las unidades de esta planta, en un piso: cada una con su medida.
    const deUnPiso = new Map<string, { nombre: string; medida: MedidaDeUnidad; superficies: string[] }>();
    conUnidad.forEach((s, i) => {
      const clave = claveDeUnidad(s.unidad);
      const una = deUnPiso.get(clave) ?? { nombre: s.unidad.trim(), medida: medidaVacia(), superficies: [] };
      una.medida[s.tipo].area += medidas[i].area;
      una.medida[s.tipo].venta += medidas[i].venta;
      una.medida.venta += medidas[i].venta;
      una.superficies.push(s.id);
      deUnPiso.set(clave, una);
    });

    const suyos = pisos.filter((p) => p.plantaId === planta.id);
    const repeticiones = Math.max(1, planta.repeticiones);
    const vueltas: { piso: Piso | null; sufijo: string }[] =
      suyos.length > 0
        ? suyos.map((piso) => ({ piso, sufijo: "" }))
        : Array.from({ length: repeticiones }, (_, i) => ({
            piso: null,
            sufijo: repeticiones > 1 ? ` (${i + 1})` : "",
          }));

    for (const { piso, sufijo } of vueltas) {
      for (const una of deUnPiso.values()) {
        const nombre = `${una.nombre}${sufijo}`;
        const u: UnidadDelPlano = {
          piso: piso?.numero ?? null,
          nombre,
          rotulo: [pisoCorto(piso), nombre].filter(Boolean).join(" "),
          plantaId: planta.id,
          plantaNombre: planta.nombre,
          medida: copiar(una.medida),
          superficies: una.superficies,
        };
        const clave = claveDe(u);
        // La misma unidad en dos plantas sin pisos: se suman.
        const antes = unidades.get(clave);
        if (antes) sumarEn(antes.medida, u.medida);
        else unidades.set(clave, u);
      }
    }
  }

  // Las de plantas sin piso, al final: no se sabe dónde van.
  return [...unidades.values()].sort(
    (a, b) => (a.piso ?? Infinity) - (b.piso ?? Infinity) || a.nombre.localeCompare(b.nombre, "es", { numeric: true })
  );
}

function medidaVacia(): MedidaDeUnidad {
  return {
    cubierta: { area: 0, venta: 0 },
    semicubierta: { area: 0, venta: 0 },
    descubierta: { area: 0, venta: 0 },
    venta: 0,
  };
}

function copiar(m: MedidaDeUnidad): MedidaDeUnidad {
  const nueva = medidaVacia();
  sumarEn(nueva, m);
  return nueva;
}

function sumarEn(a: MedidaDeUnidad, b: MedidaDeUnidad) {
  for (const { valor } of TIPOS_DE_SUPERFICIE) {
    a[valor].area += b[valor].area;
    a[valor].venta += b[valor].venta;
  }
  a.venta += b.venta;
}

/** Lo cargado de una unidad, tal como está en la tabla. */
export type DatosDeUnidad = {
  id: string;
  piso: number | null;
  nombre: string;
  tipo: TipoDeUnidad;
  estado: EstadoDeUnidad;
  /** Null: el que sale de sus m² de venta por el valor del m² de la obra. */
  precioUsd: number | null;
  /** Vendida al costo: vale el costo estimado de la obra por sus m² de venta, y precioUsd no se usa. */
  alCosto?: boolean;
  compradorId: string | null;
  observaciones: string;
  /** La imagen de la unidad en Drive, para el resumen del comprador. No la toca guardarUnidad. */
  imagenDriveId?: string | null;
};

/**
 * Una unidad para marcar en la ficha de un inversor o comprador (pedido del
 * usuario, 14/12/2026: elegir ahí mismo qué unidades son suyas).
 */
export type UnidadParaElegir = {
  clave: string;
  rotulo: string;
  venta: number;
  precio: number | null;
  /** Cómo se vende hoy, y lo que valdría de cada forma: para elegirla en la ficha. */
  forma: FormaDePrecio;
  pactado: number | null;
  porM2: number | null;
  alCosto: number | null;
  /** Ya es suya. */
  suya: boolean;
};

/**
 * Cómo se define el valor de una unidad (pedido del usuario, 15/12/2026: "los
 * valores de las unidades pueden variar"): por sus m² al valor de la obra,
 * pactado a mano o al costo.
 */
export const FORMAS_DE_PRECIO = ["Por m²", "Pactado", "Al costo"] as const;
export type FormaDePrecio = (typeof FORMAS_DE_PRECIO)[number];

export function formaDePrecio(datos: Pick<DatosDeUnidad, "precioUsd" | "alCosto">): FormaDePrecio {
  return datos.alCosto ? "Al costo" : datos.precioUsd !== null ? "Pactado" : "Por m²";
}

/** Al costo: sus m² de venta por lo que cuesta cada m² de venta de la obra. */
export function precioAlCosto(medida: MedidaDeUnidad | null, costoM2VentaUsd: number | null): number | null {
  if (!medida || !costoM2VentaUsd) return null;
  return Math.round(medida.venta * costoM2VentaUsd);
}

/** El valor de una unidad, según cómo se vende. */
export function precioDeUnidad(
  datos: Pick<DatosDeUnidad, "precioUsd" | "alCosto">,
  medida: MedidaDeUnidad | null,
  valorM2Usd: number | null,
  costoM2VentaUsd: number | null
): number | null {
  if (datos.alCosto) return precioAlCosto(medida, costoM2VentaUsd);
  return datos.precioUsd ?? precioCalculado(medida, valorM2Usd);
}

/** El precio que sale solo: los m² de venta por el valor del m² de la obra. */
export function precioCalculado(medida: MedidaDeUnidad | null, valorM2Usd: number | null): number | null {
  if (!medida || !valorM2Usd) return null;
  return Math.round(medida.venta * valorM2Usd);
}
