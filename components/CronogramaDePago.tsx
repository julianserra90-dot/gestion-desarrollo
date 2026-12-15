import * as ui from "@/components/ui";
import type { IndiceCac } from "@/lib/cac";
import { formatMoney, formatUSD } from "@/lib/format";
import { cronograma, cuotaAjustada, mesActual, nombreDelMes, type Moneda, type Tramo } from "@/lib/plan-de-pago";

/**
 * El plan de pago de una ficha, cuota por cuota (pedido del usuario,
 * 14/12/2026). Las de pesos con CAC van a valores de su mes (o del último
 * índice que salió); arriba, por moneda, lo vencido a hoy contra lo que ya
 * puso, para saber si está al día.
 */
export default function CronogramaDePago({
  tramos,
  indices,
  aportado,
}: {
  tramos: Tramo[];
  indices: IndiceCac[];
  aportado: { ars: number; usd: number };
}) {
  const hoy = mesActual();
  const cuotas = cronograma(tramos).map((c) => ({ ...c, ...cuotaAjustada(c, indices), firma: c.monto }));
  const plata = (m: Moneda) => (m === "USD" ? formatUSD : formatMoney);
  const conCac = cuotas.some((c) => c.ajuste === "CAC");
  const sinIndice = cuotas.some((c) => !c.ajustada);

  const resumen = (["USD", "ARS"] as const).flatMap((moneda) => {
    const deEsta = cuotas.filter((c) => c.moneda === moneda);
    if (deEsta.length === 0) return [];
    const vencido = deEsta.filter((c) => c.mes <= hoy).reduce((t, c) => t + c.monto, 0);
    const total = deEsta.reduce((t, c) => t + c.monto, 0);
    const puso = moneda === "USD" ? aportado.usd : aportado.ars;
    const ajustable = deEsta.some((c) => c.ajuste === "CAC");
    return [{ moneda, vencido, total, puso, debe: Math.max(0, vencido - puso), ajustable }];
  });

  return (
    <>
      <div style={ui.toolbar}>
        <h3 style={ui.sectionTitle}>Plan de pago</h3>
      </div>
      <section style={ui.panel}>
        <div style={tarjetas}>
          {resumen.map((r) => (
            <div key={r.moneda} style={tarjeta}>
              <p style={ui.label}>{r.moneda === "USD" ? "En dólares" : "En pesos"}</p>
              <Renglon que={r.ajustable ? "Total con CAC" : "Pactado"} valor={plata(r.moneda)(r.total)} />
              <Renglon que="Vencido a hoy" valor={plata(r.moneda)(r.vencido)} />
              <Renglon que="Ya puso" valor={plata(r.moneda)(r.puso)} />
              <div style={{ ...renglon, borderTop: "1px solid #eeeeee", paddingTop: "10px", marginTop: "4px" }}>
                <strong>{r.debe > 0 ? "Atrasado" : "Al día"}</strong>
                <strong style={{ color: r.debe > 0 ? ui.ROJO : ui.VERDE }}>
                  {r.debe > 0 ? plata(r.moneda)(r.debe) : "✓"}
                </strong>
              </div>
            </div>
          ))}
        </div>

        <table style={{ ...ui.table, width: "100%" }}>
          <thead>
            <tr>
              <th style={ui.th}>Mes</th>
              <th style={ui.th}>Pago</th>
              <th style={ui.thRight}>Monto</th>
              {conCac && <th style={ui.thRight}>Con CAC</th>}
              <th style={ui.th}></th>
            </tr>
          </thead>
          <tbody>
            {cuotas.map((c, i) => (
              <tr key={i} style={c.mes <= hoy ? undefined : { color: "#777777" }}>
                <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{nombreDelMes(c.mes)}</td>
                <td style={ui.td}>
                  {c.concepto || "Pago"}
                  {c.de > 1 && <span style={apagado}> · {c.numero} de {c.de}</span>}
                </td>
                <td style={ui.tdRight}>{plata(c.moneda)(c.firma)}</td>
                {conCac && (
                  <td style={ui.tdRight}>
                    {c.ajuste !== "CAC" ? "" : c.ajustada ? plata(c.moneda)(c.monto) : "—"}
                  </td>
                )}
                <td style={{ ...ui.td, ...apagado }}>{c.mes <= hoy ? "Vencida" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {conCac && sinIndice && (
          <p style={{ ...apagado, margin: "16px 0 0" }}>Sin índice CAC cargado para su mes base: van sin ajustar.</p>
        )}
      </section>
    </>
  );
}

function Renglon({ que, valor }: { que: string; valor: string }) {
  return (
    <div style={renglon}>
      <span style={{ color: "#666666" }}>{que}</span>
      <span>{valor}</span>
    </div>
  );
}

const tarjetas = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
  gap: "16px",
  marginBottom: "20px",
};

const tarjeta = { border: "1px solid #e5e5e5", borderRadius: "10px", padding: "16px", display: "grid", gap: "6px" };

const renglon = { display: "flex", justifyContent: "space-between", fontSize: "14px" };

const apagado = { color: "#888888", fontSize: "13px" };
