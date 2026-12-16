import Link from "next/link";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { button, enlace, errorBox, field, input, label, marca, page, panel, texto } from "@/app/login/estilos";
import { createClient } from "@/lib/supabase/server";
import { guardarContrasena } from "./actions";
import { CONTRASENA_MINIMA } from "./reglas";

/**
 * Elegir contraseña. Una sola pantalla para los tres caminos —aceptar la
 * invitación, recuperarla, cambiarla desde el perfil—, con el mismo panel
 * suelto del login: quien llega de un mail todavía no está "adentro" de la app.
 */
export default async function ContrasenaPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; error?: string }>;
}) {
  const { desde, error } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const titulo =
    desde === "invite"
      ? "Elegí tu contraseña para entrar de ahora en más."
      : desde === "recovery"
        ? "Elegí una contraseña nueva."
        : "Cambiá tu contraseña.";

  return (
    <main style={page}>
      <form action={guardarContrasena} style={panel}>
        <h1 style={marca}>
          <Logo ancho="200px" />
        </h1>

        <p style={texto}>
          {titulo} Cuenta: <strong>{user.email}</strong>
        </p>

        {error && <p style={errorBox}>{error}</p>}

        {/* El email oculto es para el gestor de contraseñas del navegador:
            así la guarda asociada a la cuenta y no a un usuario vacío. */}
        <input type="email" name="usuario" value={user.email ?? ""} autoComplete="username" readOnly hidden />
        <input type="hidden" name="desde" value={desde ?? ""} />

        <label style={field}>
          <span style={label}>Contraseña nueva</span>
          <input
            type="password"
            name="nueva"
            autoComplete="new-password"
            minLength={CONTRASENA_MINIMA}
            required
            style={input}
          />
        </label>

        <label style={field}>
          <span style={label}>Repetila</span>
          <input
            type="password"
            name="repetida"
            autoComplete="new-password"
            minLength={CONTRASENA_MINIMA}
            required
            style={input}
          />
        </label>

        <p style={{ ...texto, fontSize: "13px" }}>
          Al menos {CONTRASENA_MINIMA} caracteres. Una frase de varias palabras
          sirve y se recuerda mejor. Al guardarla se cierran tus otras sesiones
          abiertas.
        </p>

        <button type="submit" style={button}>
          Guardar contraseña
        </button>

        {desde === "perfil" && (
          <Link href="/perfil" style={enlace}>
            Volver a mi perfil
          </Link>
        )}
      </form>
    </main>
  );
}
