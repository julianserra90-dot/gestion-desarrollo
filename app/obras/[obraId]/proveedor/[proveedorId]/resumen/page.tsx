import BotonesDelResumen from "@/components/BotonesDelResumen";
import { RubrosDelProveedor, TarjetasDelProveedor } from "@/components/CuentaDelProveedor";
import Logo from "@/components/Logo";
import * as ui from "@/components/ui";
import { getFichaDeProveedor, type FichaDeProveedor } from "@/lib/ficha-de-proveedor";
import { formatDate, formatMoney, formatUSD } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { diaEnBuenosAires } from "@/lib/resumen-de-ficha";
import { createClient } from "@/lib/supabase/server";
import { guardarResumenDeProveedor } from "./actions";

/**
 * El resumen de cuenta para mandarle a un contratista o proveedor (pedido del
 * usuario, 15/12/2026), con la misma hoja que el de un comprador: lo cotizado,
 * lo pagado, el avance de sus rubros y sus pagos. Con `?registro=` muestra uno
 * ya guardado, tal como se mandó.
 */
export default async function ResumenDeProveedorPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; proveedorId: string }>;
  searchParams: Promise<{ registro?: string; error?: string }>;
}) {
  const { obraId, proveedorId } = await params;
  const { registro, error } = await searchParams;
  const obra = await getObraPorSlug(obraId);
  if (!obra) return <main style={hoja}>Obra no encontrada</main>;

  let ficha: FichaDeProveedor | null;
  let guardadoEl: string | null = null;
  if (registro) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("resumenes_enviados")
      .select("datos, creado_en")
      .eq("id", registro)
      .eq("proveedor_id", proveedorId)
      .maybeSingle();
    ficha = data ? (data.datos as unknown as FichaDeProveedor) : null;
    guardadoEl = data?.creado_en ?? null;
  } else {
    ficha = await getFichaDeProveedor(obra, proveedorId);
  }
  if (!ficha) return <main style={hoja}>Resumen no encontrado</main>;

  const p = ficha.proveedor;

  return (
    <main style={hoja}>
      <BotonesDelResumen
        volver={`/obras/${obra.slug}/proveedor/${proveedorId}`}
        guardar={registro ? undefined : guardarResumenDeProveedor}
        campos={{ slug: obra.slug, proveedor_id: proveedorId }}
      />
      {error && <p data-no-imprimir style={{ ...ui.note, color: ui.ROJO, marginBottom: "16px" }}>{error}</p>}
      {guardadoEl && (
        <p data-no-imprimir style={{ ...ui.note, color: ui.VERDE, marginBottom: "16px" }}>
          Guardado en el registro el {formatDate(diaEnBuenosAires(guardadoEl))}
        </p>
      )}

      <header style={encabezado}>
        <div>
          <p style={ui.eyebrow}>{ficha.obra}</p>
          <h1 style={{ ...ui.pageTitle, margin: "6px 0 0" }}>{p.nombre}</h1>
          <p style={{ ...ui.note, marginTop: "6px" }}>
            {[p.tipo, p.rubro].filter(Boolean).join(" · ")} · Resumen al {formatDate(diaEnBuenosAires(ficha.fecha))}
          </p>
        </div>
        <Logo ancho="110px" />
      </header>

      <TarjetasDelProveedor ficha={ficha} chicas />

      {ficha.rubros.length > 0 && (
        <section style={bloque}>
          <h2 style={ui.sectionTitle}>Sus rubros</h2>
          <div style={{ marginTop: "12px" }}>
            <RubrosDelProveedor ficha={ficha} />
          </div>
        </section>
      )}

      {ficha.cotizaciones.length > 0 && (
        <section style={bloque}>
          <h2 style={ui.sectionTitle}>Cotizaciones</h2>
          <table style={tabla}>
            <thead>
              <tr>
                <th style={ui.th}>Fecha</th>
                <th style={ui.th}>Rubro</th>
                <th style={ui.th}>Tipo</th>
                <th style={ui.th}>Estado</th>
                <th style={ui.thRight}>Monto</th>
              </tr>
            </thead>
            <tbody>
              {ficha.cotizaciones.map((c) => (
                <tr key={c.id} style={fila}>
                  <td style={ui.td}>{formatDate(c.fecha)}</td>
                  <td style={ui.td}>{c.rubro}</td>
                  <td style={{ ...ui.td, color: "#5B6470" }}>{c.tipo}</td>
                  <td style={{ ...ui.td, color: c.estado === "Aprobado" ? ui.VERDE : "#5B6470" }}>{c.estado}</td>
                  <td style={ui.tdRight}>{c.moneda === "USD" ? formatUSD(c.monto) : formatMoney(c.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section style={bloque}>
        <h2 style={ui.sectionTitle}>Pagos</h2>
        {ficha.pagos.length === 0 ? (
          <p style={ui.note}>—</p>
        ) : (
          <table style={tabla}>
            <thead>
              <tr>
                <th style={ui.th}>Fecha</th>
                <th style={ui.th}>Rubro</th>
                <th style={ui.th}>Detalle</th>
                <th style={ui.th}>Factura</th>
                <th style={ui.thRight}>Monto</th>
              </tr>
            </thead>
            <tbody>
              {ficha.pagos.map((g) => (
                <tr key={g.id} style={fila}>
                  <td style={ui.td}>{formatDate(g.fecha)}</td>
                  <td style={ui.td}>{g.rubro}</td>
                  <td style={ui.td}>{g.detalle}</td>
                  <td style={{ ...ui.td, color: "#5B6470" }}>{g.tipoFactura ?? "—"}</td>
                  <td style={ui.tdRight}>{formatMoney(g.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

const hoja = { width: "100%", maxWidth: "960px", margin: "0 auto", padding: "32px 32px 56px", background: "#ffffff" };

const encabezado = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "24px",
  paddingBottom: "20px",
  marginBottom: "24px",
  borderBottom: "1px solid #E3E6EA",
};

const bloque = { marginTop: "28px" };

const tabla = { ...ui.table, width: "100%", marginTop: "12px" };

const fila = { breakInside: "avoid" as const };
