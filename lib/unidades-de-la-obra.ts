// SÓLO SERVIDOR.
import { getInversores } from "@/lib/inversores";
import { esquinaDeLasGuiadas, type Modelo, modeloDePlanta } from "@/lib/planta-3d";
import { metrosPorPixel } from "@/lib/planta-dibujo";
import { porcentajesDeLaObra } from "@/lib/planta-superficies";
import { getPisos, getPlantas, getTiposDeMuroDeObra } from "@/lib/plantas";
import { createClient } from "@/lib/supabase/server";
import { conSusTipos } from "@/lib/tipos-de-muro";
import {
  claveDe,
  ESTADOS_DE_UNIDAD,
  formaDePrecio,
  precioAlCosto,
  precioCalculado,
  precioDeUnidad,
  limpiarTipo,
  tipoPorNombre,
  unidadesDelPlano,
  type DatosDeUnidad,
  type EstadoDeUnidad,
  type UnidadDelPlano,
  type UnidadParaElegir,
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
  const [plantas, pisos, compradores, { data: filas, error }, { data: imagenes }, { data: alCosto }] = await Promise.all([
    getPlantas(obra.id),
    getPisos(obra.id),
    getInversores(obra.id),
    supabase
      .from("unidades")
      .select("id, piso, nombre, tipo, estado, precio_usd, comprador_id, observaciones")
      .eq("obra_id", obra.id),
    // Aparte: sin la migración de la imagen, falla sólo esto y no las unidades.
    supabase.from("unidades").select("id, imagen_drive_id").eq("obra_id", obra.id).not("imagen_drive_id", "is", null),
    // Lo mismo con las vendidas al costo.
    supabase.from("unidades").select("id").eq("obra_id", obra.id).eq("al_costo", true),
  ]);
  const imagenDe = new Map((imagenes ?? []).map((i) => [i.id, i.imagen_drive_id]));
  const vendidasAlCosto = new Set((alCosto ?? []).map((u) => u.id));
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
        tipo: limpiarTipo(f.tipo ?? "") || "Departamento",
        estado: deLaLista<EstadoDeUnidad>(ESTADOS_DE_UNIDAD, f.estado, "Disponible"),
        precioUsd: f.precio_usd === null ? null : Number(f.precio_usd),
        alCosto: vendidasAlCosto.has(f.id),
        compradorId: f.comprador_id,
        observaciones: f.observaciones ?? "",
        imagenDriveId: imagenDe.get(f.id) ?? null,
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
    // Inversores también: a uno se le puede pagar con una unidad.
    compradores,
    pisos,
    plantas,
  };
}

/**
 * Las unidades que se pueden marcar en una ficha: las libres y las que ya son
 * suyas. Las de otro no aparecen, para no sacárselas sin querer.
 */
export function unidadesParaElegir(
  unidades: Awaited<ReturnType<typeof getUnidadesDeLaObra>>,
  inversorId: string | null,
  valorM2: number | null,
  costoM2Venta: number | null
): UnidadParaElegir[] {
  return unidades.enElPlano.flatMap((f) => {
    const u = f.delPlano;
    if (!u) return [];
    const suya = inversorId !== null && f.datos.compradorId === inversorId;
    const libre = f.datos.compradorId === null && f.datos.estado !== "No a la venta";
    if (!suya && !libre) return [];
    return [
      {
        clave: f.clave,
        rotulo: u.rotulo,
        venta: u.medida.venta,
        precio: precioDeUnidad(f.datos, u.medida, valorM2, costoM2Venta),
        forma: formaDePrecio(f.datos),
        pactado: f.datos.precioUsd,
        porM2: precioCalculado(u.medida, valorM2),
        alCosto: precioAlCosto(u.medida, costoM2Venta),
        suya,
      },
    ];
  });
}

/** Una huella en metros, como la del 3D: x0, y0, x1, y1… */
type Huella = { puntos: number[]; desde: number; hasta: number };

/** Lo que el 3D de ventas necesita del edificio, ya en metros. */
export type EdificioDeVenta = {
  pisos: { numero: number; cota: number; altura: number; planta: string }[];
  /** Los muros de cada planta, para ubicarse. */
  muros: Record<string, Huella[]>;
  /** La huella de cada superficie de venta, por planta y por su id. */
  superficies: Record<string, Record<string, number[]>>;
};

/**
 * El edificio para el 3D de ventas (pedido del usuario, 13/12/2026: las
 * ventas en un 3D propio, en Unidades): sólo los muros, para ubicarse, y la
 * huella de cada superficie de venta. Sale del mismo modelo que el 3D de la
 * obra, así cada unidad cae donde está.
 */
export async function getEdificioDeVenta(
  obra: Parameters<typeof getUnidadesDeLaObra>[0],
  plantas: Awaited<ReturnType<typeof getPlantas>>,
  pisos: Awaited<ReturnType<typeof getPisos>>
): Promise<EdificioDeVenta> {
  const tipos = new Map((await getTiposDeMuroDeObra(obra.id)).map((t) => [t.id, t]));
  // Las que tienen punto guía, por él; las que no, por su esquina contra la
  // de ésas: como en el 3D de la obra.
  const delEdificio = plantas
    .filter((p) => p.escala && pisos.some((piso) => piso.plantaId === p.id))
    .sort((a, b) => Number(b.dibujo.guia !== null) - Number(a.dibujo.guia !== null));
  const porGuia = delEdificio.length > 0 && delEdificio.every((p) => p.dibujo.guia !== null);
  const algunaConGuia = delEdificio.some((p) => p.dibujo.guia !== null);
  const modelosGuiados: Modelo[] = [];
  let esquina: { x: number; y: number } | null | undefined;

  const muros: EdificioDeVenta["muros"] = {};
  const superficies: EdificioDeVenta["superficies"] = {};
  for (const planta of delEdificio) {
    const suPiso = pisos.find((p) => p.plantaId === planta.id);
    if (!suPiso) continue;
    const conGuia = planta.dibujo.guia !== null;
    // Las guiadas van primero: al llegar a la primera sin punto guía, su
    // esquina ya está.
    if (!conGuia && esquina === undefined) esquina = porGuia ? null : esquinaDeLasGuiadas(modelosGuiados);
    const modelo = modeloDePlanta(
      { ...planta, dibujo: { ...planta.dibujo, muros: conSusTipos(planta.dibujo.muros, tipos) } },
      suPiso.altura,
      new Map(),
      tipos,
      new Map(),
      new Set(),
      conGuia ? algunaConGuia : esquina ? { esquina } : false,
      porcentajesDeLaObra(obra)
    );
    if (!modelo) continue;
    if (conGuia) modelosGuiados.push(modelo);
    muros[planta.id] = modelo.solidos
      .filter((s) => s.clase === "muro")
      .map((s) => ({ puntos: s.puntos, desde: s.desde, hasta: s.hasta }));
    superficies[planta.id] = Object.fromEntries(
      modelo.solidos
        .filter((s) => s.objeto.startsWith("superficie:"))
        .map((s) => [s.objeto.slice("superficie:".length), s.puntos])
    );
  }

  return {
    pisos: pisos.flatMap((p) =>
      p.plantaId && muros[p.plantaId]
        ? [{ numero: p.numero, cota: p.cota, altura: p.altura, planta: p.plantaId }]
        : []
    ),
    muros,
    superficies,
  };
}
