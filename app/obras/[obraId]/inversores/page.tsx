import Link from "next/link";
import AppShell from "@/components/AppShell";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { getIndicesCac } from "@/lib/computo";
import { formatMoney, formatUSD } from "@/lib/format";
import { getInversores, getPlanesDeLaObra } from "@/lib/inversores";
import { getObraPorSlug } from "@/lib/obras";
import { cuentaCorriente, nombreDelMes, type CuentaCorriente } from "@/lib/plan-de-pago";
import { getUnidadesDeLaObra } from "@/lib/unidades-de-la-obra";
import { pisoCorto } from "@/lib/unidades-funcionales";

/**
 * La cuenta corriente de cada inversor y comprador (pedido del usuario,
 * 15/12/2026, mirando cómo lo resuelve otra plataforma): sus unidades, si
 * está al día, cuántas cuotas pagó, lo cobrado, lo vencido sin cobrar y lo
 * próximo que vence.
 *
 * Las cuotas salen de su plan de pago; lo cobrado, de los ingresos que
 * cuelgan de su ficha, imputados a las cuotas en orden
 * (`cuentaCorriente` en lib/plan-de-pago.ts). Sin plan, queda lo de antes:
 * lo que firmó contra lo que puso.
 *
 * Pesos y dólares no se mezclan: cada cifra va en su moneda, uno debajo del
 * otro, y nada se valúa de un lado al otro.
 */
export default async function InversoresPage({ params }: { params: Promise<{ obraId: string }> }) {
  const { obraId } = await params;
  const obra = await getObraPorSlug(obraId);
  if (!obra) return <AppShell>Obra no encontrada</AppShell>;

  const [inversores, planes, indices, unidades] = await Promise.all([
    getInversores(obra.id),
    getPlanesDeLaObra(obra.id),
    getIndicesCac(),
    getUnidadesDeLaObra(obra),
  ]);

  // Las unidades de cada uno, con el vínculo al 3D si están en el plano.
  const susUnidades = new Map<string, { clave: string; rotulo: string; enElPlano: boolean }[]>();
  for (const f of [...unidades.enElPlano, ...unidades.fueraDelPlano]) {
    if (!f.datos.compradorId) continue;
    const rotulo =
      f.delPlano?.rotulo ??
      [pisoCorto(unidades.pisos.find((p) => p.numero === f.datos.piso) ?? null), f.datos.nombre].filter(Boolean).join(" ");
    susUnidades.set(f.datos.compradorId, [
      ...(susUnidades.get(f.datos.compradorId) ?? []),
      { clave: f.clave, rotulo, enElPlano: f.delPlano !== null },
    ]);
  }

  const filas = inversores.map((inv) => {
    const tramos = planes.get(inv.id) ?? [];
    const cuenta =
      tramos.length > 0 ? cuentaCorriente(tramos, indices, { ars: inv.aportadoArs, usd: inv.aportadoUsd }) : null;
    const de = (m: "ARS" | "USD") => cuenta?.porMoneda.find((x) => x.moneda === m);
    return {
      inv,
      cuenta,
      unidades: susUnidades.get(inv.id) ?? [],
      vencidoArs: de("ARS")?.saldoVencido ?? 0,
      vencidoUsd: de("USD")?.saldoVencido ?? 0,
      // Lo que falta: del plan si tiene; si no, lo firmado menos lo puesto.
      saldoArs: cuenta ? (de("ARS")?.saldo ?? 0) : inv.restaArs,
      saldoUsd: cuenta ? (de("USD")?.saldo ?? 0) : inv.restaUsd,
    };
  });

  const suma = (f: (x: (typeof filas)[number]) => number) => filas.reduce((t, x) => t + f(x), 0);
  const conPlan = filas.filter((f) => f.cuenta);
  const atrasados = conPlan.filter((f) => f.cuenta!.estado === "Atrasado").length;

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="inversores" />}>
      <ObraHeader obra={obra} activeSection="inversores" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>Control de obra</p>
        <h2 style={ui.pageTitle}>Inversores y compradores</h2>
      </section>

      <section style={ui.statsGrid}>
        <div style={ui.statCard}>
          <p style={ui.label}>Cobrado a la fecha</p>
          <Montos estilo={ui.statNumber} ars={suma((f) => f.inv.aportadoArs)} usd={suma((f) => f.inv.aportadoUsd)} />
        </div>
        <div style={ui.statCard}>
          <p style={ui.label}>Vencido sin cobrar</p>
          <Montos
            estilo={ui.statNumber}
            ars={suma((f) => f.vencidoArs)}
            usd={suma((f) => f.vencidoUsd)}
            color={suma((f) => f.vencidoArs + f.vencidoUsd) > 0 ? ui.ROJO : ui.VERDE}
          />
        </div>
        <div style={ui.statCard}>
          <p style={ui.label}>Por cobrar</p>
          <Montos estilo={ui.statNumber} ars={suma((f) => f.saldoArs)} usd={suma((f) => f.saldoUsd)} />
        </div>
        <div style={ui.statCard}>
          <p style={ui.label}>Al día</p>
          <h3 style={{ ...ui.statNumber, color: atrasados > 0 ? ui.ROJO : undefined }}>
            {conPlan.length === 0 ? "—" : `${conPlan.length - atrasados} de ${conPlan.length}`}
          </h3>
          <p style={ui.note}>con plan de pago</p>
        </div>
      </section>

      <div style={ui.toolbar}>
        <h3 style={ui.sectionTitle}>Cuentas corrientes</h3>
        <Link href={`/obras/${obra.slug}/inversores/nuevo`} style={ui.button}>
          Nuevo inversor o comprador
        </Link>
      </div>

      <section style={ui.panel}>
        {filas.length === 0 ? (
          <p style={ui.vacio}>Todavía no hay inversores ni compradores cargados en esta obra.</p>
        ) : (
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Quién</th>
                <th style={ui.th}>Unidades</th>
                <th style={ui.th}>Estado</th>
                <th style={ui.thRight}>Cuotas</th>
                <th style={ui.thRight}>Cobrado</th>
                <th style={ui.thRight}>Vencido</th>
                <th style={ui.thRight}>Saldo</th>
                <th style={ui.th}>Próximo pago</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(({ inv, cuenta, unidades: suyas, vencidoArs, vencidoUsd, saldoArs, saldoUsd }) => (
                <tr key={inv.id}>
                  <td style={ui.td}>
                    <Link href={`/obras/${obra.slug}/inversores/${inv.id}/editar`} style={nombre}>
                      {inv.nombreCompleto}
                    </Link>
                    <div style={apagado}>{inv.tipo}</div>
                  </td>
                  <td style={ui.td}>
                    {suyas.length === 0 ? (
                      <span style={sinDato}>—</span>
                    ) : (
                      suyas.map((u, i) => (
                        <span key={u.clave}>
                          {i > 0 && ", "}
                          {u.enElPlano ? (
                            <Link href={`/obras/${obra.slug}/unidades?unidad=${encodeURIComponent(u.clave)}`} style={enlace}>
                              {u.rotulo}
                            </Link>
                          ) : (
                            u.rotulo
                          )}
                        </span>
                      ))
                    )}
                  </td>
                  <td style={ui.td}>
                    <Estado cuenta={cuenta} sinCompromiso={inv.sinCompromiso} />
                  </td>
                  <td style={ui.tdRight}>
                    {cuenta ? (
                      `${cuenta.pagadas} de ${cuenta.cuotas.length}`
                    ) : (
                      <span style={sinDato}>—</span>
                    )}
                  </td>
                  <td style={ui.tdRight}>
                    <Montos ars={inv.aportadoArs} usd={inv.aportadoUsd} />
                  </td>
                  <td style={ui.tdRight}>
                    {cuenta ? (
                      <Montos ars={vencidoArs} usd={vencidoUsd} color={vencidoArs + vencidoUsd > 0 ? ui.ROJO : undefined} />
                    ) : (
                      <span style={sinDato}>—</span>
                    )}
                  </td>
                  <td style={ui.tdRight}>
                    {inv.sinCompromiso && !cuenta ? <span style={sinDato}>—</span> : <Montos ars={saldoArs} usd={saldoUsd} />}
                  </td>
                  <td style={{ ...ui.td, whiteSpace: "nowrap" }}>
                    {cuenta?.proxima ? (
                      <>
                        {nombreDelMes(cuenta.proxima.mes)}
                        <div style={apagado}>
                          {(cuenta.proxima.moneda === "USD" ? formatUSD : formatMoney)(cuenta.proxima.pendiente)}
                        </div>
                      </>
                    ) : (
                      <span style={sinDato}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </AppShell>
  );
}

function Estado({ cuenta, sinCompromiso }: { cuenta: CuentaCorriente | null; sinCompromiso: boolean }) {
  const [texto, color] = cuenta
    ? cuenta.estado === "Atrasado"
      ? ["Atrasado", ui.ROJO]
      : cuenta.estado === "Saldado"
        ? ["Saldado", "#555555"]
        : ["Al día", ui.VERDE]
    : [sinCompromiso ? "Sin cargar" : "Sin plan", "#999999"];
  return (
    <span style={{ ...chip, color, borderColor: color }}>
      {texto}
    </span>
  );
}

/**
 * Los dos lados de una cifra, uno debajo del otro: sólo el que tiene algo.
 * Si no hay ninguno, un cero en pesos —la celda no queda vacía—.
 */
function Montos({ ars, usd, color, estilo }: { ars: number; usd: number; color?: string; estilo?: React.CSSProperties }) {
  const Linea = estilo ? "h3" : "div";
  const s = { ...estilo, color, margin: estilo ? 0 : undefined };
  if (ars <= 0.005 && usd <= 0.005) return <Linea style={s}>{formatMoney(0)}</Linea>;
  return (
    <>
      {usd > 0.005 && <Linea style={s}>{formatUSD(usd)}</Linea>}
      {ars > 0.005 && <Linea style={s}>{formatMoney(ars)}</Linea>}
    </>
  );
}

const nombre = { color: "#111111", fontWeight: 600, textDecoration: "none" };

const enlace = { color: "#111111" };

const apagado = { fontSize: "13px", color: "#999999", marginTop: "4px" };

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
