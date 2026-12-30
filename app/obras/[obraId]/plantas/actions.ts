"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Json } from "@/lib/database.types";
import { carpetaDrive } from "@/lib/carpetas-drive";
import { eliminarArchivo, subirArchivo } from "@/lib/drive";
import { capasAlDibujo, soloNucleo, tieneCapasDeAntes } from "@/lib/capas-al-dibujo";
import { getPase, type Pase } from "@/lib/pase-al-computo";
import { todasLasFilas } from "@/lib/paginar";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { leerPisos } from "@/lib/pisos";
import { escalaHeredada, leerDibujo, leerEscala, leerTiposDeAbertura, metrosPorPixel } from "@/lib/planta-dibujo";
import { type Pincelada, pintar } from "@/lib/planta-pintura";
import { getPisos, getPlantas, getSubtareas, getTiposDeMuroDeObra } from "@/lib/plantas";
import { cantidadEnUnidad } from "@/lib/avance-del-plano";
import { modeloDePlanta } from "@/lib/planta-3d";
import { columnaDelEdificio, vigasSobre } from "@/lib/planta-estructura";
import { aplicarCambio } from "@/lib/planta-edicion";
import { conSusTipos, leerComposicion, medidasDelMuro } from "@/lib/tipos-de-muro";
import { createClient } from "@/lib/supabase/server";
import { recalcularSuperficiesDeLasPlantas } from "@/lib/superficies-de-plantas";
import { rehacerCargasDelRubro } from "@/lib/avance-del-rubro";
import { PIEZAS_DE_ARMADO } from "@/lib/planta-electricidad";
import { alternarTarea, guardarDesgloseDe, type RenglonParaGuardar } from "../presupuestos/computo/actions";

type Resultado = { error?: string };

/** De piso a techo: entre un entrepiso bajo y un local de doble altura. */
function alturaValida(valor: unknown): number | null {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 && n < 100 ? n : null;
}

/** Más que esto no es un archivo de líneas de una planta: algo se coló. */
const LINEAS_MAXIMO = 20 * 1024 * 1024;

/**
 * El archivo con las líneas del DWG (`FondoCad`, comprimido), si vino y es
 * razonable; null si no vino. Un string de error si vino roto.
 */
function lineasDelFormulario(formData: FormData): File | null | string {
  const lineas = formData.get("lineas");
  if (lineas === null) return null;
  if (!(lineas instanceof File) || lineas.size === 0 || lineas.size > LINEAS_MAXIMO) {
    return "Las líneas del DWG no llegaron bien. Probá de nuevo.";
  }
  return lineas;
}

function repeticionesValidas(valor: unknown): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= 200 ? n : null;
}

/**
 * Da de alta una planta con su plano.
 *
 * La imagen llega ya convertida: si se eligió un PDF, el navegador dibujó la
 * página y mandó eso (`NuevaPlantaForm`). Por eso acá sólo se aceptan
 * imágenes, y el ancho y el alto vienen del formulario, que es quien la tuvo
 * abierta: son el sistema de coordenadas del dibujo.
 *
 * Si viene de un DWG o un DXF, trae su escala —sale de las unidades del
 * archivo— y sus líneas, que se suben a Drive junto a la imagen
 * (`lineas_drive_id`). Esa escala gana: es la del archivo, no una supuesta.
 *
 * Si no, y otra planta de la obra ya tiene escala y se le puede pasar
 * (`escalaHeredada`: los dos PDF con su densidad, o dos imágenes del mismo
 * tamaño), la nueva arranca con ésa —pedido del usuario: el plano de otro piso
 * tiene que llegar en la misma escala—. Supone que los dos planos están
 * dibujados a la misma escala; si no, se marca de nuevo y la reemplaza.
 *
 * Devuelve el id de la planta creada, y de qué planta tomó la escala, o el
 * error.
 */
export async function crearPlanta(
  formData: FormData
): Promise<Resultado & { id?: string; escalaDe?: string }> {
  const slug = String(formData.get("slug") ?? "");
  const obraId = String(formData.get("obra_id") ?? "");
  const nombre = String(formData.get("nombre") ?? "").trim();
  const altura = alturaValida(formData.get("altura"));
  const repeticiones = repeticionesValidas(formData.get("repeticiones"));
  const ancho = Math.round(Number(formData.get("imagen_ancho")));
  const alto = Math.round(Number(formData.get("imagen_alto")));
  const densidad = Number(formData.get("imagen_px_por_punto"));
  const pxPorPunto = Number.isFinite(densidad) && densidad > 0 ? densidad : null;
  const imagen = formData.get("imagen");
  const lineas = lineasDelFormulario(formData);
  let escalaDelArchivo = null;
  try {
    escalaDelArchivo = leerEscala(JSON.parse(String(formData.get("escala") ?? "null")));
  } catch {
    // Sin escala: se hereda o se marca, como un PDF.
  }

  // Se valida antes de subir nada: un plano pesa, y no tiene sentido mandarlo
  // a Drive para después rebotar por un campo vacío.
  if (!nombre) return { error: "Poné el nombre de la planta (Planta baja, Planta tipo...)." };
  if (altura === null) return { error: "La altura de piso a techo tiene que ser un número mayor que cero." };
  if (repeticiones === null) return { error: "Los pisos iguales tienen que ser un número entero, de 1 en adelante." };
  if (!(imagen instanceof File) || imagen.size === 0) {
    return { error: "Elegí el plano: un PDF o una imagen." };
  }
  if (!imagen.type.startsWith("image/")) {
    return { error: "El plano no llegó como imagen. Probá de nuevo o subilo como JPG o PNG." };
  }
  if (!(ancho > 0) || !(alto > 0)) {
    return { error: "No se pudo leer el tamaño del plano. Probá de nuevo." };
  }
  if (typeof lineas === "string") return { error: lineas };

  let subida;
  try {
    subida = await subirArchivo({
      archivo: imagen,
      nombre: imagen.name,
      obraSlug: slug,
      carpeta: carpetaDrive.plano(),
    });
  } catch (e) {
    return { error: `No se pudo subir el plano: ${e instanceof Error ? e.message : "error"}` };
  }

  let subidaDeLineas = null;
  if (lineas) {
    try {
      subidaDeLineas = await subirArchivo({
        archivo: lineas,
        nombre: lineas.name,
        obraSlug: slug,
        carpeta: carpetaDrive.plano(),
      });
    } catch (e) {
      await eliminarArchivo(subida.id).catch(() => {});
      return { error: `No se pudieron subir las líneas del DWG: ${e instanceof Error ? e.message : "error"}` };
    }
  }

  const supabase = await createClient();

  // La del archivo, o la de la primera planta de la obra que se la pueda pasar.
  let escala = escalaDelArchivo;
  let escalaDe: string | undefined;
  for (const otra of escala ? [] : await getPlantas(obraId)) {
    const heredada = escalaHeredada(
      { escala: otra.escala, ...otra.imagen },
      { ancho, alto, pxPorPunto }
    );
    if (heredada) {
      escala = heredada;
      escalaDe = otra.nombre;
      break;
    }
  }

  const { data: planta, error } = await supabase
    .from("plantas")
    .insert({
      obra_id: obraId,
      nombre,
      altura,
      repeticiones,
      imagen_drive_id: subida.id,
      imagen_nombre: imagen.name,
      imagen_mime: subida.mimeType,
      imagen_ancho: ancho,
      imagen_alto: alto,
      imagen_px_por_punto: pxPorPunto,
      escala,
      lineas_drive_id: subidaDeLineas?.id ?? null,
    })
    .select("id")
    .single();

  if (error || !planta) {
    // Que no quede en Drive un plano que ninguna planta nombra.
    await eliminarArchivo(subida.id).catch(() => {});
    if (subidaDeLineas) await eliminarArchivo(subidaDeLineas.id).catch(() => {});
    return {
      error: error?.message ?? sinPermisoPara("crear plantas en esta obra"),
    };
  }

  revalidatePath("/", "layout");
  // Sin `redirect`: esto se llama desde el formulario, que es quien navega al
  // editor. Así el formulario sabe si terminó bien o si tiene que mostrar un
  // error, sin distinguir una redirección de una falla.
  return { id: planta.id, escalaDe };
}

export type PlantaParaGuardar = {
  nombre: string;
  altura: number;
  repeticiones: number;
  escala: unknown;
  dibujo: unknown;
};

/**
 * Guarda la planta entera: sus datos, la escala y el dibujo.
 *
 * Va todo junto porque en pantalla es un solo "Guardar": la altura cambia los
 * m² de pared igual que mover un muro, y dos botones dejarían la mitad sin
 * guardar. El dibujo y la escala pasan por los mismos lectores que al abrir,
 * así lo que entra a la base es lo que después se va a poder leer.
 */
export async function guardarPlanta(
  slug: string,
  plantaId: string,
  datos: PlantaParaGuardar
): Promise<Resultado & { aviso?: string }> {
  const nombre = String(datos.nombre ?? "").trim();
  const altura = alturaValida(datos.altura);
  const repeticiones = repeticionesValidas(datos.repeticiones);

  if (!nombre) return { error: "La planta necesita un nombre." };
  if (altura === null) return { error: "La altura de piso a techo tiene que ser un número mayor que cero." };
  if (repeticiones === null) return { error: "Los pisos iguales tienen que ser un número entero, de 1 en adelante." };

  const supabase = await createClient();
  const dibujo = leerDibujo(datos.dibujo);

  const { data, error } = await supabase
    .from("plantas")
    .update({
      nombre,
      altura,
      repeticiones,
      escala: leerEscala(datos.escala) as Json,
      dibujo: dibujo as unknown as Json,
    })
    .eq("id", plantaId)
    .select("id, obra_id");

  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("modificar esta planta") };

  // Los m² de venta y de obra de la obra salen de todas las plantas: con
  // ésta cambiada —sus contornos, sus pisos iguales, su escala— se rehacen.
  const obraDeLaPlanta = data[0].obra_id;
  const superficies = await recalcularSuperficiesDeLasPlantas(obraDeLaPlanta);

  revalidatePath("/", "layout");

  // Las bocas de electricidad van solas al cómputo (pedido del usuario: "si
  // creo un tomacorriente, debería ver el rubro con su tarea"). Sólo ellas:
  // lo demás del plano sigue pasando con el botón. Si esta planta no tiene
  // bocas, igual hay que pasar cuando el cómputo tiene bocas del plano: se
  // pudo haber borrado la última.
  const obraId = obraDeLaPlanta;
  if (dibujo.electricidad.bocas.length > 0 || (await tieneBocasDelPlano(obraId))) {
    const pase = await pasarAlComputo(slug, obraId, true);
    if (pase.error) {
      return { aviso: `La planta se guardó, pero las bocas no llegaron al cómputo: ${pase.error}` };
    }
  }
  if (superficies.error) {
    return { aviso: `La planta se guardó, pero los m² de venta de la obra no se rehicieron: ${superficies.error}` };
  }
  return {};
}

/** Si el cómputo de la obra tiene renglones de bocas que vinieron del plano. */
async function tieneBocasDelPlano(obraId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("computo_item_medicion")
    .select("id, computo_items!inner(obra_id)")
    .eq("origen", "plano")
    .eq("etiqueta", "Bocas")
    .eq("computo_items.obra_id", obraId)
    .limit(1);
  // Ante la duda, se pasa: rehacer el pase de las bocas no rompe nada.
  if (error) return true;
  return (data ?? []).length > 0;
}

/**
 * Reemplaza el plano de una planta por el mismo girado, con su dibujo y su
 * escala ya girados (`planoGirado`, en el navegador, que es quien tiene la
 * imagen abierta).
 *
 * Primero sube la imagen nueva y escribe la planta; recién con eso bien,
 * borra la vieja de Drive. Si algo falla antes, la planta queda como estaba y
 * lo que sobra es, a lo sumo, una imagen suelta en Drive.
 *
 * Una planta que salió de un DWG manda también sus líneas giradas
 * (`fondoGirado`), que reemplazan a las de antes de la misma manera.
 */
export async function girarPlano(slug: string, plantaId: string, formData: FormData): Promise<Resultado> {
  const imagen = formData.get("imagen");
  const ancho = Math.round(Number(formData.get("imagen_ancho")));
  const alto = Math.round(Number(formData.get("imagen_alto")));
  let escala: unknown;
  let dibujo: unknown;
  try {
    escala = JSON.parse(String(formData.get("escala") ?? "null"));
    dibujo = JSON.parse(String(formData.get("dibujo") ?? "null"));
  } catch {
    return { error: "El dibujo girado no llegó bien. Probá de nuevo." };
  }
  if (!(imagen instanceof File) || imagen.size === 0 || !imagen.type.startsWith("image/")) {
    return { error: "El plano girado no llegó como imagen. Probá de nuevo." };
  }
  if (!(ancho > 0) || !(alto > 0)) return { error: "No se pudo leer el tamaño del plano girado." };
  const lineas = lineasDelFormulario(formData);
  if (typeof lineas === "string") return { error: lineas };

  const supabase = await createClient();
  const { data: antes } = await supabase
    .from("plantas")
    .select("imagen_drive_id, lineas_drive_id")
    .eq("id", plantaId)
    .maybeSingle();
  if (!antes) return { error: sinPermisoPara("modificar esta planta") };

  let subida;
  try {
    subida = await subirArchivo({ archivo: imagen, nombre: imagen.name, obraSlug: slug, carpeta: carpetaDrive.plano() });
  } catch (e) {
    return { error: `No se pudo subir el plano girado: ${e instanceof Error ? e.message : "error"}` };
  }
  let subidaDeLineas = null;
  if (lineas) {
    try {
      subidaDeLineas = await subirArchivo({ archivo: lineas, nombre: lineas.name, obraSlug: slug, carpeta: carpetaDrive.plano() });
    } catch (e) {
      await eliminarArchivo(subida.id).catch(() => {});
      return { error: `No se pudieron subir las líneas giradas: ${e instanceof Error ? e.message : "error"}` };
    }
  }

  const { data, error } = await supabase
    .from("plantas")
    .update({
      imagen_drive_id: subida.id,
      imagen_nombre: imagen.name,
      imagen_mime: subida.mimeType,
      imagen_ancho: ancho,
      imagen_alto: alto,
      escala: leerEscala(escala) as Json,
      dibujo: leerDibujo(dibujo) as unknown as Json,
      // Sin líneas nuevas quedan las que había: una planta de PDF no tiene.
      ...(subidaDeLineas ? { lineas_drive_id: subidaDeLineas.id } : {}),
    })
    .eq("id", plantaId)
    .select("id");

  if (error || noTocoNada(data)) {
    await eliminarArchivo(subida.id).catch(() => {});
    if (subidaDeLineas) await eliminarArchivo(subidaDeLineas.id).catch(() => {});
    return { error: error?.message ?? sinPermisoPara("modificar esta planta") };
  }

  await eliminarArchivo(antes.imagen_drive_id).catch(() => {});
  if (subidaDeLineas && antes.lineas_drive_id) await eliminarArchivo(antes.lineas_drive_id).catch(() => {});
  revalidatePath("/", "layout");
  return {};
}

/**
 * Guarda la definición de pisos de la obra, entera.
 *
 * Va la lista completa y no piso por piso porque así se edita: insertar uno
 * en el medio renumera a los de arriba y les corre la cota, y guardarlos de a
 * uno dejaría la obra, por un rato, con dos pisos en el mismo número.
 *
 * Primero se escriben los que quedan —por su número, que es lo que los
 * identifica— y recién después se borran los que sobran: si algo falla en el
 * medio, la obra queda con pisos de más, que se ve y se arregla, y no sin
 * ninguno.
 *
 * De paso deja al día `plantas.repeticiones`: cuántos pisos repiten una planta
 * es ahora cuántos pisos la tienen asignada, y todo lo que multiplica por los
 * pisos iguales —las medidas del edificio— sale de esa columna.
 */
export async function guardarPisos(
  slug: string,
  obraId: string,
  lista: unknown
): Promise<Resultado> {
  const leidos = leerPisos(lista);
  if ("error" in leidos) return { error: leidos.error };
  const { pisos } = leidos;

  const supabase = await createClient();

  // Qué plantas tenían pisos antes, para saber cuáles se quedan sin ninguno.
  const { data: previos } = await supabase
    .from("pisos")
    .select("planta_id")
    .eq("obra_id", obraId);

  if (pisos.length > 0) {
    const { data, error } = await supabase
      .from("pisos")
      .upsert(
        pisos.map((p) => ({
          obra_id: obraId,
          numero: p.numero,
          nombre: p.nombre,
          cota: p.cota,
          altura: p.altura,
          planta_id: p.plantaId,
        })),
        { onConflict: "obra_id,numero" }
      )
      .select("id");

    if (error) return { error: error.message };
    if (noTocoNada(data)) return { error: sinPermisoPara("definir los pisos de esta obra") };
  }

  // Los que ya no están en la lista.
  let sobrantes = supabase.from("pisos").delete().eq("obra_id", obraId);
  if (pisos.length > 0) {
    sobrantes = sobrantes.not("numero", "in", `(${pisos.map((p) => p.numero).join(",")})`);
  }
  const { error: alBorrar } = await sobrantes;
  if (alBorrar) return { error: alBorrar.message };

  // Cuántos pisos tiene cada planta. La que tenía y se quedó sin ninguno
  // vuelve a uno; la que nunca tuvo no se toca: conserva los "pisos iguales"
  // que se le cargaron a mano.
  const porPlanta = new Map<string, number>();
  for (const previo of previos ?? []) {
    if (previo.planta_id) porPlanta.set(previo.planta_id, 1);
  }
  const asignados = new Map<string, number>();
  for (const p of pisos) {
    if (p.plantaId) asignados.set(p.plantaId, (asignados.get(p.plantaId) ?? 0) + 1);
  }
  for (const [plantaId, cantidad] of asignados) porPlanta.set(plantaId, cantidad);
  for (const [plantaId, repeticiones] of porPlanta) {
    const { error } = await supabase
      .from("plantas")
      .update({ repeticiones })
      .eq("id", plantaId)
      .eq("obra_id", obraId);
    if (error) return { error: error.message };
  }

  // Con otros pisos iguales cambian los m² de venta que salen de las plantas.
  const superficies = await recalcularSuperficiesDeLasPlantas(obraId);

  revalidatePath("/", "layout");
  return superficies.error ? { error: superficies.error } : {};
}

/**
 * Suma a una planta una columna que viene de otra de la misma obra: la mitad
 * de "pasarla de piso". La otra mitad —sacarla de donde estaba— la hace el
 * editor, que es quien tiene esa planta abierta, y la guarda enseguida.
 *
 * La columna llega **en el edificio** (`columnaAlEdificio`): acá se la lleva
 * al plano de destino con su punto guía y su escala guardados. Pasa por el
 * lector del dibujo, como todo lo que entra a la base. Si ya estaba —se
 * repitió el pase—, se la reemplaza: no queda dos veces.
 */
export async function sumarColumnaAPlanta(
  origenId: string,
  destinoId: string,
  cruda: unknown
): Promise<Resultado> {
  if (!ES_ID.test(String(origenId)) || !ES_ID.test(String(destinoId)) || origenId === destinoId) {
    return { error: "Elegí otra planta para pasarla." };
  }
  const columna = leerDibujo({ estructura: { columnas: [cruda] } }).estructura.columnas[0];
  if (!columna) return { error: "Esa columna no se puede leer." };

  const supabase = await createClient();
  const { data: plantas, error: alLeer } = await supabase
    .from("plantas")
    .select("id, obra_id, dibujo, escala")
    .in("id", [origenId, destinoId]);
  if (alLeer) return { error: alLeer.message };
  const origen = plantas?.find((p) => p.id === origenId);
  const destino = plantas?.find((p) => p.id === destinoId);
  if (!origen || !destino || origen.obra_id !== destino.obra_id) {
    return { error: "No se encontró esa planta en la obra." };
  }

  const dibujo = leerDibujo(destino.dibujo);
  const enDestino = columnaDelEdificio(columna, {
    guia: dibujo.guia,
    giro: dibujo.giro,
    mpp: metrosPorPixel(leerEscala(destino.escala)),
  });
  if (!enDestino) return { error: "A esa planta le falta la escala o el punto guía: sin eso no se sabe dónde va." };

  const columnas = [...dibujo.estructura.columnas.filter((c) => c.id !== enDestino.id), enDestino];
  const { data, error } = await supabase
    .from("plantas")
    .update({ dibujo: { ...dibujo, estructura: { ...dibujo.estructura, columnas } } as unknown as Json })
    .eq("id", destinoId)
    .select("id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("modificar esa planta") };

  revalidatePath("/", "layout");
  return {};
}

/**
 * Cambia una medida de una cosa de una planta, desde el 3D.
 *
 * Lee el dibujo guardado, le aplica el cambio (`aplicarCambio`, que es quien
 * decide qué se puede tocar) y lo vuelve a guardar. Va contra lo guardado y
 * no contra lo que haya abierto en un editor: si la misma planta está abierta
 * con cambios sin guardar, al guardarla ahí se pisa esto.
 */
export async function editarEnPlanta(
  slug: string,
  plantaId: string,
  objeto: string,
  clave: string,
  valor: number | null
): Promise<Resultado> {
  const supabase = await createClient();

  const { data: planta, error: alLeer } = await supabase
    .from("plantas")
    .select("dibujo")
    .eq("id", plantaId)
    .maybeSingle();

  if (alLeer) return { error: alLeer.message };
  if (!planta) return { error: "No se encontró la planta." };

  const resultado = aplicarCambio(
    leerDibujo(planta.dibujo),
    String(objeto),
    String(clave),
    valor === null ? null : Number(valor)
  );
  if ("error" in resultado) return { error: resultado.error };

  const { data, error } = await supabase
    .from("plantas")
    .update({ dibujo: resultado.dibujo as unknown as Json })
    .eq("id", plantaId)
    .select("id");

  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("modificar esta planta") };

  revalidatePath("/", "layout");
  return {};
}

/**
 * Una pincelada del bote de pintura del 3D (`lib/planta-pintura.ts`): pinta, o
 * despinta si ya tenía esa pintura, lo que se tocó. Como `editarEnPlanta`, va
 * contra lo guardado.
 */
export async function pintarEnPlanta(
  plantaId: string,
  tarea: string,
  pincelada: Pincelada
): Promise<Resultado> {
  const supabase = await createClient();

  const [{ data: planta, error: alLeer }, { data: pintura }, { data: revestimientos }] = await Promise.all([
    supabase.from("plantas").select("dibujo, escala, altura").eq("id", plantaId).maybeSingle(),
    supabase.from("tareas").select("id").eq("id", String(tarea)).maybeSingle(),
    // Lo que no se pinta: la pintura arranca donde termina.
    supabase.from("tareas").select("id").eq("rubro", "Revestimientos"),
  ]);
  if (alLeer) return { error: alLeer.message };
  if (!planta) return { error: "No se encontró la planta." };
  if (!pintura) return { error: "Esa pintura no está en el catálogo." };

  const mpp = metrosPorPixel(leerEscala(planta.escala));
  if (mpp === null) return { error: "La planta no tiene escala." };

  // Lo que llega del navegador, con lo justo y en su forma.
  const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  let toque: Pincelada | null = null;
  if (pincelada?.donde === "cara") {
    const t = pincelada.tramo;
    const desde = numero(t?.desde);
    const hasta = numero(t?.hasta);
    const cara = t?.cara === 1 || t?.cara === -1 || t?.cara === "a" || t?.cara === "b" ? t.cara : null;
    if (typeof t?.muroId === "string" && cara !== null && desde !== null && hasta !== null) {
      toque = { donde: "cara", tramo: { muroId: t.muroId, cara, desde, hasta } };
    }
  } else if (pincelada?.donde === "cielorraso" && typeof pincelada.ambienteId === "string") {
    toque = { donde: "cielorraso", ambienteId: pincelada.ambienteId };
  } else if (pincelada?.donde === "cajon" && typeof pincelada.cajonId === "string") {
    const cara = pincelada.cara;
    if (cara === "fondo" || (typeof cara === "number" && Number.isInteger(cara) && cara >= 0)) {
      toque = { donde: "cajon", cajonId: pincelada.cajonId, cara };
    }
  }
  if (!toque) return { error: "Eso no se puede pintar." };

  const resultado = pintar(
    leerDibujo(planta.dibujo),
    mpp,
    Number(planta.altura),
    pintura.id,
    toque,
    new Set((revestimientos ?? []).map((t) => t.id))
  );
  if ("error" in resultado) return { error: resultado.error };

  const { data, error } = await supabase
    .from("plantas")
    .update({ dibujo: resultado.dibujo as unknown as Json })
    .eq("id", plantaId)
    .select("id");

  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("modificar esta planta") };

  revalidatePath("/", "layout");
  return {};
}

/**
 * Lo que pasaría si se pasa el plano al cómputo: tarea por tarea, lo que tiene
 * hoy y con lo que queda. No escribe nada: es lo que se muestra antes.
 */
export async function verPaseAlComputo(
  obraId: string
): Promise<{ pase?: Pase; error?: string }> {
  const resultado = await getPase(obraId);
  return "error" in resultado ? { error: resultado.error } : { pase: resultado.pase };
}

/** De a cuántos se borran los renglones viejos: los ids van en la dirección. */
const TANDA = 80;

/**
 * Pasa al cómputo lo que miden las plantas.
 *
 * Reemplaza **sólo lo que había venido del plano**: lo medido a mano o pegado
 * desde Excel no se toca, y la cantidad de cada tarea queda en la suma de las
 * dos cosas. Las tareas que el dibujo usa y el cómputo no tenía se agregan,
 * con su desglose de modelo, igual que al tildarlas en el catálogo.
 *
 * No recibe los números: los rehace acá, con lo guardado. Lo que se mostró en
 * la vista previa pudo cambiar mientras estaba abierta, y la cantidad de una
 * tarea multiplica todos los precios del cómputo.
 *
 * Primero se escriben los renglones nuevos y recién después se borran los
 * viejos: si algo falla en el medio, la medición queda con renglones de más
 * —que se ven, y se arreglan pasando de nuevo— y no sin ninguno.
 */
export async function pasarAlComputo(
  slug: string,
  obraId: string,
  /**
   * Sólo las bocas de electricidad: es lo que se pasa solo al guardar una
   * planta (`guardarPlanta`). Lo demás sigue esperando el botón.
   */
  soloBocas = false
): Promise<Resultado & { tareas?: number; agregadas?: number }> {
  const resultado = await getPase(obraId);
  if ("error" in resultado) return { error: resultado.error };
  const { pase } = resultado;

  const deBocas = new Set(pase.deBocas);
  const lineas = pase.lineas
    .filter((l) => !soloBocas || deBocas.has(l.tareaId))
    .filter((l) => l.cambia || Math.abs(l.hoy - l.queda) > 0.0005);
  if (lineas.length === 0) {
    // Las cantidades están al día, pero una caja pudo cambiar de módulos.
    const itemDe = new Map(pase.lineas.filter((l) => l.itemId).map((l) => [l.tareaId, l.itemId!] as const));
    const error = await armarBocas(pase.armados, itemDe);
    if (error) return { error };
    return { tareas: 0, agregadas: 0 };
  }

  const supabase = await createClient();

  if (!pase.hayComputo) {
    const { error } = await supabase
      .from("computos")
      .upsert({ obra_id: obraId }, { onConflict: "obra_id", ignoreDuplicates: true });
    if (error) return { error: error.message };
  }

  // Las tareas que el cómputo todavía no tiene.
  const faltan = lineas.filter((l) => l.itemId === null && l.renglones.length > 0);
  for (const l of faltan) {
    const { error } = await alternarTarea(obraId, l.tareaId, true);
    if (error) return { error: `No se pudo agregar "${l.nombre}" al cómputo: ${error}` };
  }

  const itemDe = new Map<string, string>();
  for (const l of pase.lineas) if (l.itemId) itemDe.set(l.tareaId, l.itemId);
  if (faltan.length > 0) {
    const { data: agregados, error } = await supabase
      .from("computo_items")
      .select("id, tarea_id")
      .eq("obra_id", obraId)
      .in(
        "tarea_id",
        faltan.map((l) => l.tareaId)
      );
    if (error) return { error: error.message };
    for (const i of agregados ?? []) if (i.tarea_id) itemDe.set(i.tarea_id, i.id);
    // Agregar una tarea sin permiso no da error: no la agrega.
    if (faltan.some((l) => !itemDe.has(l.tareaId))) {
      return { error: sinPermisoPara("agregar tareas al cómputo de esta obra") };
    }
  }

  // Sólo las tareas que se reescriben. `itemDe` tiene todas porque el armado
  // de las bocas las necesita, pero borrar lo del plano de una tarea que no
  // se vuelve a escribir la deja sin medición: guardar una planta pasa sólo
  // las bocas, y así se llevaba lo del plano de toda la estructura.
  const itemIds = [...new Set(lineas.flatMap((l) => (itemDe.has(l.tareaId) ? [itemDe.get(l.tareaId)!] : [])))];

  // Lo que hoy está guardado como del plano en estas tareas: es lo que se va.
  // De a páginas: si la lista se cortaba en mil, lo viejo que quedaba afuera
  // no se borraba y la medición salía dos veces.
  const { data: viejos, error: alLeerViejos } = await todasLasFilas((desde, hasta) =>
    supabase
      .from("computo_item_medicion")
      .select("id")
      .eq("origen", "plano")
      .in("item_id", itemIds)
      .order("id")
      .range(desde, hasta)
  );
  if (alLeerViejos) return { error: alLeerViejos.message };

  const nuevos = lineas.flatMap((l) =>
    l.renglones.map((r) => ({
      item_id: itemDe.get(l.tareaId)!,
      origen: "plano",
      nivel: r.nivel,
      etiqueta: r.etiqueta,
      forma: r.forma,
      a: r.a,
      b: r.b,
      c: r.c,
      unidades: r.unidades,
      cantidad: r.cantidad,
    }))
  );
  if (nuevos.length > 0) {
    const { data: escritos, error } = await supabase
      .from("computo_item_medicion")
      // Después de lo medido a mano, en el orden del edificio.
      .insert(nuevos.map((n, i) => ({ ...n, orden: 100000 + i })))
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(escritos)) return { error: sinPermisoPara("modificar el cómputo de esta obra") };
  }

  const aBorrar = (viejos ?? []).map((v) => v.id);
  for (let i = 0; i < aBorrar.length; i += TANDA) {
    const { data: borrados, error } = await supabase
      .from("computo_item_medicion")
      .delete()
      .in("id", aBorrar.slice(i, i + TANDA))
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(borrados)) return { error: sinPermisoPara("modificar el cómputo de esta obra") };
  }

  // La cantidad de cada tarea: lo del plano más lo que tenía medido a mano.
  for (const l of lineas) {
    const id = itemDe.get(l.tareaId);
    if (!id) continue;
    const { data: tocados, error } = await supabase
      .from("computo_items")
      .update({ cantidad: l.queda })
      .eq("id", id)
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(tocados)) return { error: sinPermisoPara("modificar el cómputo de esta obra") };
  }

  const errorDelArmado = await armarBocas(pase.armados, itemDe);
  if (errorDelArmado) return { error: errorDelArmado };

  revalidatePath("/", "layout");
  return { tareas: lineas.length, agregadas: faltan.length };
}

/** Para comparar nombres de materiales sin mayúsculas ni tildes. */
const normal = (texto: string) =>
  texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ");

/**
 * Pone lo que llevan las cajas en el desglose de cada tarea de bocas: la caja,
 * el bastidor, los módulos y la tapa, **por unidad de la tarea** —el total de
 * cada pieza sobre la cantidad de bocas—. Si de 4 tomas una es doble, el
 * módulo de toma va 1,25 por unidad, que por las 4 da los 5 que hay que
 * comprar.
 *
 * Sólo se rehacen los renglones del armado —los que son una de las piezas
 * (`PIEZAS_DE_ARMADO`)—; el resto de la composición —caño, cable, mano de
 * obra— y su orden quedan. Un renglón del armado que ya estaba conserva su
 * precio y su cotización. Si nada cambió, no se escribe.
 *
 * Cada pieza es un material del catálogo, que se busca por su nombre —tal
 * cual, o uno que empiece con él: "Módulo tomacorriente 10 A Cambre Siglo
 * XXII" sirve— y si no está se crea, en unidades. Si no se puede crear (el
 * catálogo es del administrador), el renglón va igual, sin material.
 */
async function armarBocas(armados: Pase["armados"], itemDe: Map<string, string>): Promise<string | null> {
  const aArmar = armados.filter((a) => a.bocas > 0 && a.piezas.length > 0 && itemDe.has(a.tarea));
  if (aArmar.length === 0) return null;

  const supabase = await createClient();
  const itemIds = aArmar.map((a) => itemDe.get(a.tarea)!);
  const [
    { data: materiales, error: alLeerMateriales },
    { data: desgloses, error: alLeerDesgloses },
    { data: modelos, error: alLeerModelos },
  ] = await Promise.all([
    supabase.from("materiales").select("id, nombre, unidad"),
    supabase
      .from("computo_item_desglose")
      .select(
        "item_id, tipo, descripcion, unidad, cantidad, precio_unitario, material_id, consumo, consumo_unidad, presupuesto_id, usar_cotizado, orden"
      )
      .in("item_id", itemIds)
      .order("orden"),
    supabase
      .from("tarea_desglose")
      .select("tarea_id, material_id, precio_unitario")
      .in(
        "tarea_id",
        aArmar.map((a) => a.tarea)
      ),
  ]);
  if (alLeerMateriales) return alLeerMateriales.message;
  if (alLeerDesgloses) return alLeerDesgloses.message;
  if (alLeerModelos) return alLeerModelos.message;

  const catalogo = [...(materiales ?? [])];
  const buscar = (pieza: string) => {
    const n = normal(pieza);
    const exacto = catalogo.find((m) => normal(m.nombre) === n);
    if (exacto) return exacto;
    const empiezan = catalogo.filter((m) => normal(m.nombre).startsWith(n + " "));
    return empiezan.length === 1 ? empiezan[0] : null;
  };

  // Las piezas que se usan y no están en el catálogo, se crean.
  const usadas = [...new Set(aArmar.flatMap((a) => a.piezas.map((p) => p.nombre)))];
  const faltan = usadas.filter((p) => !buscar(p));
  if (faltan.length > 0) {
    const { data: creados } = await supabase
      .from("materiales")
      .insert(faltan.map((nombre) => ({ nombre, unidad: "un" })))
      .select("id, nombre, unidad");
    catalogo.push(...(creados ?? []));
  }

  const materialDe = new Map(usadas.map((p) => [p, buscar(p)] as const));
  // Lo que es del armado en un desglose: una pieza, por su material o por su
  // nombre.
  const idsDelArmado = new Set(
    PIEZAS_DE_ARMADO.map(buscar)
      .filter((m) => m !== null)
      .map((m) => m.id)
  );
  const nombresDelArmado = new Set([
    ...PIEZAS_DE_ARMADO.map(normal),
    ...catalogo.filter((m) => idsDelArmado.has(m.id)).map((m) => normal(m.nombre)),
  ]);
  type Leido = NonNullable<typeof desgloses>[number];
  const esDelArmado = (r: Leido) =>
    r.tipo === "Materiales" &&
    ((r.material_id !== null && idsDelArmado.has(r.material_id)) || nombresDelArmado.has(normal(r.descripcion)));

  // El precio de una pieza nueva en la tarea: el de su composición en el
  // catálogo o el último con que se computó en alguna obra.
  const conMaterial = [...materialDe.values()].filter((m) => m !== null).map((m) => m.id);
  const { data: precios } = conMaterial.length
    ? await supabase
        .from("computo_item_desglose")
        .select("material_id, precio_unitario")
        .in("material_id", conMaterial)
        .gt("precio_unitario", 0)
        .order("creado_en", { ascending: false })
    : { data: [] as { material_id: string | null; precio_unitario: number }[] };
  const precioDe = (tarea: string, materialId: string | undefined) => {
    if (!materialId) return 0;
    const delModelo = (modelos ?? []).find((m) => m.tarea_id === tarea && m.material_id === materialId);
    if (delModelo && Number(delModelo.precio_unitario) > 0) return Number(delModelo.precio_unitario);
    const ultimo = (precios ?? []).find((p) => p.material_id === materialId);
    return ultimo ? Number(ultimo.precio_unitario) : 0;
  };

  const firma = (r: { descripcion: string; materialId: string | null; cantidad: number }) =>
    `${r.materialId ?? normal(r.descripcion)}|${Math.round(r.cantidad * 10000)}`;

  for (const a of aArmar) {
    const itemId = itemDe.get(a.tarea)!;
    const suyos = (desgloses ?? []).filter((r) => r.item_id === itemId);
    const viejos = suyos.filter(esDelArmado);

    const nuevos: RenglonParaGuardar[] = a.piezas.map((p) => {
      const material = materialDe.get(p.nombre) ?? null;
      const descripcion = material?.nombre ?? p.nombre;
      const previo = viejos.find((v) =>
        material ? v.material_id === material.id : normal(v.descripcion) === normal(descripcion)
      );
      return {
        tipo: "Materiales",
        descripcion,
        unidad: previo?.unidad ?? material?.unidad ?? "un",
        cantidad: Math.round((p.cantidad / a.bocas) * 10000) / 10000,
        precio: previo ? Number(previo.precio_unitario) : precioDe(a.tarea, material?.id),
        materialId: material?.id ?? null,
        presupuestoId: previo?.presupuesto_id ?? null,
        cotizar: Boolean(previo?.presupuesto_id),
        usarCotizado: previo?.usar_cotizado ?? false,
      };
    });

    const antes = viejos
      .map((v) => firma({ descripcion: v.descripcion, materialId: v.material_id, cantidad: Number(v.cantidad) }))
      .sort()
      .join(",");
    const despues = nuevos
      .map((n) => firma({ descripcion: n.descripcion, materialId: n.materialId ?? null, cantidad: n.cantidad }))
      .sort()
      .join(",");
    if (antes === despues) continue;

    // El armado va donde estaba el de antes; si no había, primero.
    const renglones: RenglonParaGuardar[] = [];
    let puesto = false;
    for (const r of suyos) {
      if (esDelArmado(r)) {
        if (!puesto) renglones.push(...nuevos);
        puesto = true;
        continue;
      }
      renglones.push({
        tipo: r.tipo,
        descripcion: r.descripcion,
        unidad: r.unidad,
        cantidad: Number(r.cantidad),
        precio: Number(r.precio_unitario),
        materialId: r.material_id,
        consumo: r.consumo === null ? null : Number(r.consumo),
        consumoUnidad: r.consumo_unidad,
        presupuestoId: r.presupuesto_id,
        cotizar: r.presupuesto_id !== null,
        usarCotizado: r.usar_cotizado,
      });
    }
    if (!puesto) renglones.unshift(...nuevos);

    const { error } = await guardarDesgloseDe(itemId, renglones, false);
    if (error) return error;
  }
  return null;
}

/**
 * Guarda un tipo de muro de la obra —nuevo, o uno que se cambió— y lo lleva
 * a **todos** los muros que lo usan, en todas las plantas de la obra: su
 * espesor pasa a ser la suma de las capas y su tarea la del núcleo. Sin eso,
 * una planta que no está abierta seguiría dibujando y midiendo el muro viejo.
 *
 * Devuelve el id, que es lo que el muro guarda.
 */
export async function guardarTipoDeMuro(
  obraId: string,
  tipo: { id: string | null; nombre: string; composicion: unknown }
): Promise<Resultado & { id?: string }> {
  const nombre = String(tipo.nombre ?? "").trim();
  if (!nombre) return { error: "El tipo necesita un nombre." };
  const composicion = leerComposicion(tipo.composicion);

  const supabase = await createClient();
  const fila = { obra_id: obraId, nombre, composicion: composicion as unknown as Json };
  const { data, error } = tipo.id
    ? await supabase.from("tipos_de_muro").update(fila).eq("id", tipo.id).select("id")
    : await supabase.from("tipos_de_muro").insert(fila).select("id");
  if (error?.code === "23505") return { error: "Ya hay un tipo con ese nombre." };
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("cambiar los tipos de muro") };
  const id = data[0].id;

  // Los muros que lo usan, en todas las plantas de la obra.
  const { data: plantas, error: alLeer } = await supabase
    .from("plantas")
    .select("id, dibujo")
    .eq("obra_id", obraId);
  if (alLeer) return { error: alLeer.message };

  const delTipo = medidasDelMuro(composicion);
  for (const planta of plantas ?? []) {
    const dibujo = leerDibujo(planta.dibujo);
    if (!dibujo.muros.some((m) => m.tipo === id)) continue;
    const muros = dibujo.muros.map((m) => (m.tipo === id ? { ...m, ...delTipo } : m));
    const { error: alGuardar } = await supabase
      .from("plantas")
      .update({ dibujo: { ...dibujo, muros } as unknown as Json })
      .eq("id", planta.id);
    if (alGuardar) return { error: alGuardar.message };
  }

  revalidatePath("/", "layout");
  return { id };
}

/**
 * Pasa las capas de antes de **todas las plantas de la obra** a capas
 * dibujadas (`capasAlDibujo`) y deja cada tipo de muro sólo con su núcleo.
 *
 * Es de la obra entera porque los tipos son de la obra: vaciar un tipo con
 * una planta sin pasar le sacaría las capas. Primero las plantas y después los
 * tipos: si algo falla a mitad de camino, ninguna planta pierde sus capas.
 */
export async function pasarCapasAlDibujo(obraId: string): Promise<Resultado> {
  const supabase = await createClient();
  const [{ data: plantas, error: alLeer }, tiposDeLaObra] = await Promise.all([
    supabase.from("plantas").select("id, dibujo, escala, altura").eq("obra_id", obraId),
    getTiposDeMuroDeObra(obraId),
  ]);
  if (alLeer) return { error: alLeer.message };
  const tipos = new Map(tiposDeLaObra.map((t) => [t.id, t] as const));

  for (const planta of plantas ?? []) {
    const dibujo = leerDibujo(planta.dibujo);
    if (!tieneCapasDeAntes(dibujo, tipos)) continue;
    const pasado = capasAlDibujo(dibujo, leerEscala(planta.escala), Number(planta.altura), tipos);
    const { data, error } = await supabase
      .from("plantas")
      .update({ dibujo: pasado as unknown as Json })
      .eq("id", planta.id)
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(data)) return { error: sinPermisoPara("cambiar las plantas de esta obra") };
  }

  for (const tipo of tiposDeLaObra) {
    if (tipo.exterior.length + tipo.interior.length === 0) continue;
    const { data, error } = await supabase
      .from("tipos_de_muro")
      .update({ composicion: soloNucleo(tipo) as unknown as Json })
      .eq("id", tipo.id)
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(data)) return { error: sinPermisoPara("cambiar los tipos de muro") };
  }

  revalidatePath("/", "layout");
  return {};
}

/**
 * Guarda un tipo de abertura de la obra —nuevo o cambiado— y lo lleva a todas
 * las aberturas de ese nombre en todas las plantas: sus medidas, cómo abre,
 * su marco y sus tareas. La mano, el antepecho y hacia dónde abre son de cada una y no se
 * tocan.
 */
export async function guardarTipoDeAbertura(obraId: string, crudo: unknown): Promise<Resultado> {
  const [tipo] = leerTiposDeAbertura([crudo]);
  if (!tipo) return { error: "El tipo necesita nombre, ancho y alto." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tipos_de_abertura")
    .upsert(
      {
        obra_id: obraId,
        tipo: tipo.tipo,
        nombre: tipo.nombre,
        ancho: tipo.ancho,
        alto: tipo.alto,
        antepecho: tipo.antepecho,
        apertura: tipo.apertura,
        hojas: tipo.hojas,
        marco: tipo.marco,
        tareas: tipo.tareas,
      },
      { onConflict: "obra_id,tipo,nombre" }
    )
    .select("id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("cambiar los tipos de abertura") };

  const { data: plantas, error: alLeer } = await supabase
    .from("plantas")
    .select("id, dibujo")
    .eq("obra_id", obraId);
  if (alLeer) return { error: alLeer.message };

  const delTipo = (a: { tipo: string; nombre: string }) => a.tipo === tipo.tipo && a.nombre === tipo.nombre;
  for (const planta of plantas ?? []) {
    const dibujo = leerDibujo(planta.dibujo);
    if (!dibujo.aberturas.some(delTipo)) continue;
    const aberturas = dibujo.aberturas.map((a) =>
      delTipo(a)
        ? {
            ...a,
            ancho: tipo.ancho,
            alto: tipo.alto,
            apertura: tipo.apertura,
            hojas: tipo.hojas,
            marco: tipo.marco,
            tareas: tipo.tareas,
          }
        : a
    );
    const { error: alGuardar } = await supabase
      .from("plantas")
      .update({ dibujo: { ...dibujo, aberturas } as unknown as Json })
      .eq("id", planta.id);
    if (alGuardar) return { error: alGuardar.message };
  }

  revalidatePath("/", "layout");
  return {};
}

/** Borra un tipo de muro, si ningún muro de la obra lo usa. */
export async function eliminarTipoDeMuro(obraId: string, id: string): Promise<Resultado> {
  const supabase = await createClient();
  const { data: plantas, error: alLeer } = await supabase
    .from("plantas")
    .select("nombre, dibujo")
    .eq("obra_id", obraId);
  if (alLeer) return { error: alLeer.message };

  const usan = (plantas ?? []).filter((p) => leerDibujo(p.dibujo).muros.some((m) => m.tipo === id));
  if (usan.length > 0) {
    return { error: `Lo usan muros de ${usan.map((p) => p.nombre).join(", ")}.` };
  }

  const { data, error } = await supabase
    .from("tipos_de_muro")
    .delete()
    .eq("id", id)
    .eq("obra_id", obraId)
    .select("id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("borrar tipos de muro") };

  revalidatePath("/", "layout");
  return {};
}

export async function eliminarPlanta(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("planta_id") ?? "");

  const supabase = await createClient();

  // El id de Drive se lee antes: después del borrado no hay de dónde sacarlo.
  const { data: planta } = await supabase
    .from("plantas")
    .select("imagen_drive_id, lineas_drive_id, obra_id")
    .eq("id", id)
    .maybeSingle();

  const { data: borradas, error } = await supabase
    .from("plantas")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) {
    redirect(`/obras/${slug}/plantas?error=${encodeURIComponent(error.message)}`);
  }

  // Antes de Drive: si el borrado no pasó, el plano tiene que seguir ahí.
  if (noTocoNada(borradas)) {
    redirect(
      `/obras/${slug}/plantas?error=${encodeURIComponent(
        sinPermisoPara("borrar esta planta")
      )}`
    );
  }

  if (planta?.imagen_drive_id) {
    await eliminarArchivo(planta.imagen_drive_id).catch(() => {});
  }
  if (planta?.lineas_drive_id) {
    await eliminarArchivo(planta.lineas_drive_id).catch(() => {});
  }

  // Sus superficies de venta se van con ella. Si no se pudo, queda el total
  // de antes hasta que se guarde otra planta: no frena el borrado.
  if (planta?.obra_id) await recalcularSuperficiesDeLasPlantas(planta.obra_id);

  revalidatePath("/", "layout");
  redirect(`/obras/${slug}/plantas`);
}

/** Lo que llega del 3D al marcar una cosa. */
export type MarcaEnElPlano = {
  planta: string;
  piso: number;
  objeto: string;
  tarea: string;
  hecho: boolean;
  /** El día que se hizo —o se terminó—, AAAA-MM-DD. */
  fecha: string;
  /** El día que se empezó. Null o igual a `fecha`: en el día. */
  fechaInicio?: string | null;
};

const ES_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Una cosa del 3D: un muro, un ambiente, la buña de un ambiente, un cajón,
// una banquina, una pieza de la estructura, una abertura, una herrería, una
// boca de electricidad; una cara de un muro (`cara:<muro>:<lado>`), o
// una capa dibujada en una cara (`capa:<capa>:<muro>:<lado>`). El lado es 1,
// -1, o la punta a o b.
const UUID = "[0-9a-f-]{36}";
const LADO = "(1|-1|a|b)";
const ES_OBJETO = new RegExp(
  `^((muro|ambiente|buna|cajon|banquina|losa|viga|columna|abertura|herreria|boca):${UUID}|cara:${UUID}:${LADO}|capa:${UUID}:${UUID}:${LADO})$`,
  "i"
);
// Cada tipo nuevo de `lib/planta-3d.ts` tiene que sumarse acá: si no, el 3D
// lo deja tildar y el server lo rechaza (pasó con las bocas, 16/12/2026).
const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Marca —o desmarca— una cosa del 3D como hecha: este muro, en este piso, de
 * esta tarea. Lo que mide no lo dice el navegador: se rehace el modelo de la
 * planta y se lo lee de ahí, en la unidad con que el cómputo cotiza la tarea.
 *
 * Después se rehacen **todas** las cargas del plano del rubro de esa tarea
 * (`cargasDelPlano`): una por día, con lo que avanzó. Las cargas a mano no se
 * tocan.
 */
export async function marcarEnElPlano(obraId: string, crudo: MarcaEnElPlano): Promise<Resultado> {
  const { planta: plantaId, objeto, tarea: tareaId, hecho, fecha } = crudo;
  const piso = Number(crudo.piso);
  if (!ES_ID.test(String(plantaId)) || !ES_ID.test(String(tareaId)) || !ES_OBJETO.test(String(objeto))) {
    return { error: "Eso no se puede marcar." };
  }
  if (!Number.isInteger(piso) || !ES_FECHA.test(String(fecha))) return { error: "Falta el piso o el día." };
  const inicio = crudo.fechaInicio ? String(crudo.fechaInicio) : null;
  if (inicio !== null && (!ES_FECHA.test(inicio) || inicio > String(fecha))) {
    return { error: "El inicio no puede ser después del fin." };
  }
  const fechaInicio = inicio !== null && inicio < String(fecha) ? inicio : null;

  const supabase = await createClient();
  const [plantas, pisos, tiposDeLaObra, subtareas] = await Promise.all([
    getPlantas(obraId),
    getPisos(obraId),
    getTiposDeMuroDeObra(obraId),
    getSubtareas(),
  ]);
  const planta = plantas.find((p) => p.id === plantaId);
  const suPiso = pisos.find((p) => p.numero === piso && p.plantaId === plantaId);
  if (!planta || !suPiso) return { error: "Ese piso no tiene esa planta." };

  // La tarea en el cómputo: su rubro y en qué se cotiza.
  const { data: items, error: alLeerItems } = await supabase
    .from("computo_items")
    .select("rubro_id, tarea_id, unidad, cantidad, precio_materiales, precio_mano_obra, precio_integrado")
    .eq("obra_id", obraId)
    .not("tarea_id", "is", null);
  if (alLeerItems) return { error: alLeerItems.message };
  const deLaTarea = (items ?? []).find((i) => i.tarea_id === tareaId);
  if (!deLaTarea) {
    return { error: "Esa tarea no está en el cómputo: pasá el plano al cómputo para poder marcar su avance." };
  }

  if (hecho) {
    // Lo que mide, del modelo de la planta, como lo levanta el 3D.
    const primerPiso = pisos.find((p) => p.plantaId === plantaId) ?? suPiso;
    const tipos = new Map(tiposDeLaObra.map((t) => [t.id, t]));
    const modelo = modeloDePlanta(
      { ...planta, dibujo: { ...planta.dibujo, muros: conSusTipos(planta.dibujo.muros, tipos) } },
      primerPiso.altura,
      new Map(),
      tipos,
      subtareas,
      undefined,
      undefined,
      undefined,
      // Con las vigas de arriba, como el 3D: el tronco de una base mide lo
      // mismo acá que allá.
      vigasSobre(planta, plantas, pisos)
    );
    const medida = modelo?.objetos[objeto]?.tareas?.find((t) => t.tarea === tareaId);
    const cantidad = medida ? cantidadEnUnidad(medida, deLaTarea.unidad) : null;
    if (cantidad === null) return { error: "Esa cosa no lleva esa tarea, o el plano no la mide en su unidad." };

    const { data, error } = await supabase
      .from("avances_del_plano")
      .upsert(
        { obra_id: obraId, planta_id: plantaId, piso, objeto, tarea_id: tareaId, cantidad, fecha, fecha_inicio: fechaInicio },
        { onConflict: "obra_id,planta_id,piso,objeto,tarea_id" }
      )
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(data)) return { error: sinPermisoPara("marcar el avance") };
  } else {
    const { data, error } = await supabase
      .from("avances_del_plano")
      .delete()
      .eq("obra_id", obraId)
      .eq("planta_id", plantaId)
      .eq("piso", piso)
      .eq("objeto", objeto)
      .eq("tarea_id", tareaId)
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(data)) return { error: sinPermisoPara("marcar el avance") };
  }

  // Las cargas del rubro que salen de lo hecho por tarea —en el 3D y a
  // mano—, de nuevo y enteras.
  const rehecho = await rehacerCargasDelRubro(supabase, obraId, deLaTarea.rubro_id);
  if (rehecho.error) return { error: rehecho.error };

  revalidatePath("/", "layout");
  return {};
}

/**
 * Sube o baja una planta en la lista de la obra —las fundaciones abajo de la
 * planta baja, el techo arriba de la planta tipo—. Se renumera el orden de
 * todas, así dos plantas nunca quedan empatadas.
 */
export async function moverPlanta(slug: string, obraId: string, plantaId: string, haciaArriba: boolean) {
  const supabase = await createClient();
  const { data: plantas, error } = await supabase
    .from("plantas")
    .select("id")
    .eq("obra_id", obraId)
    .order("orden")
    .order("creado_en");
  if (error || !plantas) return;

  const ids = plantas.map((p) => p.id);
  const i = ids.indexOf(plantaId);
  const j = haciaArriba ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];

  await Promise.all(ids.map((id, orden) => supabase.from("plantas").update({ orden }).eq("id", id)));
  revalidatePath(`/obras/${slug}/plantas`);
}
