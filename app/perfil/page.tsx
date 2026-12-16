import Link from "next/link";
import AppShell from "@/components/AppShell";
import Volver from "@/components/Volver";
import AppSidebar from "@/components/AppSidebar";
import * as ui from "@/components/ui";
import { ROL, ROL_CON_EMPRESA, leerRol } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { actualizarMiPerfil } from "./actions";

export default async function PerfilPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre, rol, empresas(nombre)")
    .eq("id", user?.id ?? "")
    .maybeSingle();

  // Cuando el perfil se creó solo, el nombre quedó siendo el email.
  const nombreEsElMail = perfil?.nombre === user?.email;

  const rol = leerRol(perfil?.rol);

  return (
    <AppShell sidebar={<AppSidebar activo="perfil" />}>
      <Volver href="/">Obras</Volver>

      <header style={header}>
        <div>
          <p style={ui.eyebrow}>Gestión de desarrollo</p>
          <h2 style={ui.pageTitle}>Mi perfil</h2>
        </div>
      </header>

      {error && <p style={errorBox}>{error}</p>}
      {ok && (
        <p style={okBox}>
          {ok === "contrasena"
            ? "Listo, se guardó tu contraseña nueva."
            : "Listo, se guardó tu nombre."}
        </p>
      )}

      {nombreEsElMail && !ok && (
        <p style={avisoBox}>
          Tu nombre todavía es tu dirección de correo, así que eso es lo que
          aparece en todo lo que cargaste. Escribí tu nombre y apellido acá
          abajo y se corrige en toda la app.
        </p>
      )}

      <section style={ui.panel}>
        <form action={actualizarMiPerfil} style={form}>
          <label style={field}>
            <span style={labelCampo}>Nombre y apellido</span>
            <input
              type="text"
              name="nombre"
              defaultValue={nombreEsElMail ? "" : (perfil?.nombre ?? "")}
              placeholder="Ej: Julián Serra"
              required
              style={ui.input}
            />
          </label>

          <div style={soloLectura}>
            <span style={labelCampo}>Email</span>
            <strong>{user?.email ?? "—"}</strong>
          </div>

          <div style={soloLectura}>
            <span style={labelCampo}>Rol</span>
            <strong>
              {rol ? `${ROL[rol].emoji} ${ROL[rol].nombre}` : "—"}
              {rol === ROL_CON_EMPRESA && perfil?.empresas?.nombre
                ? ` · ${perfil.empresas.nombre}`
                : ""}
            </strong>
          </div>

          <div style={soloLectura}>
            <span style={labelCampo}>Contraseña</span>
            <Link href="/contrasena?desde=perfil" style={{ color: "#1C2026" }}>
              Cambiar contraseña
            </Link>
          </div>

          <div style={acciones}>
            <button type="submit" style={ui.button}>
              Guardar
            </button>
          </div>
        </form>
      </section>
    </AppShell>
  );
}

const header = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  borderBottom: "1px solid #E3E6EA",
  paddingBottom: "24px",
  marginBottom: "32px",
};

const errorBox = {
  border: "1px solid #1C2026",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};

const okBox = {
  border: "1px solid #1C2026",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};

const avisoBox = {
  border: "1px solid #D9DDE3",
  background: "#F7F8F9",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
  lineHeight: 1.5,
  color: "#4A525D",
};

const form = {
  display: "grid",
  gap: "20px",
  maxWidth: "460px",
};

const field = {
  display: "grid",
  gap: "8px",
};

const labelCampo = {
  fontSize: "13px",
  color: "#4A525D",
};

const soloLectura = {
  display: "grid",
  gap: "6px",
};

const acciones = {
  display: "flex",
  justifyContent: "flex-start",
  marginTop: "4px",
};
