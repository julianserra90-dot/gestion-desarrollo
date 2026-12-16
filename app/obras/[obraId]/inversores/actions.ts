"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { carpetaDrive } from "@/lib/carpetas-drive";
import { eliminarArchivo, subirArchivo } from "@/lib/drive";
import { TIPOS } from "@/lib/inversores";
import { getObraPorSlug } from "@/lib/obras";
import { errorDelTramo, type Tramo } from "@/lib/plan-de-pago";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";
import { getUnidadesDeLaObra } from "@/lib/unidades-de-la-obra";
import { guardarUnidad } from "../unidades/actions";

/**
 * Alta, corrección y baja de una ficha de la agenda.
 *
 * Los dos compromisos se guardan por separado y pueden ser cero: alguien que
 * todavía no firmó por un monto igual entra en la agenda, para que sus aportes
 * caigan en su ficha desde el primero.
 */
function leerFormulario(formData: FormData) {
  return {
    tipo: String(formData.get("tipo") ?? "Inversor"),
    nombre: String(formData.get("nombre") ?? "").trim(),
    apellido: String(formData.get("apellido") ?? "").trim(),
    comprometidoArs: Number(formData.get("comprometido_ars") ?? 0),
    comprometidoUsd: Number(formData.get("comprometido_usd") ?? 0),
    observaciones: String(formData.get("observaciones") ?? "").trim(),
  };
}

/** Devuelve el mensaje de error, o null si está todo bien. */
function validar(campos: ReturnType<typeof leerFormulario>) {
  if (!TIPOS.includes(campos.tipo)) return "Elegí si es inversor o comprador.";
  if (!campos.nombre) return "Poné el nombre.";
  if (!Number.isFinite(campos.comprometidoArs) || campos.comprometidoArs < 0) {
    return "El monto comprometido en pesos no puede ser negativo.";
  }
  if (!Number.isFinite(campos.comprometidoUsd) || campos.comprometidoUsd < 0) {
    return "El monto comprometido en dólares no puede ser negativo.";
  }

  return null;
}

/** Los campos tal como van a la base, comunes al alta y a la edición. */
function aFila(campos: ReturnType<typeof leerFormulario>) {
  return {
    tipo: campos.tipo,
    nombre: campos.nombre,
    apellido: campos.apellido === "" ? null : campos.apellido,
    comprometido_ars: campos.comprometidoArs,
    comprometido_usd: campos.comprometidoUsd,
    observaciones: campos.observaciones === "" ? null : campos.observaciones,
  };
}

/**
 * El índice que impide dos fichas con el mismo nombre habla en jerga de
 * Postgres. Acá se traduce, que es lo único que le importa a quien carga.
 */
function traducirError(mensaje: string, nombre: string) {
  return mensaje.includes("inversores_sin_repetir")
    ? `Ya hay una ficha de ${nombre} en esta obra. Cargá sus aportes en la que existe.`
    : mensaje;
}

/**
 * Las unidades marcadas en la ficha pasan a ser suyas, y las que se
 * desmarcaron dejan de serlo (pedido del usuario, 14/12/2026: elegir la
 * unidad desde la ficha). Como en la tabla de Unidades, una disponible que
 * gana dueño queda vendida; una vendida que lo pierde vuelve a disponible.
 * Cada una suya guarda también cómo se vende —por m², pactada o al costo— y,
 * pactada, por cuánto (pedido del usuario, 15/12/2026). Devuelve el error, o
 * null.
 */
async function vincularUnidades(formData: FormData, slug: string, inversorId: string) {
  // Sin la lista en el formulario no se toca nada: no es "ninguna".
  if (formData.get("con_unidades") !== "1") return null;
  const marcadas = new Set(formData.getAll("unidades").map(String));
  const obra = await getObraPorSlug(slug);
  if (!obra) return null;
  const { enElPlano } = await getUnidadesDeLaObra(obra);

  for (const f of enElPlano) {
    const eraSuya = f.datos.compradorId === inversorId;
    const esSuya = marcadas.has(f.clave);
    const rotulo = f.delPlano?.rotulo ?? f.datos.nombre;
    if (esSuya && !eraSuya && f.datos.compradorId) return `${rotulo} ya es de otra ficha.`;

    // Cómo se vende: lo que vino en el formulario, o lo que ya tenía.
    let precio = { precioUsd: f.datos.precioUsd, alCosto: f.datos.alCosto ?? false };
    const forma = formData.get(`forma:${f.clave}`);
    if (esSuya && forma !== null) {
      if (forma === "Al costo") precio = { precioUsd: null, alCosto: true };
      else if (forma === "Pactado") {
        const valor = Number(String(formData.get(`precio:${f.clave}`) ?? ""));
        if (!Number.isFinite(valor) || valor <= 0) return `Poné el valor pactado de ${rotulo}.`;
        precio = { precioUsd: valor, alCosto: false };
      } else precio = { precioUsd: null, alCosto: false };
    }
    // Una que deja de ser suya ya no es al costo: eso era de esta compra.
    if (!esSuya) precio = { ...precio, alCosto: false };

    const mismoPrecio = precio.precioUsd === f.datos.precioUsd && precio.alCosto === (f.datos.alCosto ?? false);
    if (eraSuya === esSuya && mismoPrecio) continue;
    const datos = esSuya
      ? {
          ...f.datos,
          ...precio,
          compradorId: inversorId,
          estado: !eraSuya && f.datos.estado === "Disponible" ? ("Vendida" as const) : f.datos.estado,
        }
      : {
          ...f.datos,
          ...precio,
          compradorId: null,
          estado: f.datos.estado === "Vendida" ? ("Disponible" as const) : f.datos.estado,
        };
    const r = await guardarUnidad(obra.id, datos);
    if (r.error) return `${rotulo}: ${r.error}`;
  }
  return null;
}

/**
 * El plan de pago tal como quedó en el formulario reemplaza al guardado
 * (pedido del usuario, 14/12/2026). Devuelve el error, o null.
 */
async function guardarPlan(formData: FormData, obraId: string, inversorId: string) {
  // Sin el plan en el formulario no se toca: no es "ninguno".
  if (formData.get("con_plan") !== "1") return null;
  let tramos: Tramo[];
  try {
    tramos = JSON.parse(String(formData.get("plan") ?? "[]"));
    if (!Array.isArray(tramos)) throw new Error();
  } catch {
    return "No se pudo leer el plan de pago.";
  }
  for (const t of tramos) {
    const error = errorDelTramo(t);
    if (error) return `Plan de pago: ${error}`;
  }

  const supabase = await createClient();
  const { error: alBorrar } = await supabase.from("pagos_pactados").delete().eq("inversor_id", inversorId);
  if (alBorrar) return `Plan de pago: ${alBorrar.message}`;
  if (tramos.length === 0) return null;
  const { data, error } = await supabase
    .from("pagos_pactados")
    .insert(
      tramos.map((t, i) => ({
        obra_id: obraId,
        inversor_id: inversorId,
        orden: i,
        concepto: String(t.concepto ?? "").trim(),
        moneda: t.moneda,
        monto: t.monto,
        cuotas: t.cuotas,
        desde: `${t.desde}-01`,
        cada_meses: t.cadaMeses,
        ajuste: t.ajuste,
        mes_base: t.ajuste === "CAC" && t.mesBase ? `${t.mesBase}-01` : null,
      }))
    )
    .select("id");
  if (error) return `Plan de pago: ${error.message}`;
  if (noTocoNada(data)) return sinPermisoPara("cargar el plan de pago");
  return null;
}

export async function crearInversor(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const obraId = String(formData.get("obra_id") ?? "");
  const campos = leerFormulario(formData);

  const volver = (mensaje: string): never =>
    redirect(
      `/obras/${slug}/inversores/nuevo?error=${encodeURIComponent(mensaje)}`
    );

  const invalido = validar(campos);
  if (invalido) volver(invalido);

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("inversores")
    .insert({ obra_id: obraId, ...aFila(campos) })
    .select("id");

  if (error) volver(traducirError(error.message, campos.nombre));
  if (noTocoNada(data)) volver(sinPermisoPara("cargar fichas"));

  // La ficha ya existe: si una unidad no se pudo vincular, se avisa en ella.
  const id = data![0].id;
  const sinVincular = (await guardarPlan(formData, obraId, id)) ?? (await vincularUnidades(formData, slug, id));
  if (sinVincular) {
    redirect(`/obras/${slug}/inversores/${id}/editar?error=${encodeURIComponent(sinVincular)}`);
  }

  revalidatePath("/", "layout");
  redirect(`/obras/${slug}/inversores/${id}`);
}

export async function actualizarInversor(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const inversorId = String(formData.get("inversor_id") ?? "");
  const campos = leerFormulario(formData);

  const volver = (mensaje: string): never =>
    redirect(
      `/obras/${slug}/inversores/${inversorId}/editar?error=${encodeURIComponent(mensaje)}`
    );

  const invalido = validar(campos);
  if (invalido) volver(invalido);

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("inversores")
    .update(aFila(campos))
    .eq("id", inversorId)
    .select("id");

  if (error) volver(traducirError(error.message, campos.nombre));
  if (noTocoNada(data)) volver(sinPermisoPara("modificar esta ficha"));

  const obraId = String(formData.get("obra_id") ?? "");
  const sinVincular =
    (await guardarPlan(formData, obraId, inversorId)) ?? (await vincularUnidades(formData, slug, inversorId));
  if (sinVincular) volver(sinVincular);

  revalidatePath("/", "layout");
  // A la ficha, que muestra cómo quedó la cuenta (pedido del usuario, 15/12/2026).
  redirect(`/obras/${slug}/inversores/${inversorId}`);
}

export async function eliminarInversor(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const inversorId = String(formData.get("inversor_id") ?? "");

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("inversores")
    .delete()
    .eq("id", inversorId)
    .select("id");

  if (error) {
    // La base no deja borrar a alguien con aportes cargados (`restrict`): eso
    // sería borrar plata que entró de verdad.
    const mensaje = error.message.includes("ingresos_inversor_id_fkey")
      ? "No se puede eliminar: tiene aportes cargados. Primero hay que resolver esos ingresos."
      : error.message;

    redirect(
      `/obras/${slug}/inversores/${inversorId}/editar?error=${encodeURIComponent(mensaje)}`
    );
  }

  if (noTocoNada(data)) {
    redirect(
      `/obras/${slug}/inversores/${inversorId}/editar?error=${encodeURIComponent(
        sinPermisoPara("borrar esta ficha")
      )}`
    );
  }

  revalidatePath("/", "layout");
  redirect(`/obras/${slug}/inversores`);
}

/**
 * Sube un documento de la ficha: el boleto de compraventa, la factura de
 * compra, la escritura o el que sea, con su nombre (pedido del usuario, 15/12/2026). Va a Drive, a
 * la carpeta con el nombre de la persona, y queda anotado en la ficha.
 */
export async function subirDocumentoDelInversor(formData: FormData): Promise<{ error?: string }> {
  const slug = String(formData.get("slug") ?? "");
  const inversorId = String(formData.get("inversor_id") ?? "");
  // El nombre del documento: uno de los de siempre o el que se le puso.
  const tipo = String(formData.get("tipo") ?? "").trim().replace(/\s+/g, " ");
  const archivos = formData.getAll("archivo").filter((a): a is File => a instanceof File && a.size > 0);

  if (!tipo) return { error: "Poné el nombre del documento." };
  if (tipo.length > 120) return { error: "El nombre del documento es muy largo." };
  if (archivos.length === 0) return { error: "No se recibió el archivo." };
  if (archivos.some((a) => a.size > 35 * 1024 * 1024)) return { error: "Un archivo pesa más de 35 MB." };

  const supabase = await createClient();
  const { data: ficha } = await supabase
    .from("inversores")
    .select("id, obra_id, nombre, apellido")
    .eq("id", inversorId)
    .maybeSingle();
  if (!ficha) return { error: "No se encontró la ficha." };
  const nombre = [ficha.nombre, ficha.apellido].filter(Boolean).join(" ");

  for (const archivo of archivos) {
    let subida;
    try {
      subida = await subirArchivo({
        archivo,
        nombre: archivo.name || `${tipo}.pdf`,
        obraSlug: slug,
        carpeta: carpetaDrive.inversor(nombre),
      });
    } catch (e) {
      return { error: `No se pudo subir a Drive: ${e instanceof Error ? e.message : "error"}` };
    }

    const { data, error } = await supabase
      .from("inversor_documentos")
      .insert({
        obra_id: ficha.obra_id,
        inversor_id: ficha.id,
        tipo,
        drive_file_id: subida.id,
        nombre: subida.nombre,
        mime_type: subida.mimeType,
        tamano: subida.tamano,
      })
      .select("id");
    // Si no quedó anotado, que no quede suelto en Drive.
    if (error || noTocoNada(data)) await eliminarArchivo(subida.id).catch(() => {});
    if (error?.message.includes("inversor_documentos")) {
      return { error: "Falta correr la migración de los documentos (npx supabase db push)." };
    }
    if (error) return { error: error.message };
    if (noTocoNada(data)) return { error: sinPermisoPara("cargar documentos") };
  }

  revalidatePath(`/obras/${slug}/inversores/${inversorId}`);
  return {};
}

/** Quita un documento de la ficha y lo borra de Drive. */
export async function quitarDocumentoDelInversor(slug: string, documentoId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inversor_documentos")
    .delete()
    .eq("id", documentoId)
    .select("inversor_id, drive_file_id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("quitar documentos") };

  // Lo anotado ya se quitó: si Drive falla, el archivo queda allá sin que
  // la ficha lo muestre, y se puede borrar a mano.
  await eliminarArchivo(data[0].drive_file_id).catch((e) => console.error("No se pudo borrar de Drive:", e));

  revalidatePath(`/obras/${slug}/inversores/${data[0].inversor_id}`);
  return {};
}