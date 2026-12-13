"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  firmaDeDesglose,
  getComputo,
  getMaterialesParaListado,
  getTareasPedidas,
  listadoDeMateriales,
} from "@/lib/computo";
import { cantidadDesdeConsumo, envaseDelRenglon } from "@/lib/consumo";
import {
  cantidadDeElemento,
  FORMAS,
  medidasDe,
  totalDeMedicion,
  type Forma,
} from "@/lib/medicion";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

function base(slug: string) {
  return `/obras/${slug}/presupuestos/computo`;
}

function volver(destino: string, error: string): never {
  redirect(`${destino}?error=${encodeURIComponent(error)}`);
}

/** Arranca el cómputo de la obra: el catálogo para elegir tareas ya está al costado. */
export async function crearComputo(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const obraId = String(formData.get("obra_id") ?? "");
  const supabase = await createClient();

  const { error } = await supabase
    .from("computos")
    .upsert({ obra_id: obraId }, { onConflict: "obra_id", ignoreDuplicates: true });

  if (error) volver(base(slug), error.message);

  revalidatePath(base(slug));
  redirect(base(slug));
}

/**
 * El rubro de la obra que corresponde a un rubro del catálogo de tareas.
 *
 * Toda obra tiene el catálogo de rubros entero, así que casi siempre está; si
 * alguien lo borró o lo renombró, se crea de nuevo antes que dejar la tarea
 * colgada de nada.
 */
async function rubroDeObra(
  supabase: Supabase,
  obraId: string,
  porNombre: Map<string, { id: string; activo: boolean }>,
  nombre: string
) {
  const existente = porNombre.get(nombre.toLowerCase());
  if (existente) return existente;

  const { data, error } = await supabase
    .from("rubros")
    .insert({ obra_id: obraId, nombre, orden: 99, activo: true })
    .select("id, activo")
    .single();

  if (error || !data) throw new Error(error?.message ?? "No se pudo crear el rubro.");

  porNombre.set(nombre.toLowerCase(), data);
  return data;
}

type RenglonDesglose = {
  tipo: "Materiales" | "Mano de obra" | "Integrado";
  descripcion: string;
  unidad: string;
  cantidad: number;
  precio: number;
  /** El material del catálogo, cuando el renglón es uno. */
  materialId?: string | null;
  /** El consumo tal como se enunció: 18, de 18 kg por m². */
  consumo?: number | null;
  /** La unidad del consumo (kg). Siempre junto con `consumo`. */
  consumoUnidad?: string | null;
  /** La cotización pedida para esta subtarea, si se tildó "Cotización". */
  presupuestoId?: string | null;
  /** Si el cómputo toma lo cotizado en vez de lo computado. */
  usarCotizado?: boolean;
};

const TIPOS_DESGLOSE = ["Materiales", "Mano de obra", "Integrado"] as const;

/**
 * El consumo que llegó del navegador, o nada.
 *
 * La base exige que el número y la unidad vayan juntos y que el número sea
 * mayor que cero: media declaración no se puede convertir, así que un consumo
 * incompleto se descarta entero en vez de hacer fallar el guardado.
 */
function consumoDe(
  consumo: unknown,
  unidad: unknown
): { consumo: number | null; consumoUnidad: string | null } {
  const n = Number(consumo);
  const u = String(unidad ?? "").trim();
  if (!Number.isFinite(n) || n <= 0 || u === "") {
    return { consumo: null, consumoUnidad: null };
  }
  return { consumo: n, consumoUnidad: u };
}

/**
 * Rehace la cantidad de los renglones que declararon su consumo.
 *
 * La pantalla ya hizo esta cuenta para mostrarla, pero la cantidad es la que
 * manda en el precio de la tarea, y de ahí en el estimado de la obra y en el
 * peso de su avance físico. Así que la decide el servidor contra el catálogo y
 * no lo que llegó del navegador.
 *
 * Si el consumo no se puede convertir —el material perdió su envase, o alguien
 * le cambió la unidad al renglón— se borra en vez de quedar guardado diciendo
 * algo que no se puede verificar, y manda la cantidad que vino.
 */
async function derivarCantidades(supabase: Supabase, renglones: RenglonDesglose[]) {
  const conConsumo = renglones.filter((r) => r.consumo != null && r.materialId);
  if (conConsumo.length === 0) return;

  const { data } = await supabase
    .from("materiales")
    .select("id, unidad, contenido, contenido_unidad")
    .in("id", [...new Set(conConsumo.map((r) => r.materialId!))]);

  const porId = new Map(
    (data ?? []).map((m) => [
      m.id,
      {
        unidad: m.unidad,
        contenido: m.contenido === null ? null : Number(m.contenido),
        contenidoUnidad: m.contenido_unidad,
      },
    ])
  );

  for (const r of conConsumo) {
    const envase = envaseDelRenglon(r.unidad, porId.get(r.materialId!) ?? null);
    const cantidad = cantidadDesdeConsumo(r.consumo!, r.consumoUnidad ?? null, envase);
    if (cantidad === null) {
      r.consumo = null;
      r.consumoUnidad = null;
    } else {
      r.cantidad = cantidad;
    }
  }
}

/**
 * Reemplaza el desglose de una tarea y rehace sus precios.
 *
 * El precio de una tarea sale **sólo** de su desglose: por cada tipo, la suma
 * de cantidad × precio de sus renglones. Sin renglones de un tipo, ese precio
 * queda en cero. Las casillas de tipo de la tarea siguen a los renglones, y el
 * rubro prende en Cotizaciones los tipos que usen sus tareas (nunca los
 * apaga: puede tener cotizaciones cargadas).
 *
 * Devuelve el error en vez de redirigir: la usan acciones distintas, cada una
 * con su pantalla a la que volver.
 */
async function aplicarDesglose(
  supabase: Supabase,
  itemId: string,
  rubroId: string,
  renglones: RenglonDesglose[]
): Promise<string | null> {
  const { error: errorBorrado } = await supabase
    .from("computo_item_desglose")
    .delete()
    .eq("item_id", itemId);
  if (errorBorrado) return errorBorrado.message;

  if (renglones.length > 0) {
    const { error } = await supabase.from("computo_item_desglose").insert(
      renglones.map((r, orden) => ({
        item_id: itemId,
        tipo: r.tipo,
        descripcion: r.descripcion,
        unidad: r.unidad,
        cantidad: r.cantidad,
        precio_unitario: r.precio,
        material_id: r.materialId ?? null,
        consumo: r.consumo ?? null,
        consumo_unidad: r.consumo ? (r.consumoUnidad ?? null) : null,
        presupuesto_id: r.presupuestoId ?? null,
        usar_cotizado: Boolean(r.presupuestoId && r.usarCotizado),
        orden,
      }))
    );
    if (error) return error.message;
  }

  const suma = (tipo: RenglonDesglose["tipo"]) =>
    Math.round(
      renglones
        .filter((r) => r.tipo === tipo)
        .reduce((acc, r) => acc + r.cantidad * r.precio, 0) * 100
    ) / 100;
  const hay = (tipo: RenglonDesglose["tipo"]) => renglones.some((r) => r.tipo === tipo);

  const tipos = {
    usa_materiales: hay("Materiales"),
    usa_mano_obra: hay("Mano de obra"),
    usa_integrado: hay("Integrado"),
  };
  // Una tarea sin renglones no puede quedar sin ningún tipo (la base lo
  // rechaza): conserva los que tenía y queda en cero.
  const algunTipo = tipos.usa_materiales || tipos.usa_mano_obra || tipos.usa_integrado;

  const { data: itemTocado, error: errorItem } = await supabase
    .from("computo_items")
    .update({
      ...(algunTipo ? tipos : {}),
      precio_materiales: suma("Materiales"),
      precio_mano_obra: suma("Mano de obra"),
      precio_integrado: suma("Integrado"),
    })
    .eq("id", itemId)
    .select("id");
  if (errorItem) return errorItem.message;
  if (noTocoNada(itemTocado)) return sinPermisoPara("cambiar el desglose de esta tarea");

  if (!algunTipo) return null;

  const { data: rubro } = await supabase
    .from("rubros")
    .select("id, usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales")
    .eq("id", rubroId)
    .maybeSingle();

  if (
    rubro &&
    ((tipos.usa_materiales && !rubro.usa_materiales) ||
      (tipos.usa_mano_obra && !rubro.usa_mano_obra) ||
      (tipos.usa_integrado && !rubro.usa_mano_obra_y_materiales))
  ) {
    await supabase
      .from("rubros")
      .update({
        usa_materiales: rubro.usa_materiales || tipos.usa_materiales,
        usa_mano_obra: rubro.usa_mano_obra || tipos.usa_mano_obra,
        usa_mano_obra_y_materiales:
          rubro.usa_mano_obra_y_materiales || tipos.usa_integrado,
      })
      .eq("id", rubro.id);
  }

  return null;
}

/**
 * Guarda qué tareas del catálogo lleva la obra.
 *
 * Las que se tildan entran con cantidad cero y con **una copia del desglose
 * de modelo** de la tarea, que da su precio; en la obra se ajusta. Las que se
 * destildan salen con su cantidad y su desglose. Las que siguen tildadas no
 * se tocan.
 *
 * Tildar una tarea marca su rubro en la obra: si se va a computar, se va a
 * cotizar y a gastar, y el rubro tiene que aparecer en los desplegables.
 */
export async function guardarTareas(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const obraId = String(formData.get("obra_id") ?? "");
  const destino = `${base(slug)}/tareas`;

  const elegidas = new Set(formData.getAll("tarea").map(String));
  const propiasQueQuedan = new Set(formData.getAll("propia").map(String));

  const supabase = await createClient();

  const [{ data: actuales }, { data: catalogo }, { data: rubros }] =
    await Promise.all([
      supabase.from("computo_items").select("id, tarea_id").eq("obra_id", obraId),
      supabase.from("tareas").select("id, rubro, subrubro, nombre, unidad, orden"),
      supabase.from("rubros").select("id, nombre, activo").eq("obra_id", obraId),
    ]);

  const yaEstan = new Set(
    (actuales ?? []).map((i) => i.tarea_id).filter(Boolean) as string[]
  );

  // Las del catálogo destildadas, y las propias a las que les sacaron la tilde.
  const aBorrar = (actuales ?? [])
    .filter((i) =>
      i.tarea_id ? !elegidas.has(i.tarea_id) : !propiasQueQuedan.has(i.id)
    )
    .map((i) => i.id);

  if (aBorrar.length > 0) {
    const { data, error } = await supabase
      .from("computo_items")
      .delete()
      .in("id", aBorrar)
      .select("id");
    if (error) volver(destino, error.message);
    if (noTocoNada(data)) {
      volver(destino, sinPermisoPara("sacar tareas del cómputo"));
    }
  }

  const porNombre = new Map(
    (rubros ?? []).map((r) => [r.nombre.toLowerCase(), { id: r.id, activo: r.activo }])
  );

  const nuevas = (catalogo ?? []).filter(
    (t) => elegidas.has(t.id) && !yaEstan.has(t.id)
  );

  const filas = [];
  const rubrosAMarcar = new Set<string>();

  try {
    for (const t of nuevas) {
      const rubro = await rubroDeObra(supabase, obraId, porNombre, t.rubro);
      if (!rubro.activo) rubrosAMarcar.add(rubro.id);

      filas.push({
        obra_id: obraId,
        rubro_id: rubro.id,
        tarea_id: t.id,
        subrubro: t.subrubro,
        nombre: t.nombre,
        unidad: t.unidad,
        cantidad: 0,
        orden: t.orden,
      });
    }
  } catch (e) {
    volver(destino, e instanceof Error ? e.message : "No se pudo guardar.");
  }

  if (filas.length > 0) {
    const { data: creadas, error } = await supabase
      .from("computo_items")
      .insert(filas)
      .select("id, rubro_id, tarea_id");
    if (error) volver(destino, error.message);

    // Cada tarea nueva recibe su desglose de modelo.
    const { data: modelos } = await supabase
      .from("tarea_desglose")
      .select(
        "tarea_id, tipo, descripcion, unidad, cantidad, precio_unitario, consumo, consumo_unidad, material_id, orden"
      )
      .in(
        "tarea_id",
        nuevas.map((t) => t.id)
      )
      .order("orden");

    for (const item of creadas ?? []) {
      const renglones = (modelos ?? [])
        .filter((m) => m.tarea_id === item.tarea_id)
        .map((m) => ({
          tipo: m.tipo as RenglonDesglose["tipo"],
          descripcion: m.descripcion,
          unidad: m.unidad,
          cantidad: Number(m.cantidad),
          precio: Number(m.precio_unitario),
          materialId: m.material_id,
          consumo: m.consumo === null ? null : Number(m.consumo),
          consumoUnidad: m.consumo_unidad,
        }));
      if (renglones.length === 0) continue;

      const errorDesglose = await aplicarDesglose(
        supabase,
        item.id,
        item.rubro_id,
        renglones
      );
      if (errorDesglose) volver(destino, errorDesglose);
    }
  }

  if (rubrosAMarcar.size > 0) {
    const { error } = await supabase
      .from("rubros")
      .update({ activo: true })
      .in("id", [...rubrosAMarcar]);
    if (error) volver(destino, error.message);
  }

  revalidatePath("/", "layout");
  redirect(base(slug));
}

/**
 * Guarda cantidades y precios de la planilla, todo de una vez.
 *
 * Los campos llegan como `cantidad:<id>`, `pm:<id>` (materiales) y
 * `pmo:<id>` (mano de obra) y `pint:<id>` (integrado). Se actualizan sólo las filas que cambiaron.
 */
export async function guardarPlanilla(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const obraId = String(formData.get("obra_id") ?? "");
  const mes = String(formData.get("mes_precios") ?? "");

  const supabase = await createClient();

  if (/^\d{4}-\d{2}$/.test(mes)) {
    const { data, error } = await supabase
      .from("computos")
      .update({ mes_precios: `${mes}-01` })
      .eq("obra_id", obraId)
      // obra_id y no id: el cómputo se identifica por su obra y no tiene id.
      .select("obra_id");
    if (error) volver(base(slug), error.message);
    if (noTocoNada(data)) {
      volver(base(slug), sinPermisoPara("modificar el cómputo de esta obra"));
    }
  }

  const { data: actuales } = await supabase
    .from("computo_items")
    .select("id, nombre, unidad, cantidad, precio_materiales, precio_mano_obra, precio_integrado")
    .eq("obra_id", obraId);

  const numero = (clave: string, previo: number) => {
    const valor = formData.get(clave);
    if (valor === null || String(valor).trim() === "") return previo;
    const n = Number(String(valor).replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : previo;
  };

  for (const item of actuales ?? []) {
    const texto = (clave: string, previo: string) => {
      const valor = String(formData.get(clave) ?? "").trim();
      return valor === "" ? previo : valor;
    };
    const nombre = texto(`nombre:${item.id}`, item.nombre);
    const unidad = texto(`unidad:${item.id}`, item.unidad);
    const cantidad = numero(`cantidad:${item.id}`, Number(item.cantidad));
    const pm = numero(`pm:${item.id}`, Number(item.precio_materiales));
    const pmo = numero(`pmo:${item.id}`, Number(item.precio_mano_obra));
    const pint = numero(`pint:${item.id}`, Number(item.precio_integrado));

    if (
      nombre === item.nombre &&
      unidad === item.unidad &&
      cantidad === Number(item.cantidad) &&
      pm === Number(item.precio_materiales) &&
      pmo === Number(item.precio_mano_obra) &&
      pint === Number(item.precio_integrado)
    ) {
      continue;
    }

    const { data, error } = await supabase
      .from("computo_items")
      .update({
        nombre,
        unidad,
        cantidad,
        precio_materiales: pm,
        precio_mano_obra: pmo,
        precio_integrado: pint,
      })
      .eq("id", item.id)
      .select("id");

    if (error) volver(base(slug), error.message);

    // Sin filas es el RLS (`lib/permisos.ts`). Se frena en la primera: seguir
    // con el resto de la planilla sólo cambiaría cuántas filas no se guardaron
    // antes de decir "guardado".
    if (noTocoNada(data)) {
      volver(base(slug), sinPermisoPara("modificar el cómputo de esta obra"));
    }
  }

  revalidatePath(base(slug));
  redirect(`${base(slug)}?guardado=1`);
}

/** Carga o corrige el índice de un mes. */
export async function guardarIndiceCac(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const mes = String(formData.get("mes") ?? "");
  const valor = Number(formData.get("valor") ?? 0);
  const destino = `${base(slug)}/cac`;

  if (!/^\d{4}-\d{2}$/.test(mes)) volver(destino, "Elegí el mes del índice.");
  if (!Number.isFinite(valor) || valor <= 0) {
    volver(destino, "El índice tiene que ser mayor a cero.");
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("indices_cac")
    .upsert({ mes: `${mes}-01`, valor }, { onConflict: "mes" });

  if (error) volver(destino, error.message);

  revalidatePath("/", "layout");
  redirect(destino);
}

export async function eliminarIndiceCac(mes: string, formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const destino = `${base(slug)}/cac`;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("indices_cac")
    .delete()
    .eq("mes", mes)
    .select("mes");
  if (error) volver(destino, error.message);
  if (noTocoNada(data)) volver(destino, sinPermisoPara("borrar índices del CAC"));

  revalidatePath("/", "layout");
  redirect(destino);
}

function leerRenglones(formData: FormData): RenglonDesglose[] | null {
  try {
    const crudo = JSON.parse(String(formData.get("renglones") ?? "[]"));
    return (Array.isArray(crudo) ? crudo : [])
      .map((r) => ({
        tipo: TIPOS_DESGLOSE.includes(r.tipo) ? r.tipo : "Materiales",
        descripcion: String(r.descripcion ?? "").trim(),
        unidad: String(r.unidad ?? "").trim() || "un",
        cantidad: Math.max(Number(r.cantidad) || 0, 0),
        precio: Math.max(Number(r.precio) || 0, 0),
        materialId: typeof r.materialId === "string" && r.materialId ? r.materialId : null,
        ...consumoDe(r.consumo, r.consumoUnidad),
      }))
      // Un renglón sin nombre es uno que se agregó y no se usó.
      .filter((r) => r.descripcion !== "");
  } catch {
    return null;
  }
}

/**
 * Guarda el desglose de una tarea de la obra y rehace sus precios.
 *
 * Los renglones llegan juntos como JSON en `renglones`: son una lista que se
 * edita entera, y se reemplaza entera, igual que los items de un presupuesto.
 * Con `como_modelo` además queda como desglose de modelo de la tarea en el
 * catálogo, y lo reciben las obras que la tilden de acá en adelante.
 */
export async function guardarDesglose(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const itemId = String(formData.get("item_id") ?? "");
  const comoModelo = formData.get("como_modelo") === "1";
  const destino = `${base(slug)}/item/${itemId}`;

  const renglones = leerRenglones(formData);
  if (!renglones) volver(destino, "No se pudo leer el desglose.");

  const supabase = await createClient();

  const { data: item } = await supabase
    .from("computo_items")
    .select("id, rubro_id, tarea_id")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) volver(base(slug), "La tarea ya no está en el cómputo.");

  await derivarCantidades(supabase, renglones!);

  const error = await aplicarDesglose(supabase, item!.id, item!.rubro_id, renglones!);
  if (error) volver(destino, error);

  if (comoModelo && item!.tarea_id) {
    const { error: errorBorrado } = await supabase
      .from("tarea_desglose")
      .delete()
      .eq("tarea_id", item!.tarea_id);
    if (errorBorrado) volver(destino, errorBorrado.message);

    if (renglones!.length > 0) {
      const { error: errorModelo } = await supabase.from("tarea_desglose").insert(
        renglones!.map((r, orden) => ({
          tarea_id: item!.tarea_id!,
          tipo: r.tipo,
          descripcion: r.descripcion,
          unidad: r.unidad,
          cantidad: r.cantidad,
          precio_unitario: r.precio,
          material_id: r.materialId ?? null,
          consumo: r.consumo ?? null,
          consumo_unidad: r.consumo ? (r.consumoUnidad ?? null) : null,
          orden,
        }))
      );
      if (errorModelo) volver(destino, errorModelo.message);
    }
  }

  revalidatePath(base(slug));
  redirect(`${base(slug)}?guardado=1`);
}

/**
 * Corrige el nombre y la unidad de una tarea del cómputo, sola.
 *
 * Es lo que hace el "Confirmar" del lápiz en la planilla: se guarda esa fila
 * sin mandar el resto de la planilla, que puede tener cantidades a medio
 * cargar. Devuelve el error en vez de redirigir, porque la llama la pantalla
 * directo y sigue en el mismo lugar.
 */
export async function editarTareaDelComputo(
  itemId: string,
  nombre: string,
  unidad: string
): Promise<{ error?: string }> {
  const n = nombre.trim();
  const u = unidad.trim();

  if (!n) return { error: "La tarea necesita un nombre." };
  if (!u) return { error: "Elegí la unidad de la tarea." };

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("computo_items")
    .update({ nombre: n, unidad: u })
    .eq("id", itemId)
    .select("id");

  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("modificar esta tarea") };

  revalidatePath("/obras", "layout");
  return {};
}

// ============================ El catálogo de tareas ==========================

/**
 * Corrige el nombre, la unidad o el subrubro de una tarea **del catálogo**,
 * que es común a todas las obras.
 *
 * Cada obra tiene su copia de la tarea en el cómputo, con su nombre y su
 * unidad, porque se pueden cambiar ahí con el lápiz de la planilla. El
 * catálogo arreglado tiene que llegarles, pero sin pisar lo que alguien
 * decidió en una obra:
 *
 *   nombre   pasa a las copias que todavía tienen el nombre viejo del
 *            catálogo. Una que se renombró a mano conserva el suyo.
 *   unidad   pasa sólo a las copias que siguen en la unidad vieja **y no
 *            tienen cantidad ni medición**. Pasar 85 m² a "85 m³" cambiaría
 *            lo que el número dice sin cambiar el número: esas quedan como
 *            están, y se avisa cuántas.
 *   subrubro pasa a todas: en la obra no se cambia, es sólo el título bajo
 *            el que la tarea se agrupa en la planilla.
 */
export async function editarTareaDelCatalogo(
  tareaId: string,
  nombre: string,
  unidad: string,
  subrubro: string
): Promise<Resultado & { aviso?: string }> {
  const n = nombre.trim();
  const u = unidad.trim();
  const s = subrubro.trim() || null;
  if (!n) return { error: "La tarea necesita un nombre." };
  if (!u) return { error: "Elegí la unidad de la tarea." };

  const supabase = await createClient();

  const { data: antes, error: alLeer } = await supabase
    .from("tareas")
    .select("id, nombre, unidad, subrubro")
    .eq("id", tareaId)
    .maybeSingle();
  if (alLeer) return { error: alLeer.message };
  if (!antes) return { error: "La tarea ya no está en el catálogo." };
  if (antes.nombre === n && antes.unidad === u && antes.subrubro === s) return {};

  const { data, error } = await supabase
    .from("tareas")
    .update({ nombre: n, unidad: u, subrubro: s })
    .eq("id", tareaId)
    .select("id");
  // El catálogo no repite un nombre dentro de un rubro.
  if (error?.code === "23505") return { error: "Ya hay una tarea con ese nombre en este rubro." };
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("modificar el catálogo de tareas") };

  let aviso: string | undefined;

  if (antes.nombre !== n) {
    const { error: alRenombrar } = await supabase
      .from("computo_items")
      .update({ nombre: n })
      .eq("tarea_id", tareaId)
      .eq("nombre", antes.nombre);
    if (alRenombrar) return { error: alRenombrar.message };
  }

  if (antes.subrubro !== s) {
    const { error: alMover } = await supabase
      .from("computo_items")
      .update({ subrubro: s })
      .eq("tarea_id", tareaId);
    if (alMover) return { error: alMover.message };
  }

  if (antes.unidad !== u) {
    const { data: copias, error: alLeerCopias } = await supabase
      .from("computo_items")
      .select("id, cantidad, computo_item_medicion(id)")
      .eq("tarea_id", tareaId)
      .eq("unidad", antes.unidad);
    if (alLeerCopias) return { error: alLeerCopias.message };

    const vacias = (copias ?? []).filter(
      (c) => Number(c.cantidad) === 0 && c.computo_item_medicion.length === 0
    );
    if (vacias.length > 0) {
      const { error: alCambiar } = await supabase
        .from("computo_items")
        .update({ unidad: u })
        .in(
          "id",
          vacias.map((c) => c.id)
        );
      if (alCambiar) return { error: alCambiar.message };
    }

    const conCantidad = (copias ?? []).length - vacias.length;
    if (conCantidad > 0) {
      aviso =
        conCantidad === 1
          ? `Una obra ya tiene cantidad cargada en ${antes.unidad} para esta tarea: ahí sigue en ${antes.unidad}. Cambiala con el lápiz de la planilla si corresponde.`
          : `${conCantidad} obras ya tienen cantidad cargada en ${antes.unidad} para esta tarea: ahí sigue en ${antes.unidad}. Cambiala con el lápiz de la planilla si corresponde.`;
    }
  }

  revalidarComputo();
  return { aviso };
}

/**
 * Agrega una tarea al catálogo, que es de todas las obras.
 *
 * No es un "ítem propio": ése vive en una sola obra y no tiene composición de
 * modelo. Ésta queda en el catálogo, en su rubro, para que cualquier obra la
 * tilde y su composición mejore con el uso. Va al final de su rubro.
 */
/**
 * Hace de una tarea del catálogo la subtarea de otra —el pastinado de juntas,
 * del porcelanato—, o la suelta con `madreId` null. Un solo nivel: una
 * subtarea no tiene subtareas, y una tarea que las tiene no es subtarea.
 */
export async function vincularSubtarea(subtareaId: string, madreId: string | null): Promise<Resultado> {
  if (subtareaId === madreId) return { error: "Una tarea no puede ser subtarea de sí misma." };
  const supabase = await createClient();

  if (madreId) {
    const [{ data: madre, error: alLeerMadre }, { count, error: alContar }] = await Promise.all([
      supabase.from("tareas").select("id, madre_id").eq("id", madreId).maybeSingle(),
      supabase.from("tareas").select("id", { count: "exact", head: true }).eq("madre_id", subtareaId),
    ]);
    if (alLeerMadre) return { error: alLeerMadre.message };
    if (alContar) return { error: alContar.message };
    if (!madre) return { error: "Esa tarea ya no está en el catálogo." };
    if (madre.madre_id) return { error: "Una subtarea no puede tener subtareas." };
    if (count) return { error: "Esa tarea tiene subtareas: no puede ser subtarea de otra." };
  }

  const { data, error } = await supabase
    .from("tareas")
    .update({ madre_id: madreId })
    .eq("id", subtareaId)
    .select("id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("modificar el catálogo de tareas") };

  revalidatePath("/", "layout");
  return {};
}

/**
 * Pasa una tarea del catálogo al lugar de otra de su rubro, la de arriba o la
 * de abajo en su grupo: las flechas ▲▼ del catálogo (pedido del usuario,
 * 13/12/2026, para ordenar las tareas a mano).
 *
 * Renumera todo el rubro de 1 en adelante, así un orden repetido o con
 * huecos no deja trabado el cambio.
 */
export async function moverTareaDelCatalogo(tareaId: string, conId: string): Promise<Resultado> {
  if (tareaId === conId) return {};
  const supabase = await createClient();

  const { data: dos, error: alLeer } = await supabase.from("tareas").select("id, rubro").in("id", [tareaId, conId]);
  if (alLeer) return { error: alLeer.message };
  if (!dos || dos.length < 2) return { error: "Esa tarea ya no está en el catálogo." };
  if (dos[0].rubro !== dos[1].rubro) return { error: "Las dos tareas tienen que ser del mismo rubro." };

  const { data: delRubro, error: alLeerRubro } = await supabase
    .from("tareas")
    .select("id, orden")
    .eq("rubro", dos[0].rubro)
    .order("orden")
    .order("nombre");
  if (alLeerRubro) return { error: alLeerRubro.message };

  const ids = (delRubro ?? []).map((t) => t.id);
  const a = ids.indexOf(tareaId);
  const b = ids.indexOf(conId);
  [ids[a], ids[b]] = [ids[b], ids[a]];

  const antes = new Map((delRubro ?? []).map((t) => [t.id, t.orden]));
  const cambios = ids.map((id, i) => ({ id, orden: i + 1 })).filter((t) => antes.get(t.id) !== t.orden);
  for (const { id, orden } of cambios) {
    const { data, error } = await supabase.from("tareas").update({ orden }).eq("id", id).select("id");
    if (error) return { error: error.message };
    if (noTocoNada(data)) return { error: sinPermisoPara("modificar el catálogo de tareas") };
  }

  revalidarComputo();
  return {};
}

export async function crearTareaDelCatalogo(
  rubro: string,
  subrubro: string,
  nombre: string,
  unidad: string
): Promise<Resultado & { id?: string }> {
  const r = rubro.trim();
  const n = nombre.trim();
  const u = unidad.trim();
  if (!r) return { error: "La tarea necesita un rubro." };
  if (!n) return { error: "Poné el nombre de la tarea." };
  if (!u) return { error: "Elegí la unidad de la tarea." };

  const supabase = await createClient();

  // El rubro del catálogo se escribe como ya está escrito en él, si existe:
  // "Mamposterías y Tabiquerías" y no la versión de la obra con otra mayúscula.
  const { data: delRubro } = await supabase
    .from("tareas")
    .select("rubro, orden")
    .ilike("rubro", r.replace(/[\\%_]/g, (c) => `\\${c}`))
    .order("orden", { ascending: false })
    .limit(1);
  const comoEsta = delRubro?.[0]?.rubro ?? r;
  const orden = (delRubro?.[0]?.orden ?? 0) + 1;

  const { data, error } = await supabase
    .from("tareas")
    .insert({ rubro: comoEsta, subrubro: subrubro.trim() || null, nombre: n, unidad: u, orden })
    .select("id");
  if (error?.code === "23505") return { error: "Ya hay una tarea con ese nombre en este rubro." };
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("agregar tareas al catálogo") };

  revalidarComputo();
  return { id: data[0].id };
}

/**
 * Borra una tarea del catálogo, **si no la usa nadie**.
 *
 * Es para limpiar lo que sobra —repetidas, mal cargadas, de rubros que no se
 * hacen—, no para sacar una tarea de una obra: eso es destildarla. Por eso no
 * deja borrar una que esté:
 *
 *   en el cómputo de alguna obra   la copia de la obra quedaría suelta, sin
 *                                  catálogo, y su desglose de modelo se iría.
 *   en el dibujo de alguna planta  un muro, una capa o una pieza la nombra por
 *                                  su id, y quedaría "una tarea que ya no
 *                                  está".
 *
 * Dice dónde está, para que se la saque de ahí primero si de verdad sobra.
 */
export async function eliminarTareaDelCatalogo(tareaId: string): Promise<Resultado> {
  const supabase = await createClient();

  const [{ data: enObras, error: alBuscarObras }, { data: plantas, error: alBuscarPlantas }] =
    await Promise.all([
      supabase.from("computo_items").select("obra_id").eq("tarea_id", tareaId),
      supabase.from("plantas").select("nombre, dibujo, obras(nombre)"),
    ]);
  if (alBuscarObras) return { error: alBuscarObras.message };
  if (alBuscarPlantas) return { error: alBuscarPlantas.message };

  const idsDeObras = [...new Set((enObras ?? []).map((i) => i.obra_id))];
  if (idsDeObras.length > 0) {
    // La copia de la tarea cuelga del cómputo y no de la obra: el nombre se
    // busca aparte.
    const { data: nombres } = await supabase.from("obras").select("nombre").in("id", idsDeObras);
    const obras = (nombres ?? []).map((o) => o.nombre);
    if (obras.length < idsDeObras.length) obras.push("otra obra");
    return {
      error: `No se puede borrar: está en el cómputo de ${obras.join(", ")}. Sacala de ahí primero.`,
    };
  }

  // El dibujo nombra las tareas por su id, en cualquier parte del jsonb.
  const dibujadas = (plantas ?? []).filter((p) => JSON.stringify(p.dibujo ?? null).includes(tareaId));
  if (dibujadas.length > 0) {
    const nombres = dibujadas.map((p) => `${p.nombre} (${p.obras?.nombre ?? "otra obra"})`);
    return {
      error: `No se puede borrar: la usa el dibujo de ${nombres.join(", ")}. Cambiala ahí primero.`,
    };
  }

  const { data, error } = await supabase.from("tareas").delete().eq("id", tareaId).select("id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("borrar tareas del catálogo") };

  revalidarComputo();
  return {};
}

// ====================== Acciones directas de la planilla =====================
// Las llama la pantalla del cómputo sin formulario —tildar una tarea en el
// catálogo, el tacho de una fila, guardar un desglose desplegado— y siguen en
// el mismo lugar: devuelven el error en vez de redirigir, y la pantalla se
// refresca sola. Así no se pierde lo que se está cargando en otras filas.

type Resultado = { error?: string };

function revalidarComputo() {
  revalidatePath("/obras", "layout");
}

/**
 * Borra los pedidos "A cotizar" que salieron del desglose de estas tareas.
 * Se llama antes de borrar las tareas: después el enlace ya no existe. Lo que
 * ya se cotizó de verdad queda en su solapa.
 */
async function borrarPedidosDe(supabase: Supabase, itemIds: string[]) {
  if (itemIds.length === 0) return;
  const { data } = await supabase
    .from("computo_item_desglose")
    .select("presupuesto_id")
    .in("item_id", itemIds)
    .not("presupuesto_id", "is", null);
  const ids = (data ?? []).map((d) => d.presupuesto_id!);
  if (ids.length === 0) return;
  await supabase.from("presupuestos").delete().in("id", ids).eq("estado", "A cotizar");
}

/** Tilda o destilda una tarea del catálogo en la obra. */
export async function alternarTarea(
  obraId: string,
  tareaId: string,
  incluir: boolean
): Promise<Resultado> {
  const supabase = await createClient();

  if (!incluir) {
    const { data: aBorrar } = await supabase
      .from("computo_items")
      .select("id")
      .eq("obra_id", obraId)
      .eq("tarea_id", tareaId);
    await borrarPedidosDe(supabase, (aBorrar ?? []).map((i) => i.id));

    const { data, error } = await supabase
      .from("computo_items")
      .delete()
      .eq("obra_id", obraId)
      .eq("tarea_id", tareaId)
      .select("id");
    if (error) return { error: error.message };
    // Destildar una tarea que no estaba no borra nada y está bien: el candado
    // sólo aplica cuando había filas para borrar.
    if ((aBorrar ?? []).length > 0 && noTocoNada(data)) {
      return { error: sinPermisoPara("sacar tareas del cómputo") };
    }
    revalidarComputo();
    return {};
  }

  const { data: ya } = await supabase
    .from("computo_items")
    .select("id")
    .eq("obra_id", obraId)
    .eq("tarea_id", tareaId)
    .maybeSingle();
  if (ya) return {};

  const [{ data: tarea }, { data: rubros }, { data: modelo }] = await Promise.all([
    supabase
      .from("tareas")
      .select("id, rubro, subrubro, nombre, unidad, orden")
      .eq("id", tareaId)
      .maybeSingle(),
    supabase.from("rubros").select("id, nombre, activo").eq("obra_id", obraId),
    supabase
      .from("tarea_desglose")
      .select(
        "tipo, descripcion, unidad, cantidad, precio_unitario, consumo, consumo_unidad, material_id, orden"
      )
      .eq("tarea_id", tareaId)
      .order("orden"),
  ]);

  if (!tarea) return { error: "La tarea ya no está en el catálogo." };

  const porNombre = new Map(
    (rubros ?? []).map((r) => [r.nombre.toLowerCase(), { id: r.id, activo: r.activo }])
  );

  let rubro: { id: string; activo: boolean };
  try {
    rubro = await rubroDeObra(supabase, obraId, porNombre, tarea.rubro);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo agregar." };
  }

  const { data: item, error } = await supabase
    .from("computo_items")
    .insert({
      obra_id: obraId,
      rubro_id: rubro.id,
      tarea_id: tarea.id,
      subrubro: tarea.subrubro,
      nombre: tarea.nombre,
      unidad: tarea.unidad,
      cantidad: 0,
      orden: tarea.orden,
    })
    .select("id")
    .single();
  if (error || !item) return { error: error?.message ?? "No se pudo agregar." };

  const renglones = (modelo ?? []).map((m) => ({
    tipo: m.tipo as RenglonDesglose["tipo"],
    descripcion: m.descripcion,
    unidad: m.unidad,
    cantidad: Number(m.cantidad),
    precio: Number(m.precio_unitario),
    materialId: m.material_id,
    consumo: m.consumo === null ? null : Number(m.consumo),
    consumoUnidad: m.consumo_unidad,
  }));
  if (renglones.length > 0) {
    const errorDesglose = await aplicarDesglose(supabase, item.id, rubro.id, renglones);
    if (errorDesglose) return { error: errorDesglose };
  }

  if (!rubro.activo) {
    await supabase.from("rubros").update({ activo: true }).eq("id", rubro.id);
  }

  revalidarComputo();
  return {};
}

/**
 * Una tarea nueva creada desde el cómputo de la obra ("+ Crear tarea nueva").
 *
 * Se inserta como fila de la obra sin `tarea_id`, y el disparador
 * `sumar_tarea_al_catalogo` la suma al catálogo común y la engancha: así queda
 * para que las demás obras la tilden. Si el catálogo ya tenía una con ese
 * nombre en ese rubro, usa ésa; si ésa ya estaba en la obra, el error lo dice.
 */
export async function crearTareaPropia(
  obraId: string,
  rubroId: string,
  nombre: string,
  unidad: string
): Promise<Resultado> {
  const n = nombre.trim();
  if (!rubroId) return { error: "Elegí el rubro de la tarea." };
  if (!n) return { error: "Poné el nombre de la tarea." };

  const supabase = await createClient();

  const { error } = await supabase.from("computo_items").insert({
    obra_id: obraId,
    rubro_id: rubroId,
    nombre: n,
    unidad: unidad.trim() || "gl",
    orden: 999,
  });
  if (error) return { error: error.message };

  await supabase.from("rubros").update({ activo: true }).eq("id", rubroId);

  revalidarComputo();
  return {};
}

/** El tacho de una fila: saca la tarea del cómputo, con su desglose. */
export async function quitarItem(itemId: string): Promise<Resultado> {
  const supabase = await createClient();
  await borrarPedidosDe(supabase, [itemId]);
  const { data, error } = await supabase
    .from("computo_items")
    .delete()
    .eq("id", itemId)
    .select("id");
  if (error) return { error: error.message };
  if (noTocoNada(data)) return { error: sinPermisoPara("sacar esta tarea del cómputo") };
  revalidarComputo();
  return {};
}

export type RenglonParaGuardar = {
  tipo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precio: number;
  materialId?: string | null;
  consumo?: number | null;
  consumoUnidad?: string | null;
  presupuestoId?: string | null;
  /** Tildada la casilla "Cotización". */
  cotizar?: boolean;
  usarCotizado?: boolean;
};

/** El tipo de cotización que le corresponde a cada tipo de subtarea. */
const TIPO_COTIZACION: Record<RenglonDesglose["tipo"], string> = {
  Materiales: "Materiales",
  "Mano de obra": "Mano de obra",
  Integrado: "Mano de obra y materiales",
};

/**
 * Lleva a Cotizaciones lo que se tildó en el desglose.
 *
 * Una subtarea tildada sin cotización enlazada crea un pedido "A cotizar":
 * sin proveedor, con lo que suma en la obra como referencia. Mientras siga
 * siendo un pedido, su monto acompaña al cómputo. Destildar —o quitar el
 * renglón— borra el pedido si todavía no se cotizó; si ya tiene proveedor y
 * precio, la cotización se queda en su solapa y sólo se corta el enlace.
 */
async function sincronizarCotizaciones(
  supabase: Supabase,
  item: { id: string; obra_id: string; rubro_id: string; nombre: string; cantidad: number },
  renglones: (RenglonDesglose & { cotizar: boolean })[]
): Promise<string | null> {
  const { data: anteriores } = await supabase
    .from("computo_item_desglose")
    .select("presupuesto_id")
    .eq("item_id", item.id)
    .not("presupuesto_id", "is", null);

  const enlazadas = [
    ...new Set([
      ...(anteriores ?? []).map((a) => a.presupuesto_id!),
      ...renglones.map((r) => r.presupuestoId).filter((x): x is string => Boolean(x)),
    ]),
  ];

  const { data: cotizaciones } = enlazadas.length
    ? await supabase.from("presupuestos").select("id, estado").in("id", enlazadas)
    : { data: [] as { id: string; estado: string }[] };
  const estado = new Map((cotizaciones ?? []).map((c) => [c.id, c.estado]));

  const montoEnObra = (r: RenglonDesglose) =>
    Math.round(r.cantidad * r.precio * item.cantidad * 100) / 100;
  const detalle = (r: RenglonDesglose) => `${item.nombre} — ${r.descripcion}`;

  for (const r of renglones) {
    // Una cotización que se borró desde su solapa ya no está.
    if (r.presupuestoId && !estado.has(r.presupuestoId)) r.presupuestoId = null;

    if (r.cotizar && !r.presupuestoId) {
      const { data, error } = await supabase
        .from("presupuestos")
        .insert({
          obra_id: item.obra_id,
          rubro_id: item.rubro_id,
          tipo: TIPO_COTIZACION[r.tipo],
          estado: "A cotizar",
          monto: montoEnObra(r),
          detalle: detalle(r),
        })
        .select("id")
        .single();
      if (error || !data) return error?.message ?? "No se pudo pedir la cotización.";
      r.presupuestoId = data.id;
      r.usarCotizado = false;
    } else if (r.cotizar && r.presupuestoId && estado.get(r.presupuestoId) === "A cotizar") {
      const { error } = await supabase
        .from("presupuestos")
        .update({ tipo: TIPO_COTIZACION[r.tipo], monto: montoEnObra(r), detalle: detalle(r) })
        .eq("id", r.presupuestoId);
      if (error) return error.message;
    } else if (!r.cotizar && r.presupuestoId) {
      r.presupuestoId = null;
      r.usarCotizado = false;
    }
  }

  // Los pedidos que quedaron sin renglón y nunca se cotizaron, se van.
  const siguen = new Set(renglones.map((r) => r.presupuestoId).filter(Boolean));
  const huerfanos = enlazadas.filter((id) => !siguen.has(id) && estado.get(id) === "A cotizar");
  if (huerfanos.length) {
    // Primero el desglose actual suelta el enlace, para que el borrado no
    // dependa del orden en que se reemplazan los renglones.
    await supabase
      .from("computo_item_desglose")
      .update({ presupuesto_id: null })
      .in("presupuesto_id", huerfanos);
    const { error } = await supabase.from("presupuestos").delete().in("id", huerfanos);
    if (error) return error.message;
  }

  return null;
}

/**
 * Guarda el desglose de una tarea desde la planilla y, si se pidió, lo deja
 * como modelo de esa tarea para las obras que vengan.
 */
export async function guardarDesgloseDe(
  itemId: string,
  crudos: RenglonParaGuardar[],
  comoModelo: boolean
): Promise<Resultado & { aviso?: string }> {
  const renglones = limpiarRenglones(crudos);

  const supabase = await createClient();

  const { data: item } = await supabase
    .from("computo_items")
    .select("id, obra_id, rubro_id, tarea_id, nombre, cantidad")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return { error: "La tarea ya no está en el cómputo." };

  // Antes de las cotizaciones: el monto del pedido sale de la cantidad.
  await derivarCantidades(supabase, renglones);

  const errorCotizar = await sincronizarCotizaciones(
    supabase,
    { ...item, cantidad: Number(item.cantidad) },
    renglones
  );
  if (errorCotizar) return { error: errorCotizar };

  const error = await aplicarDesglose(supabase, item.id, item.rubro_id, renglones);
  if (error) return { error };

  let aviso: string | undefined;
  if (comoModelo && item.tarea_id) {
    const r = await reemplazarModelo(supabase, item.tarea_id, renglones, item.id);
    if (r.error) return { error: r.error };
    aviso = avisoDelModelo(r);
  }

  revalidarComputo();
  return { aviso };
}

/** Lo que llegó del navegador, limpio: tipos conocidos, nada negativo. */
function limpiarRenglones(crudos: RenglonParaGuardar[]) {
  return crudos
    .map((r) => ({
      tipo: (TIPOS_DESGLOSE as readonly string[]).includes(r.tipo)
        ? (r.tipo as RenglonDesglose["tipo"])
        : "Materiales",
      descripcion: String(r.descripcion ?? "").trim(),
      unidad: String(r.unidad ?? "").trim() || "un",
      cantidad: Math.max(Number(r.cantidad) || 0, 0),
      precio: Math.max(Number(r.precio) || 0, 0),
      materialId: r.materialId || null,
      ...consumoDe(r.consumo, r.consumoUnidad),
      presupuestoId: r.presupuestoId || null,
      cotizar: Boolean(r.cotizar),
      usarCotizado: Boolean(r.usarCotizado),
    }))
    .filter((r) => r.descripcion !== "");
}

/* ===================== La composición de una tarea del catálogo ============ */

/** Un renglón de desglose como lo devuelve la base, listo para firmar. */
type RenglonLeido = {
  tipo: string;
  descripcion: string;
  unidad: string;
  cantidad: number | string;
  precio_unitario: number | string;
  material_id: string | null;
  consumo: number | string | null;
  consumo_unidad: string | null;
};

const paraFirmar = (r: RenglonLeido) => ({
  tipo: r.tipo,
  descripcion: r.descripcion,
  unidad: r.unidad,
  cantidad: Number(r.cantidad),
  precio: Number(r.precio_unitario),
  materialId: r.material_id,
  consumo: r.consumo === null ? null : Number(r.consumo),
  consumoUnidad: r.consumo_unidad,
});

const COLUMNAS_DE_RENGLON =
  "tipo, descripcion, unidad, cantidad, precio_unitario, material_id, consumo, consumo_unidad, orden";

/**
 * Deja una composición como modelo de una tarea del catálogo, **y se la lleva
 * a las obras que todavía tienen la copia del modelo anterior**.
 *
 * Una obra cuyo desglose de esta tarea es idéntico al modelo viejo no lo
 * decidió nadie: es lo que vino al tildarla. Esa se actualiza sola. Una que se
 * ajustó —otro precio, otro consumo, un renglón más— conserva el suyo: es
 * trabajo de esa obra, y la planilla le avisa que el catálogo dice otra cosa.
 * Tampoco se toca una que tenga un renglón pedido a cotizar: reemplazarla
 * soltaría el pedido.
 *
 * `excepto` es la obra desde la que se guardó como modelo: a esa ya se le
 * guardó su desglose.
 */
async function reemplazarModelo(
  supabase: Supabase,
  tareaId: string,
  crudos: RenglonDesglose[],
  excepto: string | null
): Promise<{ error?: string; actualizadas: number; conservadas: number }> {
  // El modelo no tiene cotizaciones: son de cada obra.
  const renglones: RenglonDesglose[] = crudos.map((r) => ({
    tipo: r.tipo,
    descripcion: r.descripcion,
    unidad: r.unidad,
    cantidad: r.cantidad,
    precio: r.precio,
    materialId: r.materialId ?? null,
    consumo: r.consumo ?? null,
    consumoUnidad: r.consumo ? (r.consumoUnidad ?? null) : null,
  }));
  const nada = { actualizadas: 0, conservadas: 0 };

  const { data: viejo, error: alLeer } = await supabase
    .from("tarea_desglose")
    .select(COLUMNAS_DE_RENGLON)
    .eq("tarea_id", tareaId)
    .order("orden");
  if (alLeer) return { error: alLeer.message, ...nada };
  const firmaVieja = firmaDeDesglose((viejo ?? []).map(paraFirmar));
  const firmaNueva = firmaDeDesglose(renglones);
  if (firmaVieja === firmaNueva) return nada;

  const { data: borrados, error: errorBorrado } = await supabase
    .from("tarea_desglose")
    .delete()
    .eq("tarea_id", tareaId)
    .select("id");
  if (errorBorrado) return { error: errorBorrado.message, ...nada };
  if ((viejo ?? []).length > 0 && noTocoNada(borrados)) {
    return { error: sinPermisoPara("cambiar el catálogo de tareas"), ...nada };
  }

  if (renglones.length > 0) {
    const { data: escritos, error: errorModelo } = await supabase
      .from("tarea_desglose")
      .insert(
        renglones.map((r, orden) => ({
          tarea_id: tareaId,
          tipo: r.tipo,
          descripcion: r.descripcion,
          unidad: r.unidad,
          cantidad: r.cantidad,
          precio_unitario: r.precio,
          material_id: r.materialId ?? null,
          consumo: r.consumo ?? null,
          consumo_unidad: r.consumo ? (r.consumoUnidad ?? null) : null,
          orden,
        }))
      )
      .select("id");
    if (errorModelo) return { error: errorModelo.message, ...nada };
    if (noTocoNada(escritos)) {
      return { error: sinPermisoPara("cambiar el catálogo de tareas"), ...nada };
    }
  }

  // Las obras que tienen la tarea, con su desglose.
  const { data: items, error: alLeerObras } = await supabase
    .from("computo_items")
    .select(`id, rubro_id, computo_item_desglose(${COLUMNAS_DE_RENGLON}, presupuesto_id)`)
    .eq("tarea_id", tareaId);
  if (alLeerObras) return { error: alLeerObras.message, ...nada };

  let actualizadas = 0;
  let conservadas = 0;
  for (const item of items ?? []) {
    if (item.id === excepto) continue;
    const suyo = [...item.computo_item_desglose].sort((a, b) => a.orden - b.orden);
    const firma = firmaDeDesglose(suyo.map(paraFirmar));
    if (firma === firmaNueva) continue;
    if (firma !== firmaVieja || suyo.some((r) => r.presupuesto_id)) {
      conservadas += 1;
      continue;
    }
    const error = await aplicarDesglose(supabase, item.id, item.rubro_id, renglones);
    if (error) return { error, actualizadas, conservadas };
    actualizadas += 1;
  }

  return { actualizadas, conservadas };
}

/** Qué les pasó a las obras, en una línea. Nada si no tenía ninguna. */
function avisoDelModelo({ actualizadas, conservadas }: { actualizadas: number; conservadas: number }) {
  const partes: string[] = [];
  if (actualizadas > 0) {
    partes.push(
      actualizadas === 1
        ? "Se actualizó en 1 obra que tenía la composición anterior"
        : `Se actualizó en ${actualizadas} obras que tenían la composición anterior`
    );
  }
  if (conservadas > 0) {
    partes.push(
      conservadas === 1
        ? "1 obra la tiene ajustada a mano y la conserva"
        : `${conservadas} obras la tienen ajustada a mano y la conservan`
    );
  }
  return partes.length > 0 ? `${partes.join("; ")}.` : undefined;
}

/** La composición de una tarea del catálogo, para editarla desde el catálogo. */
export async function leerModeloDeTarea(tareaId: string): Promise<{
  renglones?: {
    tipo: RenglonDesglose["tipo"];
    descripcion: string;
    unidad: string;
    cantidad: number;
    precio: number;
    materialId: string | null;
    consumo: number | null;
    consumoUnidad: string | null;
  }[];
  error?: string;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tarea_desglose")
    .select(COLUMNAS_DE_RENGLON)
    .eq("tarea_id", tareaId)
    .order("orden");
  if (error) return { error: error.message };
  return {
    renglones: (data ?? []).map((r) => ({
      ...paraFirmar(r),
      tipo: r.tipo as RenglonDesglose["tipo"],
    })),
  };
}

/**
 * Guarda la composición de una tarea del catálogo: qué lleva **una unidad**
 * de la tarea —cuántos ladrillos, cuánto mortero, cuánta mano de obra por
 * m²—. Es lo que se copia al tildarla en una obra, y lo que les llega a las
 * obras que todavía tienen la anterior (`reemplazarModelo`).
 */
export async function guardarModeloDeTarea(
  tareaId: string,
  crudos: RenglonParaGuardar[]
): Promise<Resultado & { aviso?: string }> {
  const renglones = limpiarRenglones(crudos);
  const supabase = await createClient();

  const { data: tarea } = await supabase.from("tareas").select("id").eq("id", tareaId).maybeSingle();
  if (!tarea) return { error: "La tarea ya no está en el catálogo." };

  await derivarCantidades(supabase, renglones);
  const r = await reemplazarModelo(supabase, tareaId, renglones, null);
  if (r.error) return { error: r.error };

  revalidarComputo();
  return { aviso: avisoDelModelo(r) };
}

/* ========================== La medición de una tarea ======================= */

export type ElementoParaGuardar = {
  nivel: string | null;
  etiqueta: string | null;
  forma: string;
  a: number | null;
  b: number | null;
  c: number | null;
  unidades: number;
};

export type ElementoGuardado = {
  /** De dónde salió: cargado a mano, o medido por el dibujo de las plantas. */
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

/**
 * Los elementos medidos de una tarea.
 *
 * Se piden al abrir la medición y no con la planilla: son muchos y casi nunca
 * se miran. Devuelve el error en vez de redirigir porque la llama la pantalla
 * y sigue en el mismo lugar.
 */
export async function leerMedicionDe(
  itemId: string
): Promise<{ elementos?: ElementoGuardado[]; error?: string }> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("computo_item_medicion")
    .select("origen, nivel, etiqueta, forma, a, b, c, unidades, cantidad, orden")
    .eq("item_id", itemId)
    .order("orden");

  if (error) return { error: error.message };

  return {
    elementos: (data ?? []).map((e) => ({
      origen: e.origen === "plano" ? "plano" : "mano",
      nivel: e.nivel,
      etiqueta: e.etiqueta,
      forma: e.forma as Forma,
      a: e.a === null ? null : Number(e.a),
      b: e.b === null ? null : Number(e.b),
      c: e.c === null ? null : Number(e.c),
      unidades: Number(e.unidades),
      cantidad: Number(e.cantidad),
    })),
  };
}

/**
 * Guarda la medición de una tarea y le rehace la cantidad.
 *
 * La lista se reemplaza entera, igual que el desglose. La cantidad de la
 * tarea pasa a ser la suma de los elementos y la calcula el servidor: es la
 * que multiplica todos los precios del cómputo y de ahí sale el peso del
 * avance físico de la obra, así que no se toma la que vino del navegador.
 *
 * **Lo que vino del plano no se toca**: la lista que llega es la de mano, y
 * los renglones que midió el dibujo de las plantas siguen donde están y
 * siguen sumando. Se cambian pasando el plano de nuevo, no desde acá.
 *
 * Una medición vacía borra los elementos pero **deja la cantidad como está**,
 * si tampoco hay nada del plano. Abrir la medición de una tarea que tiene su
 * cantidad escrita a mano, mirarla y cerrarla no tiene por qué ponerla en
 * cero: para eso está el campo.
 *
 * Devuelve la cantidad que quedó. La planilla la escribió una vez en su estado
 * al abrirse y no se entera sola de que cambió: sin esto, guardar la medición
 * de una tarea dejaba su celda en el número viejo hasta recargar la página.
 */
export async function guardarMedicionDe(
  itemId: string,
  crudos: ElementoParaGuardar[]
): Promise<Resultado & { cantidad?: number }> {
  const elementos = crudos
    .map((e) => {
      const forma = (FORMAS.some((f) => f.valor === e.forma) ? e.forma : "prisma") as Forma;
      const usa = medidasDe(forma);
      const medida = (cual: "a" | "b" | "c") => {
        if (!usa.includes(cual)) return null;
        const n = Number(e[cual]);
        return e[cual] === null || !Number.isFinite(n) || n <= 0 ? null : n;
      };
      const unidades = Number(e.unidades);

      return {
        nivel: texto(e.nivel),
        etiqueta: texto(e.etiqueta),
        forma,
        a: medida("a"),
        b: medida("b"),
        c: medida("c"),
        unidades: Number.isFinite(unidades) && unidades > 0 ? unidades : 1,
      };
    })
    // Un elemento sin ninguna medida y sin nombre es una fila que se agregó y
    // no se usó. Con nombre se queda, aunque no mida: es lo que falta medir.
    .filter((e) => e.etiqueta !== null || e.a !== null || e.b !== null || e.c !== null);

  const supabase = await createClient();

  const { data: item } = await supabase
    .from("computo_items")
    .select("id, cantidad")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return { error: "La tarea ya no está en el cómputo." };

  // Lo que midió el plano: se queda, y entra en la cantidad.
  const { data: delPlano, error: errorPlano } = await supabase
    .from("computo_item_medicion")
    .select("cantidad")
    .eq("item_id", itemId)
    .eq("origen", "plano");
  if (errorPlano) return { error: errorPlano.message };

  const { error: errorBorrado } = await supabase
    .from("computo_item_medicion")
    .delete()
    .eq("item_id", itemId)
    .eq("origen", "mano");
  if (errorBorrado) return { error: errorBorrado.message };

  // Sin ningún elemento, ni de mano ni del plano, la cantidad se queda como
  // estaba, y es la que se devuelve.
  if (elementos.length === 0 && !delPlano?.length) return cerrar(Number(item.cantidad));

  if (elementos.length > 0) {
    const { data: guardados, error } = await supabase
      .from("computo_item_medicion")
      .insert(
        elementos.map((e, orden) => ({
          item_id: itemId,
          ...e,
          cantidad: cantidadDeElemento(e),
          orden,
        }))
      )
      .select("id");
    if (error) return { error: error.message };
    if (noTocoNada(guardados)) return { error: sinPermisoPara("guardar la medición") };
  }

  // La cantidad de la tarea, con los tres decimales que guarda su columna.
  const sumaDelPlano = (delPlano ?? []).reduce((t, r) => t + Number(r.cantidad), 0);
  const total = Math.round((totalDeMedicion(elementos) + sumaDelPlano) * 1000) / 1000;
  const { data: actualizado, error: errorCantidad } = await supabase
    .from("computo_items")
    .update({ cantidad: total })
    .eq("id", itemId)
    .select("id");
  if (errorCantidad) return { error: errorCantidad.message };
  if (noTocoNada(actualizado)) return { error: sinPermisoPara("guardar la medición") };

  return cerrar(total);

  function cerrar(cantidad: number) {
    revalidarComputo();
    return { cantidad };
  }
}

/** Lo que llega vacío de un campo de texto es nada, no una cadena vacía. */
function texto(valor: string | null | undefined): string | null {
  const limpio = String(valor ?? "").trim();
  return limpio === "" ? null : limpio;
}

/* ===================== El pedido de cotización unificado =================== */

/**
 * El texto que nombra de dónde salió el pedido. Con pocas tareas las nombra a
 * todas, que es lo que el corralón va a querer saber; con muchas, las primeras
 * y cuántas más, para que el renglón del listado siga siendo legible.
 */
function detalleDelPedido(nombres: string[]): string {
  if (nombres.length <= 3) return `Cómputo: ${nombres.join(", ")}`;
  return `Cómputo: ${nombres.length} tareas (${nombres.slice(0, 2).join(", ")} y ${
    nombres.length - 2
  } más)`;
}

/**
 * Pide **una** cotización por las tareas tildadas en el cómputo.
 *
 * El desglose de todas se suma en una sola lista de materiales —el cemento de
 * la mampostería y el del revoque son un renglón— y esa lista va como items
 * del presupuesto, con la cantidad y sin precio: lo que se le manda al
 * corralón para que ponga los suyos. Antes se pedía una cotización por
 * renglón de desglose y salían cinco pedidos sueltos por una sola tarea.
 *
 * No confía en lo que llega del navegador: las cantidades se rehacen leyendo
 * el cómputo, igual que el pase del plano.
 */
export async function pedirCotizacion(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const obraId = String(formData.get("obra_id") ?? "");
  const rubroId = String(formData.get("rubro_id") ?? "");
  const itemIds = [...new Set(formData.getAll("item").map(String).filter(Boolean))];

  const destino = `${base(slug)}/cotizar?items=${encodeURIComponent(itemIds.join(","))}`;

  if (itemIds.length === 0) volver(base(slug), "No se eligió ninguna tarea para cotizar.");

  const supabase = await createClient();

  // El rubro al que se anota el pedido tiene que ser de esta obra: es el que
  // después va a mostrar lo cotizado contra lo computado.
  const { data: rubro } = await supabase
    .from("rubros")
    .select("id")
    .eq("id", rubroId)
    .eq("obra_id", obraId)
    .maybeSingle();
  if (!rubro) volver(destino, "Elegí a qué rubro se anota la cotización.");

  const computo = await getComputo(obraId);
  if (!computo) volver(destino, "Esta obra todavía no tiene cómputo.");

  const elegidos = computo.items.filter((i) => itemIds.includes(i.id));
  if (elegidos.length === 0) {
    volver(destino, "Las tareas elegidas ya no están en el cómputo.");
  }

  // La casilla de una tarea ya pedida viene apagada, pero el action se puede
  // llamar igual: pedir dos veces lo mismo se frena acá y se dice cuál, en vez
  // de dejarlas afuera en silencio.
  const pedidas = await getTareasPedidas(obraId);
  const repetidas = elegidos.filter((i) => pedidas.has(i.id));
  if (repetidas.length) {
    volver(
      destino,
      `Ya hay un pedido de cotización abierto con ${repetidas
        .map((i) => `"${i.nombre}"`)
        .join(", ")}. Cotizalo o descartalo antes de volver a pedirlo.`
    );
  }

  const catalogo = await getMaterialesParaListado();
  const listado = listadoDeMateriales(elegidos, catalogo);
  if (listado.length === 0) {
    volver(
      destino,
      "Las tareas elegidas no tienen materiales en su desglose: no hay nada que pedir."
    );
  }

  // Sólo lo que apunta al catálogo puede ir como item: el item se guarda por
  // id de material. Lo que en el desglose es nada más que texto se nombra en
  // las observaciones, que es lo que el proveedor va a leer igual, en vez de
  // quedar afuera sin que nadie se entere.
  const items = listado.filter((m) => m.materialId !== null);
  const sueltos = listado.filter((m) => m.materialId === null);

  const monto = Math.round(listado.reduce((a, m) => a + m.importe, 0) * 100) / 100;

  const observaciones = sueltos.length
    ? [
        "Sin material del catálogo, a cotizar aparte:",
        ...sueltos.map(
          (m) => `· ${m.descripcion} — ${m.cantidad.toLocaleString("es-AR")} ${m.unidad}`
        ),
      ].join("\n")
    : null;

  const { data: pedido, error } = await supabase
    .from("presupuestos")
    .insert({
      obra_id: obraId,
      rubro_id: rubroId,
      tipo: "Materiales",
      estado: "A cotizar",
      monto,
      detalle: detalleDelPedido(elegidos.map((i) => i.nombre)),
      observaciones,
    })
    .select("id")
    .single();

  if (error || !pedido) {
    volver(destino, error?.message ?? sinPermisoPara("pedir la cotización"));
  }

  // Un pedido a medio hacer sería peor que no haberlo hecho: si algo de lo
  // que sigue falla, se deshace entero y se avisa.
  const deshacer = async (mensaje: string): Promise<never> => {
    await supabase.from("presupuestos").delete().eq("id", pedido.id);
    volver(destino, mensaje);
  };

  if (items.length) {
    const { error: alGuardarItems } = await supabase.from("presupuesto_materiales").insert(
      items.map((m, i) => ({
        presupuesto_id: pedido.id,
        material_id: m.materialId!,
        cantidad: Math.round(m.cantidad * 100) / 100,
        // Sin precio: lo pone el proveedor cuando conteste. Un cero se leería
        // como gratis.
        precio_unitario: null,
        orden: i,
      }))
    );
    if (alGuardarItems) await deshacer(alGuardarItems.message);
  }

  // De qué tareas salió. El `detalle` las nombra en un texto, que no se puede
  // consultar: esto es lo que deja a la tabla de cómputo mostrar tildado lo
  // que ya se mandó a cotizar.
  const { error: alGuardarTareas } = await supabase
    .from("presupuesto_computo_items")
    .insert(elegidos.map((i) => ({ presupuesto_id: pedido.id, item_id: i.id })));
  if (alGuardarTareas) await deshacer(alGuardarTareas.message);

  revalidarComputo();
  redirect(`/obras/${slug}/presupuestos?nuevo=${pedido.id}`);
}
