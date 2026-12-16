"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { noTocoNada, sinPermisoPara } from "@/lib/permisos";
import { ROL_CON_EMPRESA, leerRol } from "@/lib/roles";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Invita a alguien por email: le llega un link para elegir su contraseña y
 * entrar. El rol y la empresa quedan puestos desde ya, así que el primer día
 * ve lo que le corresponde sin que nadie tenga que volver a esta pantalla.
 *
 * Es la única puerta para sumar usuarios: el registro público de Supabase va
 * apagado (ver CONTEXTO.md), porque con él cualquiera que tuviera la clave
 * pública —que viaja en la página— podía crearse una cuenta.
 */
export async function invitarUsuario(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const nombre = String(formData.get("nombre") ?? "").trim();
  const rol = leerRol(String(formData.get("rol") ?? ""));
  const empresaId = String(formData.get("empresa_id") ?? "");

  const volver = (mensaje: string): never =>
    redirect(`/usuarios?error=${encodeURIComponent(mensaje)}`);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) volver("Poné un email válido.");
  if (!nombre) volver("El usuario necesita un nombre y apellido.");
  if (!rol) return volver("Elegí un rol.");
  if (rol === ROL_CON_EMPRESA && !empresaId) {
    volver(
      "Elegí a qué empresa pertenece. Sin empresa asignada, el usuario no ve ninguna obra."
    );
  }

  const supabase = await createClient();
  const admin = await clienteAdminSiSoyAdmin(supabase, volver);

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { nombre },
  });

  if (error || !data.user) {
    return volver(porQueNoSeInvito(error));
  }

  // El perfil lo crea el trigger de auth.users, como desarrollador pendiente.
  // Se completa con la sesión del administrador y no con la clave de
  // servicio: así el candado sigue siendo la policy de perfiles.
  const { data: perfil, error: errorPerfil } = await supabase
    .from("perfiles")
    .update({
      nombre,
      rol,
      empresa_id: rol === ROL_CON_EMPRESA ? empresaId : null,
    })
    .eq("id", data.user.id)
    .select("id");

  if (errorPerfil || noTocoNada(perfil)) {
    volver(
      `La invitación salió, pero no se pudo guardar el rol (${errorPerfil?.message ?? "sin permiso"}). Asignáselo abajo.`
    );
  }

  revalidatePath("/usuarios");
  redirect(`/usuarios?invitado=${encodeURIComponent(email)}`);
}

/**
 * Vuelve a mandar la invitación a quien todavía no la aceptó: el link vence
 * (24 horas por defecto en Supabase) y el mail a veces cae en spam.
 *
 * Supabase sólo reenvía si la cuenta no se confirmó; a una que ya entró le
 * contesta que el email ya está registrado, y eso es lo que se muestra.
 */
export async function reenviarInvitacion(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  const volver = (mensaje: string): never =>
    redirect(`/usuarios?error=${encodeURIComponent(mensaje)}`);

  if (!email) volver("Falta el email.");

  const supabase = await createClient();
  const admin = await clienteAdminSiSoyAdmin(supabase, volver);

  const { error } = await admin.auth.admin.inviteUserByEmail(email);

  if (error) volver(porQueNoSeInvito(error));

  redirect(`/usuarios?invitado=${encodeURIComponent(email)}`);
}

export async function actualizarUsuario(formData: FormData) {
  const id = String(formData.get("usuario_id") ?? "");
  const nombre = String(formData.get("nombre") ?? "").trim();
  const rol = leerRol(String(formData.get("rol") ?? ""));
  const empresaId = String(formData.get("empresa_id") ?? "");

  const volver = (mensaje: string): never =>
    redirect(`/usuarios?error=${encodeURIComponent(mensaje)}`);

  if (!nombre) {
    volver("El usuario necesita un nombre y apellido.");
  }

  // El redirect corta acá, así que abajo el rol ya es uno de los cuatro.
  if (!rol) {
    redirect(`/usuarios?error=${encodeURIComponent("Elegí un rol.")}`);
  }

  if (rol === ROL_CON_EMPRESA && !empresaId) {
    volver(
      "Elegí a qué empresa pertenece. Sin empresa asignada, el usuario no ve ninguna obra."
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("perfiles")
    .update({
      nombre,
      rol,
      // Sólo el desarrollador pertenece a una empresa: el administrador ve
      // todas las obras, y el inversor y el comprador no son de ninguna.
      empresa_id: rol === ROL_CON_EMPRESA ? empresaId : null,
    })
    .eq("id", id)
    .select("id");

  if (error) {
    volver(error.message);
  }

  // Esta pantalla es sólo del administrador, pero el candado está en la base:
  // sin filas, el rol y la empresa quedaron como estaban y decir "listo" haría
  // creer que alguien ya tiene los permisos que se le acaban de dar.
  if (noTocoNada(data)) {
    volver(sinPermisoPara("modificar usuarios"));
  }

  // El nombre queda copiado en lo que la persona ya cargó, así que se
  // actualiza para que no quede el anterior dando vueltas.
  await Promise.all([
    supabase
      .from("foto_registros")
      .update({ subido_por_nombre: nombre })
      .eq("subido_por", id),
    supabase
      .from("documentos")
      .update({ subido_por_nombre: nombre })
      .eq("subido_por", id),
    supabase
      .from("avances")
      .update({ actualizado_por_nombre: nombre })
      .eq("actualizado_por", id),
  ]);

  revalidatePath("/", "layout");
  redirect("/usuarios?ok=1");
}

// ============================== helpers =====================================

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * El cliente con la clave de servicio, sólo si quien pide es administrador.
 *
 * La pantalla ya redirige a los demás, pero una server action se puede llamar
 * sin pasar por la pantalla, y este cliente saltea el RLS: el chequeo tiene
 * que estar acá, contra la base, y antes de crearlo.
 */
async function clienteAdminSiSoyAdmin(
  supabase: Supabase,
  volver: (mensaje: string) => never
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: yo } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", user?.id ?? "")
    .maybeSingle();

  if (yo?.rol !== "admin") volver(sinPermisoPara("invitar usuarios"));

  const admin = crearClienteAdmin();
  if (!admin) {
    return volver(
      "Falta configurar la clave de servicio de Supabase (SUPABASE_SERVICE_ROLE_KEY), así que no se pueden mandar invitaciones."
    );
  }
  return admin;
}

/**
 * Por qué no salió una invitación, en lo que se le dice al administrador.
 *
 * Va por `code` y `status` y no por el mensaje, que cambia entre versiones.
 * El error de envío importa distinguirlo: si el mail no sale, casi siempre es
 * la configuración del servidor de correo en Supabase, no el email puesto.
 */
function porQueNoSeInvito(
  error: { status?: number; code?: string; message?: string } | null
): string {
  if (!error) return "No se pudo crear el usuario.";

  if (error.code === "email_exists" || error.code === "user_already_exists") {
    return "Ese email ya tiene usuario y ya entró alguna vez: está en la lista de abajo.";
  }
  if (error.status === 429 || error.code === "over_email_send_rate_limit") {
    return "Se mandaron demasiados mails seguidos. Esperá un rato y volvé a probar.";
  }
  if (error.code === "unexpected_failure" || (error.status ?? 0) >= 500) {
    return "Supabase no pudo mandar el mail. Revisá el servidor de correo (SMTP) en el panel de Supabase.";
  }
  return `No se pudo invitar: ${error.message ?? "error desconocido"}.`;
}
