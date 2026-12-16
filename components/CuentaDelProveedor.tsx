import Link from "next/link";
import * as ui from "@/components/ui";
import { formatMoney } from "@/lib/format";
import type { FichaDeProveedor } from "@/lib/ficha-de-proveedor";

/**
 * La cuenta con un contratista o proveedor, igual en su ficha y en el resumen
 * que se le manda (pedido del usuario, 15/12/2026: "siempre la misma lógica
 * de diseño"): las cuatro tarjetas y sus rubros con el avance.
 */
export function TarjetasDelProveedor({ ficha, chicas = false }: { ficha: FichaDeProveedor; chicas?: boolean }) {
  const t = ficha.totales;
  const hay = t.cotizado > 0;
  const tarjeta = chicas ? { ...ui.statCard, padding: "18px 20px", boxShadow: "none" } : ui.statCard;
  const numero = { ...ui.statNumber, margin: 0, whiteSpace: "nowrap" as const, ...(chicas ? { fontSize: "19px" } : {}) };
  return (
    <section style={ui.statsGrid}>
      <div style={tarjeta}>
        <p style={ui.label}>Cotizado</p>
        <h3 style={numero}>{hay ? formatMoney(t.cotizado) : "—"}</h3>
        <p style={ui.note}>
          {ficha.cotizaciones.filter((c) => c.estado === "Aprobado").length} aprobadas
        </p>
      </div>
      <div style={tarjeta}>
        <p style={ui.label}>Pagado</p>
        <h3 style={numero}>{formatMoney(t.pagado)}</h3>
        <p style={ui.note}>
          {ficha.pagos.length} pagos{hay ? ` · ${Math.round((t.pagado / t.cotizado) * 100)} % de lo cotizado` : ""}
        </p>
      </div>
      <div style={tarjeta}>
        <p style={ui.label}>Falta pagar</p>
        <h3 style={{ ...numero, color: hay ? (t.falta > 0.005 ? ui.ROJO : ui.VERDE) : undefined }}>
          {hay ? formatMoney(t.falta) : "—"}
        </h3>
      </div>
      <div style={tarjeta}>
        <p style={ui.label}>Avance de sus rubros</p>
        <h3 style={numero}>{t.avance === null ? "—" : `${Math.round(t.avance)} %`}</h3>
        {t.avance !== null && (
          <p style={{ ...ui.note, color: t.adelantado > 0.005 ? ui.ROJO : undefined }}>
            {t.adelantado > 0.005
              ? `Adelantado ${formatMoney(t.adelantado)}`
              : `Le corresponde ${formatMoney(t.segunAvance)}`}
          </p>
        )}
      </div>
    </section>
  );
}

export function RubrosDelProveedor({ ficha, slug }: { ficha: FichaDeProveedor; /** Con él, los rubros llevan a su detalle. */ slug?: string }) {
  return (
    <table style={{ ...ui.table, width: "100%" }}>
      <thead>
        <tr>
          <th style={ui.th}>Rubro</th>
          <th style={ui.th}>Tipo</th>
          <th style={ui.thRight}>Cotizado</th>
          <th style={{ ...ui.th, width: "170px" }}>Avance</th>
          <th style={ui.thRight}>Según avance</th>
          <th style={ui.thRight}>Pagado</th>
          <th style={ui.thRight}>Falta pagar</th>
        </tr>
      </thead>
      <tbody>
        {ficha.rubros.map((r) => {
          const falta = r.cotizado - r.pagado;
          return (
            <tr key={r.rubroId ?? "sin"} style={{ breakInside: "avoid" }}>
              <td style={ui.td}>
                {slug && r.rubroId ? (
                  <Link href={`/obras/${slug}/rubro/${r.rubroId}`} style={enlace}>
                    {r.nombre}
                  </Link>
                ) : (
                  r.nombre
                )}
              </td>
              <td style={{ ...ui.td, color: "#5B6470" }}>{r.tipos.join(" · ")}</td>
              <td style={ui.tdRight}>{r.cotizado > 0 ? formatMoney(r.cotizado) : "—"}</td>
              <td style={ui.td}>
                {r.avance === null ? (
                  <span style={{ color: "#8B939E" }}>—</span>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{ ...ui.progressBackground, flex: 1 }}>
                      <div style={{ ...ui.progressFill, width: `${r.avance}%` }} />
                    </div>
                    <span style={{ width: "42px", textAlign: "right" }}>{Math.round(r.avance)} %</span>
                  </div>
                )}
              </td>
              <td style={ui.tdRight}>{r.cotizado > 0 && r.avance !== null ? formatMoney(r.segunAvance) : "—"}</td>
              <td style={{ ...ui.tdRight, color: r.cotizado > 0 && r.pagado > r.segunAvance + 0.005 ? ui.ROJO : undefined }}>
                {r.pagado > 0 ? formatMoney(r.pagado) : "—"}
              </td>
              <td style={{ ...ui.tdRight, color: r.cotizado > 0 && falta > 0.005 ? ui.ROJO : undefined }}>
                {r.cotizado > 0 ? formatMoney(falta) : "—"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const enlace = { color: "inherit", textDecoration: "underline", textDecorationColor: "#C4CAD2", textUnderlineOffset: "3px" };
