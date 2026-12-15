import BotonesDelResumen from "@/components/BotonesDelResumen";
import Logo from "@/components/Logo";
import * as ui from "@/components/ui";
import { formatDate, formatM2, formatMoney, formatUSD } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { nombreDelMes, type Moneda } from "@/lib/plan-de-pago";
import { diaEnBuenosAires, getResumenDeFicha, type DatosDelResumen } from "@/lib/resumen-de-ficha";
import { createClient } from "@/lib/supabase/server";
import { guardarResumen } from "./actions";

/**
 * El resumen de cuenta para mandarle a un inversor o comprador (pedido del
 * usuario, 15/12/2026: "de cada ficha se pueda ir armando un resumen en 3D
 * para enviarle, y que se pueda tener un registro"). Una hoja sola, sin la
 * barra de la app, para bajar en PDF: la imagen de su unidad (la que se subió
 * en Unidades, no el 3D: pedido del 15/12/2026), su cuenta y sus cobros. Con `?registro=` muestra uno ya guardado, tal como se mandó.
 */
export default async function ResumenDeFichaPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; inversorId: string }>;
  searchParams: Promise<{ registro?: string; error?: string }>;
}) {
  const { obraId, inversorId } = await params;
  const { registro, error } = await searchParams;
  const obra = await getObraPorSlug(obraId);
  if (!obra) return <main style={hoja}>Obra no encontrada</main>;

  let datos: DatosDelResumen;
  let guardadoEl: string | null = null;

  if (registro) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("resumenes_enviados")
      .select("datos, creado_en")
      .eq("id", registro)
      .eq("inversor_id", inversorId)
      .maybeSingle();
    if (!data) return <main style={hoja}>Resumen no encontrado</main>;
    datos = data.datos as unknown as DatosDelResumen;
    guardadoEl = data.creado_en;
  } else {
    const resumen = await getResumenDeFicha(obra, inversorId);
    if (!resumen) return <main style={hoja}>Ficha no encontrada</main>;
    datos = resumen.datos;
  }

  const plata = (m: string) => (m === "USD" ? formatUSD : formatMoney);
  const cuenta = datos.cuenta;
  const t = datos.totales;
  const enCadaMoneda = (pares: [Moneda, number][], color?: (n: number) => string | undefined) =>
    // Sólo las monedas en que hay algo; si no hay nada, la primera en cero.
    (pares.some(([, n]) => n !== 0) ? pares.filter(([, n]) => n !== 0) : pares.slice(0, 1)).map(([m, n]) => (
        <h3 key={m} style={{ ...ui.statNumber, margin: 0, fontSize: "19px", whiteSpace: "nowrap" as const, color: color?.(n) }}>
          {plata(m)(n)}
        </h3>
      ));
  const rojoSiDebe = (n: number) => (n > 0.005 ? ui.ROJO : ui.VERDE);

  return (
    <main style={hoja}>
      <BotonesDelResumen
        volver={`/obras/${obra.slug}/inversores/${inversorId}`}
        guardar={registro ? undefined : guardarResumen}
        campos={{ slug: obra.slug, inversor_id: inversorId }}
      />
      {error && (
        <p data-no-imprimir style={{ ...ui.note, color: ui.ROJO, marginBottom: "16px" }}>
          {error}
        </p>
      )}
      {registro && (
        <p data-no-imprimir style={{ ...ui.note, color: ui.VERDE, marginBottom: "16px" }}>
          Guardado en el registro el {formatDate(guardadoEl && diaEnBuenosAires(guardadoEl))}
        </p>
      )}

      <header style={encabezado}>
        <div>
          <p style={ui.eyebrow}>{datos.obra}</p>
          <h1 style={{ ...ui.pageTitle, margin: "6px 0 0" }}>{datos.persona.nombre}</h1>
          <p style={{ ...ui.note, marginTop: "6px" }}>
            {datos.persona.tipo} · Resumen al {formatDate(diaEnBuenosAires(datos.fecha))}
          </p>
        </div>
        <Logo ancho="110px" />
      </header>

      {/* La imagen de cada unidad suya, en una fila. */}
      {datos.unidades.some((u) => u.imagenDriveId) && (
        <section style={imagenes}>
          {datos.unidades.flatMap((u, i) =>
            u.imagenDriveId
              ? [
                  <figure key={i} style={{ margin: 0 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/archivos/${u.imagenDriveId}`} alt={u.rotulo} style={foto} />
                    {datos.unidades.length > 1 && <figcaption style={{ ...ui.note, marginTop: "6px" }}>{u.rotulo}</figcaption>}
                  </figure>,
                ]
              : []
          )}
        </section>
      )}

      {datos.unidades.length > 0 && (
        <section style={bloque}>
          <h2 style={ui.sectionTitle}>{datos.unidades.length === 1 ? "Su unidad" : "Sus unidades"}</h2>
          <table style={tabla}>
            <thead>
              <tr>
                <th style={ui.th}>Unidad</th>
                <th style={ui.th}>Tipo</th>
                <th style={ui.thRight}>De venta</th>
                <th style={ui.thRight}>Precio</th>
              </tr>
            </thead>
            <tbody>
              {datos.unidades.map((u, i) => (
                <tr key={i}>
                  <td style={ui.td}>
                    {u.rotulo}
                  </td>
                  <td style={ui.td}>{u.tipo}</td>
                  <td style={ui.tdRight}>{u.venta === null ? "—" : formatM2(u.venta)}</td>
                  <td style={ui.tdRight}>{u.precio === null ? "—" : formatUSD(u.precio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section style={{ ...ui.statsGrid, ...bloque }}>
        {cuenta ? (
          <>
            <div style={tarjeta}>
              <p style={ui.label}>Cuotas pagadas</p>
              <h3 style={{ ...ui.statNumber, margin: 0, fontSize: "19px", whiteSpace: "nowrap" as const }}>
                {cuenta.pagadas} de {cuenta.cuotas.length}
              </h3>
              {cuenta.proxima && (
                <p style={ui.note}>
                  Próxima: {nombreDelMes(cuenta.proxima.mes)} · {plata(cuenta.proxima.moneda)(cuenta.proxima.pendiente)}
                </p>
              )}
            </div>
            <div style={tarjeta}>
              <p style={ui.label}>Saldo pendiente</p>
              {enCadaMoneda(cuenta.porMoneda.map((r) => [r.moneda, r.saldo]))}
            </div>
            <div style={tarjeta}>
              <p style={ui.label}>{cuenta.estado === "Atrasado" ? "Atrasado" : "Al día"}</p>
              {enCadaMoneda(cuenta.porMoneda.map((r) => [r.moneda, r.saldoVencido]), rojoSiDebe)}
            </div>
            <div style={tarjeta}>
              <p style={ui.label}>Pagado</p>
              {enCadaMoneda(cuenta.porMoneda.map((r) => [r.moneda, r.cobrado]))}
            </div>
          </>
        ) : (
          <>
            <div style={tarjeta}>
              <p style={ui.label}>Comprometido</p>
              {enCadaMoneda([["ARS", t.comprometidoArs], ["USD", t.comprometidoUsd]])}
            </div>
            <div style={tarjeta}>
              <p style={ui.label}>Pagado</p>
              {enCadaMoneda([["ARS", t.cobradoArs], ["USD", t.cobradoUsd]])}
            </div>
            <div style={tarjeta}>
              <p style={ui.label}>Saldo pendiente</p>
              {enCadaMoneda([["ARS", t.restaArs], ["USD", t.restaUsd]], rojoSiDebe)}
            </div>
          </>
        )}
      </section>

      {cuenta && (
        <section style={bloque}>
          <h2 style={ui.sectionTitle}>Cuotas</h2>
          <table style={tabla}>
            <thead>
              <tr>
                <th style={ui.th}>Mes</th>
                <th style={ui.th}>Pago</th>
                <th style={ui.thRight}>Monto</th>
                <th style={ui.thRight}>Pagado</th>
                <th style={ui.thRight}>Pendiente</th>
                <th style={ui.th}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {cuenta.cuotas.map((c, i) => (
                <tr key={i} style={fila}>
                  <td style={ui.td}>{nombreDelMes(c.mes)}</td>
                  <td style={ui.td}>
                    {c.concepto || "Pago"}
                    {c.de > 1 && <span style={apagado}> · {c.numero} de {c.de}</span>}
                  </td>
                  <td style={ui.tdRight}>{plata(c.moneda)(c.monto)}</td>
                  <td style={ui.tdRight}>{c.pagado > 0 ? plata(c.moneda)(c.pagado) : "—"}</td>
                  <td style={{ ...ui.tdRight, color: c.estado === "Vencida" || c.estado === "Parcial" ? ui.ROJO : undefined }}>
                    {c.pendiente > 0.005 ? plata(c.moneda)(c.pendiente) : "—"}
                  </td>
                  <td style={{ ...ui.td, color: c.estado === "Vencida" ? ui.ROJO : c.estado === "Pagada" ? ui.VERDE : "#666666" }}>
                    {c.estado}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section style={bloque}>
        <h2 style={ui.sectionTitle}>Pagos recibidos</h2>
        {datos.cobros.length === 0 ? (
          <p style={ui.note}>—</p>
        ) : (
          <table style={tabla}>
            <thead>
              <tr>
                <th style={ui.th}>Fecha</th>
                <th style={ui.th}>Detalle</th>
                <th style={ui.thRight}>Monto</th>
              </tr>
            </thead>
            <tbody>
              {datos.cobros.map((c, i) => (
                <tr key={i} style={fila}>
                  <td style={ui.td}>{formatDate(c.fecha)}</td>
                  <td style={ui.td}>{c.detalle}</td>
                  <td style={ui.tdRight}>{plata(c.moneda)(c.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

const imagenes = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "16px",
};

const foto = {
  width: "100%",
  display: "block",
  borderRadius: "10px",
  border: "1px solid #ececec",
  breakInside: "avoid" as const,
};

const hoja = {
  width: "100%",
  maxWidth: "960px",
  margin: "0 auto",
  padding: "32px 32px 56px",
  background: "#ffffff",
};

const encabezado = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "24px",
  paddingBottom: "20px",
  marginBottom: "24px",
  borderBottom: "1px solid #ececec",
};

const bloque = { marginTop: "28px", breakInside: "avoid" as const };

const tarjeta = { ...ui.statCard, padding: "18px 20px", boxShadow: "none" };

const tabla = { ...ui.table, width: "100%", marginTop: "12px" };

const fila = { breakInside: "avoid" as const };

const apagado = { color: "#888888" };

