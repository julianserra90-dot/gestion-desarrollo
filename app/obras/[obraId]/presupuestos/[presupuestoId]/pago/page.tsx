import Link from "next/link";
import AppShell from "@/components/AppShell";
import InputMonto from "@/components/InputMonto";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { ajusteDe } from "@/lib/certificados";
import { getIndicesCac } from "@/lib/computo";
import { ACTUALIZACIONES, CUOTA_CADA, cuotaDelDia, textoFactor } from "@/lib/forma-de-pago";
import { formatDate, formatMoney } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { nombreDelMes } from "@/lib/plan-de-pago";
import { createClient } from "@/lib/supabase/server";
import { agregarTramo, guardarFormaDePago, quitarTramo } from "./actions";

/**
 * La forma de pago de una cotización de mano de obra (pedido del usuario,
 * 16/12/2026): por avance (certificados) o por cuota fija, con o sin ajuste
 * CAC desde un mes base. Con cuota, sus tramos: el monto que rige desde cada
 * día, porque la cuota se renegocia. Se entra desde la ficha del contratista.
 */
export default async function FormaDePagoPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; presupuestoId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { obraId, presupuestoId } = await params;
  const { error } = await searchParams;
  const obra = await getObraPorSlug(obraId);
  if (!obra) return <AppShell>Obra no encontrada</AppShell>;

  const supabase = await createClient();
  const { data: p } = await supabase
    .from("presupuestos")
    .select(
      "id, proveedor_id, fecha, tipo, monto, pago_modalidad, cuota_cada, cac_ajusta, cac_mes_base, cac_cada_meses, rubros(nombre), proveedores(nombre)"
    )
    .eq("id", presupuestoId)
    .eq("obra_id", obra.id)
    .maybeSingle();
  if (!p) return <AppShell>Cotización no encontrada</AppShell>;

  const [{ data: filas }, indices] = await Promise.all([
    supabase
      .from("presupuesto_cuotas")
      .select("desde, monto, cac_mes_base")
      .eq("presupuesto_id", p.id)
      .order("desde"),
    getIndicesCac(),
  ]);

  const ajuste = ajusteDe(p);
  const tramos = (filas ?? []).map((t) => ({
    desde: t.desde,
    monto: Number(t.monto),
    mesBase: t.cac_mes_base ? t.cac_mes_base.slice(0, 7) : null,
  }));
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  const porCuota = p.pago_modalidad === "Cuota";
  const mesBase = ajuste.mesBase ?? p.fecha.slice(0, 7);
  const ficha = p.proveedor_id ? `/obras/${obra.slug}/proveedor/${p.proveedor_id}` : `/obras/${obra.slug}/presupuestos`;

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="gastos" />}>
      <ObraHeader obra={obra} activeSection="gastos" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>
          <Link href={ficha} style={{ color: "inherit" }}>
            {p.proveedores?.nombre ?? "—"}
          </Link>{" "}
          · {p.rubros?.nombre ?? "—"} · {formatMoney(Number(p.monto))}
        </p>
        <h2 style={ui.pageTitle}>Forma de pago</h2>
      </section>

      {error && <p style={errorBox}>{error}</p>}

      <form action={guardarFormaDePago} style={ui.panel}>
        <input type="hidden" name="slug" value={obra.slug} />
        <input type="hidden" name="presupuesto_id" value={p.id} />
        <div style={fila}>
          <label style={campo}>
            <span style={etiqueta}>Modalidad</span>
            <select name="pago_modalidad" defaultValue={p.pago_modalidad} style={ui.input}>
              <option value="Avance">Por avance</option>
              <option value="Cuota">Cuota fija</option>
            </select>
          </label>
          <label style={campo}>
            <span style={etiqueta}>Cuota</span>
            <select name="cuota_cada" defaultValue={p.cuota_cada} style={ui.input}>
              {CUOTA_CADA.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label style={{ ...campo, alignContent: "end" }}>
            <span style={etiqueta}>Ajuste</span>
            <span style={casilla}>
              <input type="checkbox" name="cac_ajusta" defaultChecked={p.cac_ajusta} />
              CAC
            </span>
          </label>
          <label style={campo}>
            <span style={etiqueta}>Mes base</span>
            <input type="month" name="cac_mes_base" defaultValue={mesBase} style={ui.input} />
          </label>
          <label style={campo}>
            <span style={etiqueta}>Actualiza</span>
            <select name="cac_cada_meses" defaultValue={p.cac_cada_meses ?? ""} style={ui.input}>
              {ACTUALIZACIONES.map((a) => (
                <option key={a.nombre} value={a.valor ?? ""}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" style={{ ...ui.button, alignSelf: "end" }}>
            Guardar
          </button>
        </div>
      </form>

      {porCuota && (
        <>
          <div style={ui.toolbar}>
            <h3 style={ui.sectionTitle}>Cuotas</h3>
          </div>
          <section style={ui.panel}>
            <table style={{ ...ui.table, width: "100%" }}>
              <thead>
                <tr>
                  <th style={ui.th}>Desde</th>
                  <th style={ui.thRight}>Cuota</th>
                  {ajuste.ajusta && <th style={ui.th}>Mes base</th>}
                  {ajuste.ajusta && <th style={ui.thRight}>CAC</th>}
                  {ajuste.ajusta && <th style={ui.thRight}>Hoy</th>}
                  <th style={ui.th}></th>
                </tr>
              </thead>
              <tbody>
                {tramos.map((t) => {
                  // Lo que vale este tramo hoy (o el día que terminó, si ya
                  // lo reemplazó otro): un tramo viejo se lee a su valor.
                  const siguiente = tramos.find((o) => o.desde > t.desde);
                  const dia = siguiente && siguiente.desde <= hoy ? siguiente.desde : hoy;
                  const valor = cuotaDelDia(ajuste, [t], indices, dia < t.desde ? t.desde : dia);
                  return (
                    <tr key={t.desde}>
                      <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{formatDate(t.desde)}</td>
                      <td style={ui.tdRight}>{formatMoney(t.monto)}</td>
                      {ajuste.ajusta && <td style={ui.td}>{nombreDelMes(t.mesBase ?? mesBase)}</td>}
                      {ajuste.ajusta && (
                        <td style={ui.tdRight}>
                          {valor?.factor.ajustado ? textoFactor(valor.factor.factor, valor.factor.mes) : "—"}
                        </td>
                      )}
                      {ajuste.ajusta && <td style={ui.tdRight}>{valor ? formatMoney(valor.monto) : "—"}</td>}
                      <td style={{ ...ui.td, textAlign: "right" }}>
                        <form action={quitarTramo}>
                          <input type="hidden" name="slug" value={obra.slug} />
                          <input type="hidden" name="presupuesto_id" value={p.id} />
                          <input type="hidden" name="desde" value={t.desde} />
                          <button type="submit" style={enlace}>
                            Quitar
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <form action={agregarTramo} style={{ ...fila, marginTop: tramos.length > 0 ? "20px" : 0 }}>
              <input type="hidden" name="slug" value={obra.slug} />
              <input type="hidden" name="presupuesto_id" value={p.id} />
              <label style={campo}>
                <span style={etiqueta}>Desde</span>
                <input
                  type="date"
                  name="desde"
                  defaultValue={tramos.length === 0 ? p.fecha : hoy}
                  required
                  style={ui.input}
                />
              </label>
              <label style={campo}>
                <span style={etiqueta}>Cuota</span>
                <InputMonto name="monto" required style={ui.input} />
              </label>
              {ajuste.ajusta && (
                <label style={campo}>
                  <span style={etiqueta}>Mes base</span>
                  <input
                    type="month"
                    name="cac_mes_base"
                    defaultValue={tramos.length === 0 ? mesBase : hoy.slice(0, 7)}
                    style={ui.input}
                  />
                </label>
              )}
              <button type="submit" style={{ ...ui.button, alignSelf: "end" }}>
                Agregar cuota
              </button>
            </form>
          </section>
        </>
      )}
    </AppShell>
  );
}

const fila = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: "16px",
  alignItems: "end",
};
const campo = { display: "grid", gap: "6px" };
const etiqueta = { fontSize: "12px", color: "#5B6470" };
const casilla = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  height: "44px",
  fontSize: "14px",
};
const errorBox = { border: "1px solid #1C2026", padding: "14px", fontSize: "14px", margin: 0 };
const enlace = {
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
  color: "#1C2026",
  fontSize: "14px",
  fontFamily: "inherit",
  textDecoration: "underline",
  textUnderlineOffset: "3px",
};
