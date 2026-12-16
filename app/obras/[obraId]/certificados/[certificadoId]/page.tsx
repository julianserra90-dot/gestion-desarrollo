import Link from "next/link";
import AppShell from "@/components/AppShell";
import BotonImprimir from "@/components/BotonImprimir";
import CertificadoForm, { Totales } from "@/components/CertificadoForm";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { anticipoDisponible, getCertificado } from "@/lib/certificados";
import { textoFactor } from "@/lib/forma-de-pago";
import { formatDate, formatMoney } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { createClient } from "@/lib/supabase/server";
import {
  aprobarCertificado,
  eliminarCertificado,
  guardarCertificado,
  volverABorrador,
} from "../actions";

/**
 * Un certificado de obra. En borrador se corrige (el período, cuánto de cada
 * rubro, los descuentos) y se aprueba; aprobado queda fijo, se imprime para
 * dárselo al contratista y se paga desde acá, rubro por rubro, con gastos
 * comunes que quedan vinculados a él.
 */
export default async function CertificadoPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; certificadoId: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { obraId, certificadoId } = await params;
  const { error, ok } = await searchParams;

  const obra = await getObraPorSlug(obraId);
  if (!obra) return <AppShell>Obra no encontrada</AppShell>;

  const certificado = await getCertificado(certificadoId);
  if (!certificado || certificado.obraId !== obra.id) {
    return <AppShell>Certificado no encontrado</AppShell>;
  }

  // Escribir es del administrador: a los demás se les muestra para leer.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: yo } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", user?.id ?? "")
    .maybeSingle();
  const esAdmin = yo?.rol === "admin";

  const c = certificado;
  const ficha = `/obras/${obra.slug}/proveedor/${c.proveedorId}`;
  const borrador = c.estado === "Borrador";
  const conCac = c.montos.renglones.some((r) => r.factorCac !== 1);
  const disponible = borrador && esAdmin
    ? await anticipoDisponible(obra.id, c.proveedorId, c.id)
    : 0;

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="gastos" />}>
      <ObraHeader obra={obra} activeSection="gastos" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>
          <Link href={ficha} style={{ color: "inherit" }}>
            {c.proveedor}
          </Link>
        </p>
        <h2 style={ui.pageTitle}>Certificado N.° {c.numero}</h2>
        <p style={{ ...ui.note, marginTop: "8px" }}>
          {formatDate(c.desde)} al {formatDate(c.hasta)} ·{" "}
          <span style={{ ...chip, ...colorDeEstado(c.estado, c.estadoPago) }}>
            {borrador ? "Borrador" : c.estadoPago === "Pagado" ? "Aprobado · Pagado" : `Aprobado · ${c.estadoPago}`}
          </span>
        </p>
      </section>

      {error && <p style={errorBox}>{error}</p>}
      {ok === "aprobado" && <p style={okBox}>Listo, el certificado quedó aprobado. Ya se puede pagar.</p>}
      {ok === "guardado" && <p style={okBox}>Listo, se guardó el borrador.</p>}

      {borrador && esAdmin ? (
        <CertificadoForm
          slug={obra.slug}
          certificadoId={c.id}
          desde={c.desde}
          hasta={c.hasta}
          renglones={c.montos.renglones}
          fondoReparoPct={c.fondoReparoPct}
          anticipoDescontado={c.anticipoDescontado}
          anticipoDisponible={disponible}
          observaciones={c.observaciones}
          accion={guardarCertificado}
          accionAprobar={aprobarCertificado}
          accionEliminar={eliminarCertificado}
        />
      ) : (
        <>
          <section style={ui.panel}>
            <div style={{ overflowX: "auto" }}>
          <table style={{ ...ui.table, width: "100%" }}>
                <thead>
                  <tr>
                    <th style={ui.th}>Rubro</th>
                    <th style={ui.thRight}>Cotizado</th>
                    {conCac && <th style={ui.thRight}>CAC</th>}
                    <th style={ui.thRight}>Certificado antes</th>
                    <th style={ui.thRight}>Este período</th>
                    <th style={ui.thRight}>Acumulado</th>
                    <th style={ui.thRight}>Monto</th>
                    {!borrador && <th style={ui.thRight}>A pagar</th>}
                    {!borrador && <th style={ui.thRight}>Falta pagar</th>}
                    {!borrador && esAdmin && <th style={ui.th} data-no-imprimir></th>}
                  </tr>
                </thead>
                <tbody>
                  {c.montos.renglones.map((r) => {
                    const falta = Math.max(0, r.neto - (c.pagadoPorRubro[r.rubroId] ?? 0));
                    return (
                      <tr key={r.rubroId}>
                        <td style={ui.td}>{r.rubro}</td>
                        <td style={ui.tdRight}>{formatMoney(r.cotizado)}</td>
                        {conCac && <td style={ui.tdRight}>{textoFactor(r.factorCac, r.mesCac)}</td>}
                        <td style={ui.tdRight}>{pct(r.avanceAnterior)}</td>
                        <td style={ui.tdRight}>{pct(r.avancePeriodo)}</td>
                        <td style={ui.tdRight}>{pct(r.avanceAnterior + r.avancePeriodo)}</td>
                        <td style={ui.tdRight}>{formatMoney(r.bruto)}</td>
                        {!borrador && <td style={ui.tdRight}>{formatMoney(r.neto)}</td>}
                        {!borrador && (
                          <td style={{ ...ui.tdRight, color: falta > 0.01 ? ui.ROJO : undefined }}>
                            {formatMoney(falta)}
                          </td>
                        )}
                        {!borrador && esAdmin && (
                          <td style={ui.td} data-no-imprimir>
                            {falta > 0.01 && (
                              <Link
                                href={`/obras/${obra.slug}/gastos/nuevo?certificado=${c.id}&rubro=${r.rubroId}`}
                                style={enlace}
                              >
                                Pagar
                              </Link>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
        </div>
          </section>

          <section style={ui.panel}>
            <div style={pie}>
              <div style={{ flex: 1, minWidth: "220px" }}>
                {c.observaciones && <p style={{ ...ui.text, marginTop: 0 }}>{c.observaciones}</p>}
                {c.fondoReparoPct > 0 && (
                  <p style={ui.note}>Fondo de reparo: {pct(c.fondoReparoPct)} de lo certificado, que se le devuelve al terminar.</p>
                )}
              </div>
              <Totales montos={c.montos} />
            </div>
          </section>

          {!borrador && (
            <>
              <div style={ui.toolbar} data-no-imprimir>
                <h3 style={ui.sectionTitle}>Pagos</h3>
              </div>
              <section style={ui.panel} data-no-imprimir>
                {c.pagos.length === 0 ? (
                  <p style={ui.vacio}>Todavía no tiene pagos. Se paga con &quot;Pagar&quot; en cada rubro.</p>
                ) : (
                  <table style={{ ...ui.table, width: "100%" }}>
                    <thead>
                      <tr>
                        <th style={ui.th}>Fecha</th>
                        <th style={ui.th}>Rubro</th>
                        <th style={ui.th}>Concepto</th>
                        <th style={ui.thRight}>Monto</th>
                        <th style={ui.th}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.pagos.map((p) => (
                        <tr key={p.id}>
                          <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{formatDate(p.fecha)}</td>
                          <td style={ui.td}>
                            {c.montos.renglones.find((r) => r.rubroId === p.rubroId)?.rubro ?? "—"}
                          </td>
                          <td style={ui.td}>{p.concepto ?? "—"}</td>
                          <td style={ui.tdRight}>{formatMoney(p.monto)}</td>
                          <td style={ui.td}>
                            <Link href={`/obras/${obra.slug}/gastos/${p.id}`} style={enlace}>
                              Ver
                            </Link>
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td style={{ ...ui.td, fontWeight: 700 }} colSpan={3}>
                          Pagado · falta {formatMoney(c.saldo)}
                        </td>
                        <td style={{ ...ui.tdRight, fontWeight: 700 }}>{formatMoney(c.pagado)}</td>
                        <td style={ui.td}></td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </section>
            </>
          )}

          <div style={botones} data-no-imprimir>
            <Link href={ficha} style={ui.secondaryButton}>
              Volver a la ficha
            </Link>
            {!borrador && <BotonImprimir />}
            {!borrador && esAdmin && c.pagos.length === 0 && (
              <form action={volverABorrador}>
                <input type="hidden" name="slug" value={obra.slug} />
                <input type="hidden" name="certificado_id" value={c.id} />
                <button type="submit" style={ui.secondaryButton}>
                  Volver a borrador
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </AppShell>
  );
}

function colorDeEstado(estado: string, pago: string) {
  if (estado === "Borrador") return { color: "#5B6470", borderColor: "#C4CAD2" };
  if (pago === "Pagado") return { color: ui.VERDE, borderColor: ui.VERDE };
  return { color: ui.ROJO, borderColor: ui.ROJO };
}

const pct = (n: number) => `${Math.round(n * 100) / 100} %`;

const chip = {
  display: "inline-block",
  border: "1px solid",
  borderRadius: "999px",
  padding: "2px 10px",
  fontSize: "12px",
  fontWeight: 600,
  whiteSpace: "nowrap" as const,
};

const enlace = { color: "#1C2026", fontSize: "14px", textDecoration: "underline", textUnderlineOffset: "3px" };

const errorBox = { border: "1px solid #1C2026", padding: "14px", fontSize: "14px", margin: 0 };
const okBox = { ...errorBox, border: "1px solid #D9DDE3", background: "#F7F8F9" };

const pie = {
  display: "flex",
  gap: "32px",
  flexWrap: "wrap" as const,
  justifyContent: "space-between",
  alignItems: "start",
};

const botones = { display: "flex", gap: "10px", justifyContent: "flex-end", flexWrap: "wrap" as const };
