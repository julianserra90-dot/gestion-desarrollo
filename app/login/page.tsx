import Logo from "@/components/Logo";
import { iniciarSesion } from "./actions";
import { button, errorBox, enlace, field, input, label, marca, page, panel } from "./estilos";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main style={page}>
      <form action={iniciarSesion} style={panel}>
        {/* El logo es el título de la pantalla: entrar a la app no necesita
            que se lo expliquen, y la marca dice de quién es. Va dentro del h1
            para que el lector de pantalla siga anunciando un encabezado. */}
        <h1 style={marca}>
          <Logo ancho="200px" />
        </h1>

        {error && <p style={errorBox}>{error}</p>}

        <label style={field}>
          <span style={label}>Email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            style={input}
          />
        </label>

        <label style={field}>
          <span style={label}>Contraseña</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            style={input}
          />
        </label>

        <button type="submit" style={button}>
          Ingresar
        </button>

        {/* Sin servidor de correo propio, el mail de recuperar no le llega a
            nadie de afuera (decidido el 16/12/2026: usuarios creados a mano). La
            contraseña nueva la pone el administrador desde el panel de Supabase.
            /login/recuperar queda hecha para cuando haya SMTP. */}
        <p style={enlace}>
          ¿Olvidaste tu contraseña? Pedile una nueva al administrador.
        </p>
      </form>
    </main>
  );
}
