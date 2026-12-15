import Link from "next/link";
import * as ui from "@/components/ui";
import type { IndiceCac } from "@/lib/cac";
import { formatMoney, formatUSD } from "@/lib/format";
import { cuentaCorriente, mesActual, nombreDelMes, type EstadoDeCuota, type Moneda, type Tramo } from "@/lib/plan-de-pago";

/**
 * La cuenta corriente de una ficha (pedidos del usuario, 14 y 15/12/2026):
 * su plan de pago cuota por cuota, con lo que se le pagó a cada una. Lo
 * puesto se imputa en orden, la más vieja primero (`cuentaCorriente`). Las
 * de pesos con CAC van a valores de su mes (o del último índice que salió).
 *
 * Arriba, cuántas cuotas pagó, la próxima que vence y, por moneda, lo vencido
 * contra lo cobrado: si está al día.
 */
export default function CronogramaDePago({
  tramos,
  indices,
  aportado,
  cobrarHref,
  editarHref,
  resumenHref,
}: {
  tramos: Tramo[];
  indices: IndiceCac[];
  aportado: { ars: number; usd: number };
  /** El ingreso nuevo con esta ficha y su cuota más vieja sin pagar. */
  cobrarHref?: string;
  /** El formulario de la ficha: datos, unidades y plan. */
  editarHref?: string;
  /** La hoja para mandarle. */
  resumenHref?: string;
}) {
  const hoy = mesActual();
  const cuenta = cuentaCorriente(tramos, indices, aportado, hoy);
  const { cuotas, proxima } = cuenta;
  const plata = (m: Moneda) => (m === "USD" ? formatUSD : formatMoney);
  const conCac = cuotas.some((c) => c.ajuste === "CAC");
  const sinIndice = cuotas.some((c) => !c.ajustada);
  // Hasta la próxima y dos más; el resto, plegado: con 36 cuotas la tabla
  // tapaba las unidades y los cobros de la ficha.
  const alcance = proxima ? cuotas.indexOf(proxima) + 3 : cuotas.length;
  const corte = cuotas.length - alcance <= 3 ? cuotas.length : alcance;
  // Las dos tablas (la de arriba y la plegada) con las mismas columnas.
  const anchos = conCac ? ["11%", "23%", "13%", "13%", "13%", "15%", "12%"] : ["12%", "28%", "15%", "15%", "17%", "13%"];
  const columnas = (
    <colgroup>
      {anchos.map((w, i) => (
        <col key={i} style={{ width: w }} />
      ))}
    </colgroup>
  );
  const fila = (c: (typeof cuotas)[number], i: number) => (
    <tr key={i} style={c === proxima ? { background: "#f7f7f5" } : undefined}>
      <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{nombreDelMes(c.mes)}</td>
      <td style={ui.td}>
        {c.concepto || "Pago"}
        {c.de > 1 && <span style={apagado}> · {c.numero} de {c.de}</span>}
      </td>
      <td style={ui.tdRight}>{plata(c.moneda)(c.firma)}</td>
      {conCac && <td style={ui.tdRight}>{c.ajuste !== "CAC" ? "" : c.ajustada ? plata(c.moneda)(c.monto) : "—"}</td>}
      <td style={ui.tdRight}>{c.pagado > 0 ? plata(c.moneda)(c.pagado) : <span style={sinDato}>—</span>}</td>
      <td style={{ ...ui.tdRight, color: c.estado === "Vencida" || c.estado === "Parcial" ? ui.ROJO : undefined }}>
        {c.pendiente > 0.005 ? plata(c.moneda)(c.pendiente) : <span style={sinDato}>—</span>}
      </td>
      <td style={ui.td}>
        <EstadoDeLaCuota estado={c.estado} vencio={c.mes <= hoy} />
      </td>
    </tr>
  );

  // Por moneda, uno debajo del otro: sólo los lados que tiene el plan.
  const enCadaMoneda = (f: (r: (typeof cuenta.porMoneda)[number]) => number, color?: (n: number) => string | undefined) =>
    cuenta.porMoneda.map((r) => (
      <h3 key={r.moneda} style={{ ...ui.statNumber, margin: 0, color: color?.(f(r)) }}>
        {plata(r.moneda)(f(r))}
      </h3>
    ));
  const atrasado = cuenta.porMoneda.some((r) => r.saldoVencido > 0.005);

  return (
    <>
      {/* Las tarjetas de siempre de la app, a todo el ancho (pedido del
          usuario, 15/12/2026: "siempre la misma lógica de diseño"). */}
      <section style={ui.statsGrid}>
        <div style={{ ...ui.statCard, display: "flex", alignItems: "center", gap: "16px" }}>
          <Rueda hechas={cuenta.pagadas} de={cuotas.length} />
          <div>
            <p style={ui.label}>Cuotas pagadas</p>
            <h3 style={{ ...ui.statNumber, margin: 0 }}>
              {cuenta.pagadas} de {cuotas.length}
            </h3>
            <p style={ui.note}>
              {proxima
                ? `Próxima: ${nombreDelMes(proxima.mes)} · ${plata(proxima.moneda)(proxima.pendiente)}`
                : cuenta.estado === "Saldado"
                  ? "Saldado"
                  : "Sin cuotas por vencer"}
            </p>
          </div>
        </div>
        <div style={ui.statCard}>
          <p style={ui.label}>Saldo pendiente</p>
          {enCadaMoneda((r) => r.saldo)}
          <p style={ui.note}>
            de {cuenta.porMoneda.map((r) => plata(r.moneda)(r.total)).join(" + ")}
            {cuenta.porMoneda.some((r) => r.ajustable) ? " con CAC" : ""}
          </p>
        </div>
        <div style={ui.statCard}>
          <p style={ui.label}>{atrasado ? "Atrasado" : "Al día"}</p>
          {enCadaMoneda((r) => r.saldoVencido, (n) => (n > 0.005 ? ui.ROJO : ui.VERDE))}
          <p style={ui.note}>vencido a hoy: {cuenta.porMoneda.map((r) => plata(r.moneda)(r.vencido)).join(" + ")}</p>
        </div>
        <div style={ui.statCard}>
          <p style={ui.label}>Cobrado</p>
          {enCadaMoneda((r) => r.cobrado)}
        </div>
      </section>

      <div style={ui.toolbar}>
        <h3 style={ui.sectionTitle}>Cuotas</h3>
        <div style={botones}>
          {resumenHref && (
            <Link href={resumenHref} style={ui.secondaryButton}>
              Resumen
            </Link>
          )}
          {editarHref && (
            <Link href={editarHref} style={ui.secondaryButton}>
              Editar ficha
            </Link>
          )}
          {cobrarHref && cuenta.estado !== "Saldado" && (
            <Link href={cobrarHref} style={ui.button}>
              Registrar cobro
            </Link>
          )}
        </div>
      </div>
      <section style={ui.panel}>
        <table style={tabla}>
          {columnas}
          <thead>
            <tr>
              <th style={ui.th}>Mes</th>
              <th style={ui.th}>Pago</th>
              <th style={ui.thRight}>Monto</th>
              {conCac && <th style={ui.thRight}>Con CAC</th>}
              <th style={ui.thRight}>Pagado</th>
              <th style={ui.thRight}>Pendiente</th>
              <th style={ui.th}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {cuotas.slice(0, corte).map(fila)}
          </tbody>
        </table>
        {corte < cuotas.length && (
          <details style={{ marginTop: "8px" }}>
            <summary style={verMas}>Ver las {cuotas.length - corte} restantes</summary>
            <table style={tabla}>
              {columnas}
              <tbody>{cuotas.slice(corte).map((c, i) => fila(c, corte + i))}</tbody>
            </table>
          </details>
        )}
        {conCac && sinIndice && (
          <p style={{ ...apagado, margin: "16px 0 0" }}>Sin índice CAC cargado para su mes base: van sin ajustar.</p>
        )}
      </section>
    </>
  );
}

/** Pagada en verde; a medias o vencida, en rojo si ya venció; a vencer, gris. */
function EstadoDeLaCuota({ estado, vencio }: { estado: EstadoDeCuota; vencio: boolean }) {
  const color =
    estado === "Pagada" ? ui.VERDE : estado === "Vencida" || (estado === "Parcial" && vencio) ? ui.ROJO : "#999999";
  return <span style={{ ...chip, color, borderColor: color }}>{estado}</span>;
}

/** La rueda de las cuotas pagadas: el arco verde es lo pagado. */
function Rueda({ hechas, de }: { hechas: number; de: number }) {
  const r = 26;
  const largo = 2 * Math.PI * r;
  const parte = de > 0 ? hechas / de : 0;
  return (
    <svg width={64} height={64} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx={32} cy={32} r={r} fill="none" stroke="#eeeeee" strokeWidth={8} />
      <circle
        cx={32}
        cy={32}
        r={r}
        fill="none"
        stroke={ui.VERDE}
        strokeWidth={8}
        strokeDasharray={`${largo * parte} ${largo}`}
        transform="rotate(-90 32 32)"
      />
    </svg>
  );
}


const apagado = { color: "#888888", fontSize: "13px" };

const botones = { display: "flex", gap: "10px", flexWrap: "wrap" as const };

const tabla = { ...ui.table, width: "100%", tableLayout: "fixed" as const };

const verMas = { cursor: "pointer", fontSize: "14px", color: "#555555", padding: "10px 0" };

const sinDato = { color: "#bbbbbb" };

const chip = {
  display: "inline-block",
  border: "1px solid",
  borderRadius: "999px",
  padding: "2px 10px",
  fontSize: "12px",
  fontWeight: 600,
  whiteSpace: "nowrap" as const,
};
