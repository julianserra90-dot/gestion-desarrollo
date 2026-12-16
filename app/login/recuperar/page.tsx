import Link from "next/link";
import Logo from "@/components/Logo";
import { pedirRecuperacion } from "../actions";
import { button, enlace, errorBox, field, input, label, marca, okBox, page, panel, texto } from "../estilos";

/**
 * Pedir el mail para elegir una contraseña nueva. Vive bajo /login porque el
 * proxy deja pasar esa ruta sin sesión: quien llega acá no puede entrar.
 */
export default async function RecuperarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; enviado?: string }>;
}) {
  const { error, enviado } = await searchParams;

  return (
    <main style={page}>
      <form action={pedirRecuperacion} style={panel}>
        <h1 style={marca}>
          <Logo ancho="200px" />
        </h1>

        {enviado ? (
          <p style={okBox}>
            Si ese email tiene usuario, te llega un mail con un link para
            elegir una contraseña nueva. Mirá también en spam.
          </p>
        ) : (
          <>
            <p style={texto}>
              Poné el email con el que entrás y te mandamos un link para elegir
              una contraseña nueva.
            </p>

            {error && <p style={errorBox}>{error}</p>}

            <label style={field}>
              <span style={label}>Email</span>
              <input type="email" name="email" autoComplete="email" required style={input} />
            </label>

            <button type="submit" style={button}>
              Mandar el link
            </button>
          </>
        )}

        <Link href="/login" style={enlace}>
          Volver a entrar
        </Link>
      </form>
    </main>
  );
}
