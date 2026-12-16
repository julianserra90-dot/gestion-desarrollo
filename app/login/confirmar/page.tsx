import Logo from "@/components/Logo";
import { confirmarLink } from "../actions";
import { button, errorBox, marca, page, panel, texto } from "../estilos";

/**
 * A donde lleva el link de los mails de invitación y de recuperar contraseña.
 *
 * Abrirla no canjea el link: lo canjea el botón (ver `confirmarLink`), para
 * que un filtro de correo que abre los links no gaste el token antes que la
 * persona. Los mails los arma Supabase con las plantillas que están en
 * CONTEXTO.md, que apuntan acá con `token_hash` y `type`.
 */
export default async function ConfirmarPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const { token_hash: tokenHash, type } = await searchParams;
  const valido = Boolean(tokenHash) && (type === "invite" || type === "recovery");

  return (
    <main style={page}>
      <form action={confirmarLink} style={panel}>
        <h1 style={marca}>
          <Logo ancho="200px" />
        </h1>

        {!valido ? (
          <p style={errorBox}>
            El link está incompleto. Abrilo de nuevo desde el mail, o pedí uno
            nuevo.
          </p>
        ) : (
          <>
            <p style={texto}>
              {type === "invite"
                ? "Te invitaron a Gestión de desarrollo. Tocá Continuar para elegir tu contraseña y entrar."
                : "Tocá Continuar para elegir una contraseña nueva."}
            </p>
            <input type="hidden" name="token_hash" value={tokenHash} />
            <input type="hidden" name="type" value={type} />
            <button type="submit" style={button}>
              Continuar
            </button>
          </>
        )}
      </form>
    </main>
  );
}
