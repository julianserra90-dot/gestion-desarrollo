"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CONTRASENA_MINIMA } from "./reglas";

/**
 * Guarda la contraseña de quien tiene la sesión abierta: el que acaba de
 * aceptar la invitación, el que vino por "olvidé mi contraseña" o el que la
 * cambia desde su perfil.
 *
 * Después cierra las demás sesiones de esa cuenta. Si alguien la cambia
 * porque sospecha que se la conocen, la contraseña nueva no sirve de mucho
 * mientras el otro siga adentro con la sesión vieja.
 */
export async function guardarContrasena(formData: FormData) {
  const nueva = String(formData.get("nueva") ?? "");
  const repetida = String(formData.get("repetida") ?? "");
  const desde = String(formData.get("desde") ?? "");

  const volver = (mensaje: string): never =>
    redirect(
      `/contrasena?${desde ? `desde=${encodeURIComponent(desde)}&` : ""}error=${encodeURIComponent(mensaje)}`
    );

  if (nueva.length < CONTRASENA_MINIMA) {
    volver(`La contraseña tiene que tener al menos ${CONTRASENA_MINIMA} caracteres.`);
  }
  if (nueva !== repetida) volver("Las dos contraseñas no coinciden.");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: nueva });

  if (error) {
    if (error.code === "same_password") {
      volver("Es la misma que ya tenías. Elegí una distinta.");
    }
    if (error.code === "weak_password") {
      volver("Es muy fácil de adivinar. Probá con una más larga, mezclando letras y números.");
    }
    if (error.code === "reauthentication_needed") {
      volver("Por seguridad, salí y volvé a entrar antes de cambiarla.");
    }
    volver(`No se pudo guardar la contraseña: ${error.message}`);
  }

  await supabase.auth.signOut({ scope: "others" });

  revalidatePath("/", "layout");
  redirect(desde === "perfil" ? "/perfil?ok=contrasena" : "/");
}
