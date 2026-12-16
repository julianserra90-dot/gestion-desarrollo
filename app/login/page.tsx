import Logo from "@/components/Logo";
import { iniciarSesion } from "./actions";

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
      </form>
    </main>
  );
}

const page = {
  minHeight: "100vh",
  background: "#F3F4F6",
  color: "#1C2026",
  fontFamily: "Arial, Helvetica, sans-serif",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "40px",
};

const panel = {
  border: "1px solid rgba(28, 32, 38, 0.06)",
  borderRadius: "8px",
  boxShadow:
    "0 1px 2px rgba(28, 32, 38, 0.04), 0 12px 28px -14px rgba(28, 32, 38, 0.16)",
  padding: "40px",
  width: "100%",
  maxWidth: "400px",
  display: "grid",
  gap: "20px",
};

const marca = {
  margin: "4px 0 8px",
  display: "flex",
  justifyContent: "center",
};

const errorBox = {
  border: "1px solid #1C2026",
  borderRadius: "6px",
  padding: "12px",
  margin: 0,
  fontSize: "14px",
};

const field = {
  display: "grid",
  gap: "8px",
};

const label = {
  fontSize: "13px",
  color: "#4A525D",
};

const input = {
  width: "100%",
  boxSizing: "border-box" as const,
  border: "1px solid #D9DDE3",
  borderRadius: "6px",
  background: "#ffffff",
  padding: "12px",
  fontSize: "14px",
  fontFamily: "Arial, Helvetica, sans-serif",
  color: "#1C2026",
};

const button = {
  background: "#1C2026",
  color: "#ffffff",
  border: "none",
  borderRadius: "6px",
  padding: "14px 20px",
  fontSize: "14px",
  cursor: "pointer",
  marginTop: "4px",
};
