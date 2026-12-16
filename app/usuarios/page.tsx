import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import Volver from "@/components/Volver";
import AppSidebar from "@/components/AppSidebar";
import * as ui from "@/components/ui";
import { ROL, ROLES, ROL_CON_EMPRESA, leerRol } from "@/lib/roles";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { actualizarUsuario, invitarUsuario, reenviarInvitacion } from "./actions";

export default async function UsuariosPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string; invitado?: string }>;
}) {
  const { error, ok, invitado } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Organizar usuarios es del administrador. La base ya lo garantiza —la policy
  // de perfiles sólo le deja ver el suyo a los demás—, pero sin esto un
  // desarrollador entraría a una pantalla que se ve rota en vez de a una que no
  // le corresponde.
  const { data: yo } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", user?.id ?? "")
    .maybeSingle();

  if (yo?.rol !== "admin") {
    redirect("/");
  }

  const [{ data: perfiles }, { data: empresas }] = await Promise.all([
    supabase.from("perfiles").select("id, nombre, rol, empresa_id").order("nombre"),
    supabase.from("empresas").select("id, nombre").order("nombre"),
  ]);

  const lista = perfiles ?? [];
  const pendientes = lista.filter(
    (p) => p.rol === ROL_CON_EMPRESA && !p.empresa_id
  );

  // El email y si la persona ya entró viven en auth.users, que sólo se lee con
  // la clave de servicio. Sin ella la pantalla anda igual, sin esos datos y
  // sin poder invitar.
  const admin = crearClienteAdmin();
  const cuentas = new Map<string, { email: string; entro: boolean }>();
  if (admin) {
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    for (const u of data?.users ?? []) {
      cuentas.set(u.id, { email: u.email ?? "", entro: Boolean(u.last_sign_in_at) });
    }
  }

  return (
    <AppShell sidebar={<AppSidebar activo="usuarios" />}>
      <Volver href="/">Obras</Volver>

      <header style={header}>
        <div>
          <p style={ui.eyebrow}>Gestión de desarrollo</p>
          <h2 style={ui.pageTitle}>Usuarios</h2>
        </div>
      </header>

      {error && <p style={errorBox}>{error}</p>}
      {ok && <p style={okBox}>Listo, se guardaron los cambios.</p>}
      {invitado && (
        <p style={okBox}>
          Listo, le mandamos la invitación a <strong>{invitado}</strong>. El
          link vence en 24 horas; si no le llega, que mire en spam o reenviásela
          desde la lista.
        </p>
      )}

      {pendientes.length > 0 && (
        <p style={avisoBox}>
          Hay {pendientes.length}{" "}
          {pendientes.length === 1 ? "desarrollador" : "desarrolladores"} sin
          empresa asignada. Hasta que se la asignes, no ven ninguna obra.
        </p>
      )}

      <section style={ui.panel}>
        <h3 style={ui.sectionTitle}>
          {admin ? "Invitar un usuario" : "Cómo agregar un usuario"}
        </h3>
        {admin ? (
          <>
            <p style={{ ...ui.text, marginTop: 0 }}>
              Le llega un mail con un link para elegir su contraseña. Entra ya
              con el rol y la empresa que pongas acá.
            </p>
            <form action={invitarUsuario} style={filaInvitar}>
              <div style={campo}>
                <span style={etiqueta}>Email</span>
                <input type="email" name="email" required autoComplete="off" style={ui.input} />
              </div>
              <div style={campo}>
                <span style={etiqueta}>Nombre y apellido</span>
                <input type="text" name="nombre" required style={ui.input} />
              </div>
              <div style={campo}>
                <span style={etiqueta}>Rol</span>
                <select name="rol" defaultValue={ROL_CON_EMPRESA} style={ui.input}>
                  {ROLES.map((valor) => (
                    <option key={valor} value={valor}>
                      {ROL[valor].emoji} {ROL[valor].nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div style={campo}>
                <span style={etiqueta}>Empresa</span>
                <select name="empresa_id" defaultValue="" style={ui.input}>
                  <option value="">Sin asignar</option>
                  {(empresas ?? []).map((empresa) => (
                    <option key={empresa.id} value={empresa.id}>
                      {empresa.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div style={campoBoton}>
                <button type="submit" style={ui.button}>
                  Invitar
                </button>
              </div>
            </form>
          </>
        ) : (
          // Sin la clave de servicio, a propósito (decidido con el usuario el
          // 16/12/2026): con pocos usuarios, crearlos a mano es lo más simple y
          // deja fuera del servidor una clave que saltea todos los permisos.
          // Si algún día se carga, aparece el formulario de invitar.
          <ol style={pasos}>
            <li>
              En el panel de Supabase: <strong>Authentication → Users → Add
              user → Create new user</strong>. Email, una contraseña larga
              (por ejemplo cuatro palabras sueltas) y tildá{" "}
              <em>Auto Confirm User</em>.
            </li>
            <li>
              Aparece en la lista de abajo: ponele nombre, rol y empresa, y
              guardá.
            </li>
            <li>
              Pasale la contraseña por otro canal que no sea el mail (WhatsApp,
              en persona) y pedile que la cambie al entrar, en{" "}
              <strong>Mi perfil → Cambiar contraseña</strong>.
            </li>
            <li>
              Si alguien se la olvida, le ponés una nueva desde el mismo panel,
              en su fila de Users.
            </li>
          </ol>
        )}
      </section>

      <section style={ui.panelConMargen}>
        <h3 style={ui.sectionTitle}>
          Usuarios <span style={contador}>({lista.length})</span>
        </h3>

        {lista.length === 0 ? (
          <p style={ui.vacio}>Todavía no hay usuarios.</p>
        ) : (
          <div style={listaUsuarios}>
            {lista.map((perfil) => {
              const rol = leerRol(perfil.rol);
              const sinEmpresa =
                perfil.rol === ROL_CON_EMPRESA && !perfil.empresa_id;
              const cuenta = cuentas.get(perfil.id);

              return (
                <div key={perfil.id} style={sinEmpresa ? bloquePendiente : bloque}>
                {cuenta && (
                  <div style={lineaCuenta}>
                    <span>{cuenta.email}</span>
                    {!cuenta.entro && (
                      <>
                        <span style={marcaInvitado}>Invitación sin aceptar</span>
                        <form action={reenviarInvitacion} style={{ display: "inline" }}>
                          <input type="hidden" name="email" value={cuenta.email} />
                          <button type="submit" style={botonTexto}>
                            Reenviar
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                )}
                <form
                  action={actualizarUsuario}
                  style={fila}
                >
                  <input type="hidden" name="usuario_id" value={perfil.id} />

                  <div style={distintivo} title={rol ? ROL[rol].nombre : ""}>
                    {rol ? ROL[rol].emoji : ""}
                  </div>

                  <div style={campo}>
                    <span style={etiqueta}>Nombre y apellido</span>
                    <input
                      type="text"
                      name="nombre"
                      defaultValue={perfil.nombre}
                      required
                      style={ui.input}
                    />
                  </div>

                  <div style={campo}>
                    <span style={etiqueta}>Rol</span>
                    <select
                      name="rol"
                      defaultValue={perfil.rol}
                      style={ui.input}
                    >
                      {ROLES.map((valor) => (
                        <option key={valor} value={valor}>
                          {ROL[valor].emoji} {ROL[valor].nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={campo}>
                    <span style={etiqueta}>Empresa</span>
                    <select
                      name="empresa_id"
                      defaultValue={perfil.empresa_id ?? ""}
                      style={ui.input}
                    >
                      <option value="">Sin asignar</option>
                      {(empresas ?? []).map((empresa) => (
                        <option key={empresa.id} value={empresa.id}>
                          {empresa.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={campoBoton}>
                    <button type="submit" style={ui.secondaryButton}>
                      Guardar
                    </button>
                  </div>
                </form>
                </div>
              );
            })}
          </div>
        )}

        <div style={leyenda}>
          {ROLES.map((valor) => (
            <div key={valor} style={leyendaFila}>
              <span style={leyendaRol}>
                <span style={leyendaEmoji}>{ROL[valor].emoji}</span>
                {ROL[valor].nombre}
              </span>
              <span style={ui.note}>{ROL[valor].alcance}</span>
            </div>
          ))}

          <p style={{ ...ui.note, margin: 0 }}>
            La empresa es sólo del desarrollador: en los otros tres roles se
            guarda sin empresa, aunque el desplegable ofrezca una.
          </p>
        </div>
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

const okBox = { ...errorBox };

const avisoBox = {
  border: "1px solid #D9DDE3",
  background: "#F7F8F9",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
  lineHeight: 1.5,
  color: "#4A525D",
};

const listaUsuarios = {
  display: "grid",
  gap: "16px",
  marginTop: "20px",
};

const fila = {
  display: "grid",
  gridTemplateColumns: "auto 1.4fr 1fr 1.2fr auto",
  gap: "12px",
  alignItems: "end",
};

const bloque = {
  display: "grid",
  gap: "10px",
  borderTop: "1px solid #E3E6EA",
  paddingTop: "16px",
};

const bloquePendiente = {
  ...bloque,
  borderTop: "1px solid #1C2026",
};

const pasos = {
  margin: 0,
  listStyle: "decimal",
  paddingLeft: "20px",
  display: "grid",
  gap: "8px",
  fontSize: "14px",
  lineHeight: 1.5,
  color: "#4A525D",
};

const filaInvitar = {
  display: "grid",
  gridTemplateColumns: "1.4fr 1.4fr 1fr 1.2fr auto",
  gap: "12px",
  alignItems: "end",
};

const lineaCuenta = {
  display: "flex",
  flexWrap: "wrap" as const,
  alignItems: "baseline",
  gap: "10px",
  fontSize: "13px",
  color: "#5B6470",
};

const marcaInvitado = {
  border: "1px solid #D9DDE3",
  borderRadius: "999px",
  padding: "1px 8px",
  fontSize: "12px",
  color: "#4A525D",
};

const botonTexto = {
  background: "none",
  border: "none",
  padding: 0,
  fontSize: "13px",
  color: "#1C2026",
  textDecoration: "underline",
  cursor: "pointer",
};

// El emoji del rol, a la altura de los inputs de al lado.
const distintivo = {
  width: "43px",
  height: "43px",
  borderRadius: "999px",
  border: "1px solid #E3E6EA",
  background: "#F7F8F9",
  display: "grid",
  placeItems: "center",
  fontSize: "20px",
};

const campo = {
  display: "grid",
  gap: "6px",
};

const campoBoton = {
  display: "flex",
  alignItems: "flex-end",
};

const etiqueta = {
  fontSize: "12px",
  color: "#5B6470",
};

const contador = {
  color: "#8B939E",
  fontSize: "15px",
};

const leyenda = {
  display: "grid",
  gap: "10px",
  marginTop: "28px",
  borderTop: "1px solid #E3E6EA",
  paddingTop: "20px",
};

const leyendaFila = {
  display: "grid",
  gridTemplateColumns: "180px 1fr",
  gap: "12px",
  alignItems: "baseline",
};

const leyendaRol = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "#1C2026",
};

const leyendaEmoji = {
  fontSize: "16px",
};
