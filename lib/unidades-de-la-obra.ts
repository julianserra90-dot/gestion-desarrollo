// SÓLO SERVIDOR.
import { getInversores } from "@/lib/inversores";
import { metrosPorPixel } from "@/lib/planta-dibujo";
import { porcentajesDeLaObra } from "@/lib/planta-superficies";
import { getPisos, getPlantas } from "@/lib/plantas";
import { createClient } from "@/lib/supabase/server";
import {
  claveDe,
  ESTADOS_DE_UNIDAD,
  TIPOS_DE_UNIDAD,
  tipoPorNombre,
  unidadesDelPlano,
  type DatosDeUnidad,
  type EstadoDeUnidad,
  type TipoDeUnidad,
  type UnidadDelPlano,
} from "@/lib/unidades-funcionales";

/** Una fila de la pantalla: la unidad del plano con lo cargado de ella. */
export type FilaDeUnidad = {
  /** Su piso y su nombre: con qué se la encuentra. */
  clave: string;
  delPlano: UnidadDelPlano | null;
  /** Lo cargado, o lo de una unidad que todavía no se tocó. */
  datos: Omit<DatosDeUnidad, "id"> & { id: string | null };
};

function deLaLista<T extends string>(lista: readonly T[], valor: string, siNo: T): T {
  return (lista as readonly string[]).includes(valor) ? (valor as T) : siNo;
}

/**
 * Las unidades de la obra: las del plano, cada una con lo cargado, y aparte
 * las cargadas que ya no están en el plano (se borró o se renombró su
 * superficie), para no perder lo que se puso en ellas.
 */
export async function getUnidadesDeLaObra(obra: {
  id: string;
  venta_pct_cubierta?: number | null;
  venta_pct_semicubierta?: number | null;
  venta_pct_descubierta?: number | null;
}) {
  const supabase = await createClient();
  const [plantas, pisos, compradores, { data: filas, error }] = await Promise.all([
    getPlantas(obra.id),
    getPisos(obra.id),
    getInversores(obra.id),
    supabase
      .from("unidades")
      .select("id, piso, nombre, tipo, estado, precio_usd, comprador_id, observaciones")
      .eq("obra_id", obra.id),
  ]);
  if (error) console.error("getUnidadesDeLaObra:", error.message);

  const delPlano = unidadesDelPlano(
    plantas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      repeticiones: p.repeticiones,
      mpp: metrosPorPixel(p.escala),
      superficies: p.dibujo.superficies,
    })),
    pisos,
    porcentajesDeLaObra(obra)
  );

  const cargadas = new Map<string, DatosDeUnidad>(
    (filas ?? []).map((f) => {
      const datos: DatosDeUnidad = {
        id: f.id,
        piso: f.piso,
        nombre: f.nombre,
        tipo: deLaLista<TipoDeUnidad>(TIPOS_DE_UNIDAD, f.tipo, "Departamento"),
        estado: deLaLista<EstadoDeUnidad>(ESTADOS_DE_UNIDAD, f.estado, "Disponible"),
        precioUsd: f.precio_usd === null ? null : Number(f.precio_usd),
        compradorId: f.comprador_id,
        observaciones: f.observaciones ?? "",
      };
      return [claveDe(datos), datos];
    })
  );

  const enElPlano: FilaDeUnidad[] = delPlano.map((u) => {
    const clave = claveDe(u);
    return {
      clave,
      delPlano: u,
      datos: cargadas.get(clave) ?? {
        id: null,
        piso: u.piso,
        nombre: u.nombre,
        tipo: tipoPorNombre(u.nombre),
        estado: "Disponible",
        precioUsd: null,
        compradorId: null,
        observaciones: "",
      },
    };
  });
  const claves = new Set(enElPlano.map((f) => f.clave));
  const fueraDelPlano: FilaDeUnidad[] = [...cargadas.entries()]
    .filter(([clave]) => !claves.has(clave))
    .map(([clave, datos]) => ({ clave, delPlano: null, datos }));

  return {
    enElPlano,
    fueraDelPlano,
    compradores: compradores.filter((c) => c.tipo === "Comprador"),
    pisos,
  };
}
