import Link from "next/link";
import AppShell from "@/components/AppShell";
import MaterialesNav from "@/components/MaterialesNav";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { getEntregasDeObra, guardadoEn } from "@/lib/entregas";
import { formatCantidad } from "@/lib/entregas-calculo";
import { formatDate } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { createClient } from "@/lib/supabase/server";
import { crearDeposito, eliminarDeposito, eliminarTraslado, recibirTodo } from "./actions";

/**
 * Cada compra hasta la obra: lo que falta llegar (con el botón para cargar su
 * remito), lo que está guardado en cada depósito (con el botón para llevarlo)
 * y los traslados hechos. Abajo, la lista de depósitos, común a todas las
 * obras.
 */
export default async function EntregasPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { obraId } = await params;
  const { error } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [todo, { data: perfil }] = await Promise.all([
    getEntregasDeObra(obra.id),
    supabase.from("perfiles").select("rol").eq("id", user?.id ?? "").maybeSingle(),
  ]);
  const esAdmin = perfil?.rol === "admin";
  const nombreDeposito = new Map(todo.depositos.map((d) => [d.id, d.nombre]));
  const gastos = `/obras/${obra.slug}/gastos`;

  const pendientes = todo.compras
    .filter((c) => c.pendiente)
    .map((c) => ({ ...c, materiales: c.materiales.filter((m) => m.pendiente > 0) }));
  const enDepositos = todo.depositos
    .map((d) => ({ ...d, guardado: guardadoEn(todo, d.id) }))
    .filter((d) => d.guardado.length > 0);

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="materiales" />}>
      <ObraHeader obra={obra} activeSection="materiales" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>Control de obra</p>
        <h2 style={ui.pageTitle}>Materiales</h2>
      </section>

      <MaterialesNav slug={obra.slug} activa="entregas" />

      {error && <p style={errorBox}>{error}</p>}

      {/* Lo que falta llegar, compra por compra: es donde se marca lo que
          llegó, sin buscar material por material (pedido del usuario,
          16/12/2026). "Llegó todo" lo da por entregado hoy en la obra;
          "Cargar remito", para lo que llegó en parte, a un depósito o con su
          número y foto. */}
      <h3 style={ui.sectionTitle}>Pendiente de entrega</h3>
      {pendientes.length === 0 ? (
        <section style={ui.panel}>
          <p style={ui.vacio}>Nada pendiente.</p>
        </section>
      ) : (
        <div style={lista}>
          {pendientes.map((c) => (
            <section key={c.gastoId} style={ui.panel}>
              <div style={cabecera}>
                <Link href={`${gastos}/${c.gastoId}`} style={tituloCompra}>
                  {formatDate(c.fecha)} · {c.proveedor ?? c.concepto ?? "Compra"} · {c.comprobante}
                </Link>
                <div style={botones}>
                  <Link href={`${gastos}/${c.gastoId}/remitos/nuevo`} style={ui.secondaryButton}>
                    Cargar remito
                  </Link>
                  {!c.esAcopio && (
                    <form action={recibirTodo}>
                      <input type="hidden" name="slug" value={obra.slug} />
                      <input type="hidden" name="gasto_id" value={c.gastoId} />
                      <button type="submit" style={ui.button}>
                        Llegó todo
                      </button>
                    </form>
                  )}
                </div>
              </div>
              <table className="tabla-fija" style={tablaFija}>
                <colgroup>
                  <col />
                  <col style={{ width: "120px" }} />
                  <col style={{ width: "96px" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={ui.th}>Material</th>
                    <th style={ui.thRight}>Falta</th>
                    <th style={ui.th}>Unidad</th>
                  </tr>
                </thead>
                <tbody>
                  {c.materiales.map((m) => (
                    <tr key={m.materialId}>
                      <td style={ui.td}>{m.material}</td>
                      <td style={{ ...ui.tdRight, color: ui.ROJO }}>{formatCantidad(m.pendiente)}</td>
                      <td style={ui.td}>{m.unidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}

      <h3 style={{ ...ui.sectionTitle, marginTop: "32px" }}>En depósito</h3>
      {enDepositos.length === 0 ? (
        <section style={ui.panel}>
          <p style={ui.vacio}>Nada guardado en depósitos.</p>
        </section>
      ) : (
        <div style={lista}>
          {enDepositos.map((d) => (
            <section key={d.id} style={ui.panel}>
              <div style={cabecera}>
                <span style={tituloDeposito}>{d.nombre}</span>
                <Link
                  href={`/obras/${obra.slug}/materiales/entregas/traslado?deposito=${d.id}`}
                  style={ui.button}
                >
                  Llevar a obra
                </Link>
              </div>
              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>Material</th>
                    <th style={ui.th}>Compra</th>
                    <th style={ui.thRight}>Cantidad</th>
                    <th style={ui.th}>Unidad</th>
                  </tr>
                </thead>
                <tbody>
                  {d.guardado.map((g) => (
                    <tr key={`${g.gastoId}-${g.materialId}`}>
                      <td style={ui.td}>{g.material}</td>
                      <td style={ui.td}>
                        <Link href={`${gastos}/${g.gastoId}`} style={enlace}>
                          {g.compra}
                        </Link>
                      </td>
                      <td style={ui.tdRight}>{formatCantidad(g.cantidad)}</td>
                      <td style={ui.td}>{g.unidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}

      <h3 style={{ ...ui.sectionTitle, marginTop: "32px" }}>Traslados a la obra</h3>
      <section style={ui.panel}>
        {todo.traslados.length === 0 ? (
          <p style={ui.vacio}>Ningún traslado todavía.</p>
        ) : (
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Fecha</th>
                <th style={ui.th}>Desde</th>
                <th style={ui.th}>Remito</th>
                <th style={ui.th}>Materiales</th>
                <th style={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {todo.traslados.map((t) => (
                <tr key={t.id}>
                  <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{formatDate(t.fecha)}</td>
                  <td style={{ ...ui.td, whiteSpace: "nowrap" }}>
                    {nombreDeposito.get(t.depositoId) ?? "—"}
                  </td>
                  <td style={{ ...ui.td, whiteSpace: "nowrap" }}>
                    {t.archivo ? (
                      <Link
                        href={`/ver/${t.archivo.id}?volver=${encodeURIComponent(`/obras/${obra.slug}/materiales/entregas`)}`}
                        style={enlace}
                      >
                        {t.numero ?? "Ver"}
                      </Link>
                    ) : (
                      (t.numero ?? "—")
                    )}
                  </td>
                  <td style={ui.td}>
                    {t.items
                      .map((i) => `${formatCantidad(i.cantidad)} ${i.unidad} ${i.material}`)
                      .join(" · ")}
                    {t.observaciones && (
                      <div style={{ ...ui.note, marginTop: "4px" }}>{t.observaciones}</div>
                    )}
                  </td>
                  <td style={{ ...ui.td, textAlign: "right" }}>
                    {esAdmin && (
                      <form action={eliminarTraslado}>
                        <input type="hidden" name="slug" value={obra.slug} />
                        <input type="hidden" name="traslado_id" value={t.id} />
                        <button type="submit" style={botonTexto}>
                          Eliminar
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <h3 style={{ ...ui.sectionTitle, marginTop: "32px" }}>Depósitos</h3>
      <section style={ui.panel}>
        {todo.depositos.length > 0 && (
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Nombre</th>
                <th style={ui.th}>Dirección</th>
                <th style={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {todo.depositos.map((d) => (
                <tr key={d.id}>
                  <td style={ui.td}>{d.nombre}</td>
                  <td style={ui.td}>{d.direccion ?? "—"}</td>
                  <td style={{ ...ui.td, textAlign: "right" }}>
                    {esAdmin && (
                      <form action={eliminarDeposito}>
                        <input type="hidden" name="slug" value={obra.slug} />
                        <input type="hidden" name="deposito_id" value={d.id} />
                        <button type="submit" style={botonTexto}>
                          Eliminar
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {esAdmin && (
          <form action={crearDeposito} style={altaDeposito}>
            <input type="hidden" name="slug" value={obra.slug} />
            <input type="text" name="nombre" placeholder="Nombre" required style={ui.input} />
            <input type="text" name="direccion" placeholder="Dirección" style={ui.input} />
            <button type="submit" style={ui.button}>
              Agregar depósito
            </button>
          </form>
        )}
      </section>
    </AppShell>
  );
}

const lista = {
  display: "grid",
  gap: "12px",
};

const cabecera = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "16px",
  marginBottom: "12px",
};

const tituloCompra = {
  fontSize: "16px",
  color: "#1C2026",
  textDecoration: "underline",
};

const botones = {
  display: "flex",
  gap: "8px",
  flexShrink: 0,
};

// Columnas de ancho fijo: las de todas las compras, una debajo de la otra.
const tablaFija = {
  ...ui.table,
  tableLayout: "fixed" as const,
};

const tituloDeposito = {
  fontSize: "18px",
};

const enlace = {
  color: "#1C2026",
  textDecoration: "underline",
};

const botonTexto = {
  background: "none",
  border: "none",
  padding: 0,
  color: "#5B6470",
  textDecoration: "underline",
  cursor: "pointer",
  fontSize: "14px",
};

const altaDeposito = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.4fr) auto",
  gap: "12px",
  marginTop: "16px",
};

const errorBox = {
  border: "1px solid #1C2026",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};
