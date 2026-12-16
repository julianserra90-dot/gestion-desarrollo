import Link from "next/link";
import AppShell from "@/components/AppShell";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { getBeneficioDeLaObra } from "@/lib/beneficio-de-la-obra";
import { formatMoney, formatUSD } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";

/**
 * Si el negocio cierra: lo que se espera vender contra lo que se espera pagar.
 *
 * Vive en Economía y no en Obra porque no habla de cómo va la construcción
 * sino de si conviene: es la pregunta del desarrollador.
 *
 * Dos columnas (pedido del usuario, 14/12/2026: "es fundamental que todo
 * funcione como una unidad"):
 * - **Plan**: lo cargado en la obra, el valor de venta y el objetivo por m²
 *   sobre las superficies. No se mueve: es con lo que se decidió arrancar.
 * - **Hoy**: la venta sale de Unidades y de lo que firmaron sus compradores;
 *   el costo de obra, de lo gastado llevado al 100 % según el avance. Lo que
 *   todavía no hay (sin unidades, sin avance) se toma del plan.
 * Cada número dice de dónde sale y lleva a su pantalla.
 */
export default async function BeneficioPage({ params }: { params: Promise<{ obraId: string }> }) {
  const { obraId } = await params;
  const obra = await getObraPorSlug(obraId);
  if (!obra) return <AppShell>Obra no encontrada</AppShell>;

  const b = await getBeneficioDeLaObra(obra);
  const { plan, hoy, venta, sinMarcar, costo, superficies } = b;
  const base = `/obras/${obra.slug}`;
  const deLas = superficies.origen === "plano" ? "del plano" : superficies.origen === "a mano" ? "cargados a mano" : "del plano, a medias";

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="beneficio" />}>
      <ObraHeader obra={obra} activeSection="beneficio" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>Situación económica</p>
        <h2 style={ui.pageTitle}>Beneficio</h2>
      </section>

      {/* El plano a medias no manda (lib/superficies-de-plantas.ts), pero se
          avisa qué falta para que mande. */}
      {superficies.faltan.length > 0 && (
        <section style={aviso}>
          <strong>Sin superficies de venta marcadas:</strong>{" "}
          {superficies.faltan.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ", "}
              <Link href={`${base}/plantas/${p.id}`} style={enlace}>
                {p.nombre}
              </Link>
            </span>
          ))}
        </section>
      )}

      {!plan && !hoy ? (
        <section style={ui.panel}>
          <p style={ui.vacio}>
            Para saber si el negocio cierra hacen falta el valor de venta por m² y el objetivo de costo, más las dos
            superficies. Cargalos en{" "}
            <Link href={`${base}/editar`} style={enlace}>
              Editar obra
            </Link>
            .
          </p>
        </section>
      ) : (
        <>
          {hoy && (
            <section style={ui.statsGrid}>
              <div style={ui.statCard}>
                <p style={ui.label}>Venta</p>
                <h3 style={ui.statNumber}>{formatUSD(hoy.ventaUsd)}</h3>
              </div>
              <div style={ui.statCard}>
                <p style={ui.label}>Costo total</p>
                <h3 style={ui.statNumber}>{formatUSD(hoy.costoTotalUsd)}</h3>
              </div>
              <div style={ui.statCard}>
                <p style={ui.label}>Beneficio</p>
                <h3 style={{ ...ui.statNumber, ...(hoy.beneficioUsd < 0 ? enRojo : enVerde) }}>
                  {formatUSD(hoy.beneficioUsd)}
                </h3>
              </div>
              <div style={ui.statCard}>
                <p style={ui.label}>Margen sobre la venta</p>
                <h3 style={{ ...ui.statNumber, ...(hoy.margen < 0 ? enRojo : enVerde) }}>{hoy.margen}%</h3>
              </div>
            </section>
          )}

          <section style={ui.panelConMargen}>
            <h3 style={ui.sectionTitle}>La cuenta</h3>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}></th>
                  <th style={ui.thRight}>Plan</th>
                  <th style={ui.thRight}>Hoy</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={ui.td}>
                    <Link href={venta ? `${base}/unidades` : `${base}/editar`} style={rotulo}>
                      Venta
                    </Link>
                  </td>
                  <Celda
                    valor={plan?.ventaUsd}
                    detalle={plan ? `${formatUSD(b.valorM2 ?? 0)}/m² × ${superficies.venta} m² ${deLas}` : null}
                  />
                  <Celda
                    valor={hoy?.ventaUsd}
                    detalle={
                      venta
                        ? `${venta.conDueno} con dueño · ${venta.libres} por vender${venta.noALaVenta ? ` · ${venta.noALaVenta} no a la venta` : ""}` +
                          (sinMarcar ? ` · ${sinMarcar.m2} m² sin marcar al valor del plan` : "")
                        : "Sin unidades: el plan"
                    }
                  />
                </tr>
                <tr>
                  <td style={ui.td}>
                    <Link href={`${base}/estado`} style={rotulo}>
                      Costo de obra
                    </Link>
                  </td>
                  <Celda
                    valor={plan?.costoObraUsd}
                    negativo
                    detalle={plan ? `${formatUSD(obra.valor_m2_usd ?? 0)}/m² × ${superficies.construccion} m² ${deLas}` : null}
                  />
                  <Celda
                    valor={hoy?.costoObraUsd}
                    negativo
                    detalle={
                      costo.proyectadoUsd !== null
                        ? `${formatUSD(costo.gastadoUsd)} gastado al ${costo.avance}% de avance${plan ? " · lo que falta, al plan" : ""}`
                        : "Sin avance: el plan"
                    }
                  />
                </tr>
                <tr>
                  <td style={ui.td}>
                    <Link href={`${base}/lote`} style={rotulo}>
                      Terreno
                    </Link>
                  </td>
                  <Celda valor={plan ? b.costoTerrenoUsd : null} negativo detalle={null} />
                  <Celda valor={hoy ? b.costoTerrenoUsd : null} negativo detalle={null} />
                </tr>
                <tr>
                  <td style={tdCierre}>Beneficio</td>
                  <Cierre valor={plan?.beneficioUsd} margen={plan?.margen} />
                  <Cierre valor={hoy?.beneficioUsd} margen={hoy?.margen} />
                </tr>
              </tbody>
            </table>
          </section>

          {venta && (
            <section style={ui.panelConMargen}>
              <h3 style={ui.sectionTitle}>
                <Link href={`${base}/unidades`} style={rotulo}>
                  Ventas
                </Link>
              </h3>
              <div style={ui.statsGrid}>
                <Dato
                  que="Pactado"
                  usd={venta.vendidoUsd}
                  ars={venta.vendidoArs}
                  pie={`${venta.conDueno} ${venta.conDueno === 1 ? "unidad" : "unidades"}`}
                />
                <Dato
                  que="Por vender"
                  usd={venta.porVenderUsd}
                  ars={0}
                  pie={`${venta.libres} ${venta.libres === 1 ? "unidad" : "unidades"}${venta.sinPrecio ? ` · ${venta.sinPrecio} sin precio` : ""}`}
                />
                <Dato que="Cobrado" usd={venta.cobradoUsd} ars={venta.cobradoArs} pie={null} />
                <Dato
                  que="Falta cobrar"
                  usd={Math.max(0, venta.vendidoUsd - venta.cobradoUsd)}
                  ars={Math.max(0, venta.vendidoArs - venta.cobradoArs)}
                  pie={null}
                  enlace={`${base}/inversores`}
                />
              </div>
              {venta.vendidoArs > 0 && b.dolarHoy && (
                <p style={aclaracionPie}>
                  Los pesos pactados suman a la venta al dólar de hoy ({formatMoney(b.dolarHoy)}).
                </p>
              )}
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}

function Celda({ valor, detalle, negativo }: { valor: number | null | undefined; detalle: string | null; negativo?: boolean }) {
  return (
    <td style={{ ...ui.td, ...celdaNumero }}>
      {valor === null || valor === undefined ? "—" : `${negativo ? "− " : ""}${formatUSD(valor)}`}
      {detalle && <span style={aclaracion}>{detalle}</span>}
    </td>
  );
}

function Cierre({ valor, margen }: { valor: number | null | undefined; margen: number | null | undefined }) {
  return (
    <td style={{ ...tdCierre, ...celdaNumero }}>
      {valor === null || valor === undefined ? (
        "—"
      ) : (
        <>
          <strong style={valor < 0 ? enRojo : enVerde}>{formatUSD(valor)}</strong>
          <span style={margenTexto}>{margen}% de la venta</span>
        </>
      )}
    </td>
  );
}

function Dato({
  que,
  usd,
  ars,
  pie,
  enlace: href,
}: {
  que: string;
  usd: number;
  ars: number;
  pie: string | null;
  enlace?: string;
}) {
  const contenido = (
    <>
      <p style={ui.label}>{que}</p>
      <h3 style={ui.statNumber}>{formatUSD(usd)}</h3>
      {ars > 0 && <p style={pesos}>+ {formatMoney(ars)}</p>}
      {pie && <p style={pesos}>{pie}</p>}
    </>
  );
  return href ? (
    <Link href={href} style={{ ...ui.statCard, color: "inherit", textDecoration: "none" }}>
      {contenido}
    </Link>
  ) : (
    <div style={ui.statCard}>{contenido}</div>
  );
}

// Verde el beneficio, rojo si el negocio no cierra: los mismos colores que los
// saldos entre socias en todo el resto de la app.
const enVerde = { color: "#15803d" };
const enRojo = { color: "#b00020" };

const celdaNumero = { textAlign: "right" as const };

const tdCierre = {
  padding: "14px 12px",
  borderTop: "2px solid #1C2026",
  color: "#1C2026",
  fontWeight: 600,
};

const aclaracion = {
  display: "block",
  fontSize: "13px",
  color: "#8B939E",
  marginTop: "4px",
  lineHeight: 1.5,
  fontWeight: 400,
};

const margenTexto = { display: "block", fontSize: "13px", color: "#5B6470", marginTop: "4px" };

const aclaracionPie = { fontSize: "13px", color: "#8B939E", marginTop: "16px" };

const pesos = { margin: "6px 0 0", fontSize: "13px", color: "#5B6470" };

const enlace = { color: "#1C2026", textDecoration: "underline" };

const rotulo = { color: "#1C2026", textDecoration: "none", fontWeight: 600 };

const aviso = {
  border: "1px solid #d97706",
  background: "#fffbeb",
  borderRadius: "8px",
  padding: "14px 18px",
  marginBottom: "20px",
  fontSize: "14px",
};
