import AppShell from "@/components/AppShell";
import BotonDefinirPisos from "@/components/BotonDefinirPisos";
import Edificio3D, { type PisoEn3D, type TareaDeAvance } from "@/components/Edificio3D";
import ObraSidebar from "@/components/ObraSidebar";
import Volver from "@/components/Volver";
import * as ui from "@/components/ui";
import * as mesa from "@/lib/mesa-tecnica";
import { getObraPorSlug } from "@/lib/obras";
import { porcentajesDeLaObra } from "@/lib/planta-superficies";
import { esquinaDeLasGuiadas, type Modelo, modeloDePlanta } from "@/lib/planta-3d";
import { vigasSobre } from "@/lib/planta-estructura";
import { conTareaEfectiva, tareasDeBoca } from "@/lib/planta-electricidad";
import {
  getPisos,
  getPlantas,
  getSubtareas,
  getTareasDelCatalogo,
  getTiposDeMuroDeObra,
} from "@/lib/plantas";
import { createClient } from "@/lib/supabase/server";
import { conSusTipos } from "@/lib/tipos-de-muro";
import { editarEnPlanta, guardarPisos, marcarEnElPlano, pintarEnPlanta } from "../actions";

/**
 * El edificio en 3D: cada piso de la obra con la planta que le toca, a su
 * nivel.
 *
 * Los sólidos se arman acá, en el servidor (`modeloDePlanta`), y al visor le
 * llegan hechos: así el navegador no baja los dibujos enteros ni rehace las
 * cuentas, y lo que se ve es lo mismo que se computa.
 *
 * Muestra lo **guardado**: un dibujo abierto en el editor con cambios sin
 * guardar no está acá todavía.
 */
export default async function Edificio3DPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string }>;
  /**
   * `desde`: la planta de la que se vino, o "computo", para poder volver.
   * `tarea`, `nivel` y `cosa`: con qué abre —una tarea del cómputo, un
   * piso por su nombre y una pieza por el suyo—, para ver de dónde sale lo
   * que el plano le pasó al cómputo.
   */
  searchParams: Promise<{ desde?: string; tarea?: string; nivel?: string; cosa?: string; modo?: string }>;
}) {
  const { obraId } = await params;
  const { desde, tarea, nivel, cosa, modo } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const [plantas, pisosDeObra, tareasDelCatalogo, tiposDeLaObra, subtareas] = await Promise.all([
    getPlantas(obra.id),
    getPisos(obra.id),
    getTareasDelCatalogo(),
    getTiposDeMuroDeObra(obra.id),
    getSubtareas(),
  ]);
  const mapaDeTipos = new Map(tiposDeLaObra.map((t) => [t.id, t]));
  const plantaDeOrigen = desde ? plantas.find((p) => p.id === desde) ?? null : null;
  // Cómo se llama cada tarea del catálogo: es lo que dice de qué está hecho
  // un muro o qué capas lleva un piso al tocarlo.
  const nombres = new Map(tareasDelCatalogo.map((t) => [t.id, t.nombre]));
  // Lo que reviste no se pinta: el bote arranca donde termina.
  const tareasElectricas = tareasDeBoca(tareasDelCatalogo);
  const revestimientos = new Set(tareasDelCatalogo.filter((t) => t.rubro === "Revestimientos").map((t) => t.id));

  // Las que tienen punto guía se apilan por él. Si a alguna le falta, ésa
  // apoya su esquina en la de las que sí, ya alineadas: antes una sola sin él
  // dejaba a todas por su esquina, y las que no ocupan lo mismo —las bases,
  // las vigas de fundación— quedaban corridas (pedido del usuario, 29/12/2026).
  const delEdificio = plantas.filter((p) => p.escala && pisosDeObra.some((piso) => piso.plantaId === p.id));
  const sinGuia = delEdificio.filter((p) => p.dibujo.guia === null).map((p) => p.nombre);
  const porGuia = delEdificio.length > 0 && sinGuia.length === 0;
  const algunaConGuia = delEdificio.some((p) => p.dibujo.guia !== null);

  // El modelo de cada planta que algún piso usa, una sola vez: primero las que
  // tienen punto guía, que dan la esquina para las demás.
  const modelos: Record<string, Modelo> = {};
  const conPiso = plantas.filter((p) => pisosDeObra.some((piso) => piso.plantaId === p.id));
  const guiadas = conPiso.filter((p) => p.dibujo.guia !== null);
  const armar = (planta: (typeof plantas)[number], apilado: Parameters<typeof modeloDePlanta>[6]) => {
    const suPiso = pisosDeObra.find((p) => p.plantaId === planta.id);
    if (!suPiso) return;
    // Los muros con lo de su tipo al día: su revestimiento es la piel que se
    // dibuja delante del hormigón.
    // Y las cajas sin tarea con la de su símbolo, como en el cómputo.
    const conTipos = {
      ...planta,
      dibujo: {
        ...planta.dibujo,
        muros: conSusTipos(planta.dibujo.muros, mapaDeTipos),
        electricidad: {
          ...planta.dibujo.electricidad,
          bocas: conTareaEfectiva(planta.dibujo.electricidad.bocas, tareasElectricas),
        },
      },
    };
    const modelo = modeloDePlanta(
      conTipos,
      suPiso.altura,
      nombres,
      mapaDeTipos,
      subtareas,
      revestimientos,
      apilado,
      porcentajesDeLaObra(obra),
      vigasSobre(planta, plantas, pisosDeObra)
    );
    if (modelo && modelo.solidos.length > 0) modelos[planta.id] = modelo;
  };
  for (const planta of guiadas) armar(planta, algunaConGuia);
  const esquina = porGuia ? null : esquinaDeLasGuiadas(guiadas.map((p) => modelos[p.id] ?? null));
  for (const planta of conPiso) if (planta.dibujo.guia === null) armar(planta, esquina ? { esquina } : false);

  // El avance: las tareas que el dibujo lleva, con su rubro y lo que el
  // cómputo tiene de cada una, y lo ya marcado como hecho, piso por piso.
  const supabase = await createClient();
  const [{ data: items }, { data: marcadas, error: alLeerMarcas }, { data: cargadas }] = await Promise.all([
    supabase
      .from("computo_items")
      .select("tarea_id, unidad, cantidad")
      .eq("obra_id", obra.id)
      .not("tarea_id", "is", null),
    supabase
      .from("avances_del_plano")
      .select("planta_id, piso, objeto, tarea_id, cantidad, fecha")
      .eq("obra_id", obra.id),
    // Lo cargado a mano por tarea en Avances: suma con lo marcado acá.
    supabase.from("avances_de_tarea").select("tarea_id, cantidad, piso").eq("obra_id", obra.id),
  ]);
  // Por tarea y por piso; "" es sin piso.
  const aMano: Record<string, Record<string, number>> = {};
  for (const c of cargadas ?? []) {
    const dePiso = (aMano[c.tarea_id] ??= {});
    const clave = c.piso === null ? "" : String(c.piso);
    dePiso[clave] = (dePiso[clave] ?? 0) + Number(c.cantidad);
  }
  // Sin la tabla todavía —la migración sin aplicar—, no hay nada marcado.
  if (alLeerMarcas) console.error("avances_del_plano:", alLeerMarcas.message);
  // Todo el catálogo: una abertura lleva tareas por unidad o por metro.
  const catalogo = new Map(tareasDelCatalogo.map((t) => [t.id, t]));
  const madreDe = new Map<string, string>();
  for (const [madre, hijas] of subtareas) for (const hija of hijas) madreDe.set(hija, madre);
  const enComputo = new Map<string, { unidad: string; cantidad: number }>();
  for (const i of items ?? []) {
    if (!i.tarea_id) continue;
    const ya = enComputo.get(i.tarea_id);
    enComputo.set(i.tarea_id, { unidad: ya?.unidad ?? i.unidad, cantidad: (ya?.cantidad ?? 0) + Number(i.cantidad) });
  }
  const usadas = new Set(
    Object.values(modelos).flatMap((m) => Object.values(m.objetos).flatMap((f) => (f.tareas ?? []).map((t) => t.tarea)))
  );
  const tareasDeAvance: TareaDeAvance[] = Array.from(usadas, (id) => {
    const delCatalogo = catalogo.get(id);
    const computada = enComputo.get(id);
    return {
      id,
      nombre: delCatalogo?.nombre ?? nombres.get(id) ?? "Tarea que ya no está en el catálogo",
      rubro: delCatalogo?.rubro ?? "Sin rubro",
      unidad: computada?.unidad ?? delCatalogo?.unidad ?? "m²",
      enComputo: computada !== undefined,
      madre: madreDe.get(id) ?? null,
    };
  });
  // Por rubro y por nombre, cada subtarea detrás de su madre.
  const nombreDe = (id: string) => catalogo.get(id)?.nombre ?? "";
  tareasDeAvance.sort(
    (a, b) =>
      a.rubro.localeCompare(b.rubro, "es") ||
      nombreDe(a.madre ?? a.id).localeCompare(nombreDe(b.madre ?? b.id), "es") ||
      Number(a.madre !== null) - Number(b.madre !== null) ||
      a.nombre.localeCompare(b.nombre, "es")
  );
  // Lo que ofrece el bote de pintura: las pinturas del catálogo y, debajo de
  // cada una, sus subtareas. Con el látex va su enduido solo; el enduido solo
  // es para la pared que no se pinta —el fondo de un mueble—.
  const pinturas = tareasDelCatalogo
    .filter((t) => t.rubro === "Pintura" && t.unidad === "m²" && !madreDe.has(t.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    .flatMap((t) => [
      { id: t.id, nombre: t.nombre, madre: null as string | null },
      ...(subtareas.get(t.id) ?? [])
        .map((id) => catalogo.get(id))
        .filter((h): h is NonNullable<typeof h> => h !== undefined && h.unidad === "m²")
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
        .map((h) => ({ id: h.id, nombre: h.nombre, madre: t.id as string | null })),
    ]);

  const marcas = (marcadas ?? []).map((m) => ({
    planta: m.planta_id,
    piso: m.piso,
    objeto: m.objeto,
    tarea: m.tarea_id,
    cantidad: Number(m.cantidad),
    fecha: m.fecha,
  }));

  const pisos: PisoEn3D[] = pisosDeObra.map((p) => ({
    numero: p.numero,
    nombre: p.nombre,
    cota: p.cota,
    planta: p.plantaId,
  }));

  // Lo que falta para que el edificio esté entero: un piso que no aparece no
  // puede parecer que no existe. Se dice en el botón de los pisos, que es
  // donde se arregla.
  const sinPlanta = pisosDeObra.filter((p) => p.plantaId === null).length;
  const sinDibujo = pisosDeObra.filter(
    (p) => p.plantaId !== null && modelos[p.plantaId] === undefined
  ).length;
  const hayAlgo = pisos.some((p) => p.planta !== null && modelos[p.planta] !== undefined);

  // El volver de arriba va a la lista de plantas, o al cómputo si se vino de
  // ahí. A la planta que se estaba dibujando se vuelve con el 2D, abajo a la
  // derecha del modelo: el mismo lugar donde la planta tiene su 3D.
  // Desde el avance de un rubro ("avance:<rubro>"), de vuelta a él.
  const rubroDeVuelta = desde?.startsWith("avance:") ? desde.slice("avance:".length) : null;
  const vuelta =
    desde === "computo"
      ? { href: `/obras/${obra.slug}/presupuestos/computo`, nombre: "Cómputo" }
      : rubroDeVuelta && /^[0-9a-f-]{36}$/i.test(rubroDeVuelta)
        ? { href: `/obras/${obra.slug}/avances/${rubroDeVuelta}`, nombre: "Avance" }
        : { href: `/obras/${obra.slug}/plantas`, nombre: "Plantas" };

  const porque = [
    sinPlanta > 0 &&
      `${sinPlanta} ${sinPlanta === 1 ? "piso no tiene" : "pisos no tienen"} planta asignada`,
    sinDibujo > 0 &&
      `${sinDibujo} ${sinDibujo === 1 ? "piso tiene" : "pisos tienen"} una planta sin escala o sin dibujar`,
  ]
    .filter(Boolean)
    .join(", y ");

  const definirPisos = (
    <BotonDefinirPisos
      key="definir-pisos"
      aspecto={mesa.botonDeMesa}
      faltan={{
        cuantos: sinPlanta + sinDibujo,
        porque: `${porque}: no ${sinPlanta + sinDibujo === 1 ? "aparece" : "aparecen"} en el 3D.`,
      }}
      pisos={pisosDeObra}
      plantas={plantas.map((p) => ({ id: p.id, nombre: p.nombre }))}
      guardar={guardarPisos.bind(null, obra.slug, obra.id)}
    />
  );

  const cabecera = (
    <div key="cabecera" style={lado}>
      <Volver key="volver" href={vuelta.href} aspecto={mesa.volverDeMesa}>
        {vuelta.nombre}
      </Volver>
      <h2 key="titulo" style={titulo}>{obra.nombre}</h2>
      {/* Con más de una planta, cómo se alinean: el punto guía se marca en el
          editor, y la que no lo tiene va por su esquina. */}
      {delEdificio.length > 1 && !porGuia && (
        <span
          key="guia"
          style={avisoDeGuia}
          title="Marcá el mismo punto en cada planta con la herramienta Punto guía del editor, y el 3D las apila por ahí."
        >
          {algunaConGuia ? "Sin punto guía, van por su esquina:" : "Apiladas por su esquina: falta el punto guía en"}{" "}
          {sinGuia.join(", ")}
        </span>
      )}
    </div>
  );

  return (
    <AppShell
      pantallaCompleta
      sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="plantas" />}
    >
      <div style={marco}>
        {/* Con el edificio a la vista, la barra es la del visor: volver y el
            título a la izquierda, y a la derecha lo suyo y los pisos. */}
        {!hayAlgo && (
          <div style={barra}>
            {cabecera}
            {definirPisos}
          </div>
        )}

        {hayAlgo ? (
          <Edificio3D
            modelos={modelos}
            pisos={pisos}
            rutaDePlantas={`/obras/${obra.slug}/plantas`}
            editar={editarEnPlanta.bind(null, obra.slug)}
            tareasDeAvance={tareasDeAvance}
            marcas={marcas}
            marcar={marcarEnElPlano.bind(null, obra.id)}
            inicial={{ tarea: tarea ?? null, nivel: nivel ?? null, cosa: cosa ?? null, pintar: modo === "pintar" }}
            pinturas={pinturas}
            pintar={pintarEnPlanta}
            aMano={aMano}
            cabecera={cabecera}
            acciones={definirPisos}
            plantaDeOrigen={
              plantaDeOrigen
                ? {
                    href: `/obras/${obra.slug}/plantas/${plantaDeOrigen.id}`,
                    nombre: plantaDeOrigen.nombre || "la planta",
                  }
                : undefined
            }
          />
        ) : (
          <p style={{ ...ui.vacio, margin: "24px" }}>
            {pisosDeObra.length === 0
              ? "Todavía no hay pisos definidos en esta obra: definilos para decir a qué nivel va cada planta."
              : sinPlanta === pisosDeObra.length
                ? // Lo que pasa casi siempre al empezar (16/12/2026): la planta
                  // está dibujada pero ningún piso la tiene elegida.
                  "Ningún piso tiene una planta asignada: elegila en Definir pisos."
                : "Ningún piso tiene todavía una planta dibujada y con escala."}
          </p>
        )}
      </div>
    </AppShell>
  );
}

/** Como el editor: la mesa técnica, que ocupa la ventana (lib/mesa-tecnica.ts). */
const marco = {
  ...mesa.marcoDeMesa,
  minHeight: "480px",
};

/** Sin edificio que mostrar: la barra de título sola, con los pisos a la derecha. */
const barra = {
  ...mesa.barraDeTitulo,
  justifyContent: "space-between",
};

const lado = {
  display: "flex",
  alignItems: "center",
  gap: "14px",
  minWidth: 0,
};

const titulo = {
  ...mesa.rutaDeMesa,
  color: mesa.MESA.tinta,
  fontWeight: 600,
};

const avisoDeGuia = {
  minWidth: 0,
  overflow: "hidden" as const,
  textOverflow: "ellipsis" as const,
  whiteSpace: "nowrap" as const,
  fontSize: "12px",
  color: "#92400e",
};
