import Link from "next/link";
import AppShell from "@/components/AppShell";
import { RubrosDelProveedor, TarjetasDelProveedor } from "@/components/CuentaDelProveedor";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import TablaPagosProveedor from "@/components/TablaPagosProveedor";
import * as ui from "@/components/ui";
import { getFichaDeProveedor } from "@/lib/ficha-de-proveedor";
import { formatDate, formatMoney, formatUSD } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { diaEnBuenosAires } from "@/lib/resumen-de-ficha";
import { createClient } from "@/lib/supabase/server";

/**
 * La ficha de un contratista o proveedor en una obra (pedido del usuario,
 * 15/12/2026: "lo mismo para los contratistas o proveedores, que todo se vaya
 * vinculando"). Con la misma lógica que la de un comprador: arriba la cuenta
 * en cuatro tarjetas; después sus rubros con el avance —lo que le corresponde
 * cobrar hasta hoy—, sus cotizaciones, sus pagos y los resúmenes que se le
 * mandaron.
 *
 * Se entra tocando su nombre en Gastos, en un rubro, en Presupuestos o en el
 * catálogo de contratistas. El catálogo es uno para todas las obras, pero la
 * ficha mira una sola: lo de otra obra no dice nada acá.
 */
export default async function ProveedorDetalle({
  params,
}: {
  params: Promise<{ obraId: string; proveedorId: string }>;
}) {
  const { obraId, proveedorId } = await params;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const ficha = await getFichaDeProveedor(obra, proveedorId);

  if (!ficha) {
    return <AppShell>Proveedor no encontrado</AppShell>;
  }

  // Los resúmenes que se le mandaron. Sin la migración, no hay lista.
  const supabase = await createClient();
  const { data: enviados } = await supabase
    .from("resumenes_enviados")
    .select("id, creado_en")
    .eq("obra_id", obra.id)
    .eq("proveedor_id", proveedorId)
    .order("creado_en", { ascending: false });

  const p = ficha.proveedor;
  const datos = [p.rubro, p.telefono].filter(Boolean).join(" · ");
  const base = `/obras/${obra.slug}/proveedor/${proveedorId}`;

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="gastos" />}>
      <ObraHeader obra={obra} activeSection="gastos" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{p.tipo}</p>
        <h2 style={ui.pageTitle}>{p.nombre}</h2>
        {datos && <p style={{ ...ui.note, marginTop: "8px" }}>{datos}</p>}
      </section>

      <TarjetasDelProveedor ficha={ficha} />

      <div style={ui.toolbar}>
        <h3 style={ui.sectionTitle}>Sus rubros</h3>
        <div style={botones}>
          <Link href={`${base}/resumen`} style={ui.secondaryButton}>
            Resumen
          </Link>
          <Link href={`/obras/${obra.slug}/gastos/nuevo?pagar=${proveedorId}`} style={ui.button}>
            Registrar pago
          </Link>
        </div>
      </div>
      <section style={ui.panel}>
        {ficha.rubros.length === 0 ? (
          <p style={ui.vacio}>—</p>
        ) : (
          <RubrosDelProveedor ficha={ficha} slug={obra.slug} />
        )}
      </section>

      {ficha.cotizaciones.length > 0 && (
        <>
          <div style={ui.toolbar}>
            <h3 style={ui.sectionTitle}>Sus cotizaciones</h3>
          </div>
          <section style={ui.panel}>
            <table style={{ ...ui.table, width: "100%" }}>
              <thead>
                <tr>
                  <th style={ui.th}>Fecha</th>
                  <th style={ui.th}>N.°</th>
                  <th style={ui.th}>Rubro</th>
                  <th style={ui.th}>Tipo</th>
                  <th style={ui.th}>Estado</th>
                  <th style={ui.thRight}>Monto</th>
                  <th style={ui.th}></th>
                </tr>
              </thead>
              <tbody>
                {ficha.cotizaciones.map((c) => (
                  <tr key={c.id}>
                    <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{formatDate(c.fecha)}</td>
                    <td style={ui.td}>{c.numero ?? "—"}</td>
                    <td style={ui.td}>{c.rubro}</td>
                    <td style={{ ...ui.td, color: "#5B6470" }}>{c.tipo}</td>
                    <td style={ui.td}>
                      <span style={{ ...chip, ...colorDeEstado(c.estado) }}>{c.estado}</span>
                    </td>
                    <td style={ui.tdRight}>{c.moneda === "USD" ? formatUSD(c.monto) : formatMoney(c.monto)}</td>
                    <td style={ui.td}>
                      <Link href={`/obras/${obra.slug}/presupuestos/${c.id}/editar`} style={enlace}>
                        Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <div style={ui.toolbar}>
        <h3 style={ui.sectionTitle}>Sus pagos</h3>
      </div>
      <section style={ui.panel}>
        {ficha.pagos.length === 0 ? (
          <p style={ui.vacio}>Sin pagos en esta obra todavía.</p>
        ) : (
          // Las columnas van en el mismo orden que en Gastos; falta Destino,
          // que acá sería la misma respuesta en todas las filas.
          <TablaPagosProveedor filas={ficha.pagos} volverHref={base} gastosHref={`/obras/${obra.slug}/gastos`} />
        )}
      </section>

      {(enviados ?? []).length > 0 && (
        <>
          <div style={ui.toolbar}>
            <h3 style={ui.sectionTitle}>Resúmenes enviados</h3>
          </div>
          <section style={ui.panel}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Fecha</th>
                  <th style={ui.th}>Hora</th>
                  <th style={ui.th}></th>
                </tr>
              </thead>
              <tbody>
                {(enviados ?? []).map((e) => (
                  <tr key={e.id}>
                    <td style={{ ...ui.td, width: "1%", whiteSpace: "nowrap" }}>{formatDate(diaEnBuenosAires(e.creado_en))}</td>
                    <td style={ui.td}>
                      {new Date(e.creado_en).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })}
                    </td>
                    <td style={ui.td}>
                      <Link href={`${base}/resumen?registro=${e.id}`} style={enlace}>
                        Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </AppShell>
  );
}

function colorDeEstado(estado: string) {
  if (estado === "Aprobado") return { color: ui.VERDE, borderColor: ui.VERDE };
  if (estado === "Rechazado") return { color: ui.ROJO, borderColor: ui.ROJO };
  return { color: "#5B6470", borderColor: "#C4CAD2" };
}

const botones = { display: "flex", gap: "10px", flexWrap: "wrap" as const };

const enlace = { color: "#1C2026", fontSize: "14px", textDecoration: "underline", textUnderlineOffset: "3px" };

const chip = {
  display: "inline-block",
  border: "1px solid",
  borderRadius: "999px",
  padding: "2px 10px",
  fontSize: "12px",
  fontWeight: 600,
  whiteSpace: "nowrap" as const,
};
