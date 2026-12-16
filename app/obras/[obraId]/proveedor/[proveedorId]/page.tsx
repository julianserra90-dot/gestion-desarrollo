import Link from "next/link";
import AppShell from "@/components/AppShell";
import { RubrosDelProveedor, TarjetasDelProveedor } from "@/components/CuentaDelProveedor";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import TablaPagosProveedor from "@/components/TablaPagosProveedor";
import * as ui from "@/components/ui";
import { crearCertificado } from "@/app/obras/[obraId]/certificados/actions";
import { anticipoDisponible, fondoRetenido, getCertificadosDeProveedor, TIPOS_QUE_SE_CERTIFICAN } from "@/lib/certificados";
import { getContratosPorCuota } from "@/lib/contratos";
import { getFichaDeProveedor } from "@/lib/ficha-de-proveedor";
import { formatDate, formatMoney, formatUSD } from "@/lib/format";
import { textoFactor } from "@/lib/forma-de-pago";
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
  searchParams,
}: {
  params: Promise<{ obraId: string; proveedorId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { obraId, proveedorId } = await params;
  const { error } = await searchParams;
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

  // Los certificados: los arma el administrador, y sólo a quien tiene
  // cotizada mano de obra (el certificado sale de lo cotizado).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: yo }, certificados, anticipo, contratos] = await Promise.all([
    supabase.from("perfiles").select("rol").eq("id", user?.id ?? "").maybeSingle(),
    getCertificadosDeProveedor(obra.id, proveedorId),
    anticipoDisponible(obra.id, proveedorId),
    getContratosPorCuota(obra.id, proveedorId),
  ]);
  const esAdmin = yo?.rol === "admin";
  // Lo que se paga por cuota no se certifica.
  const certifica =
    certificados.length > 0 ||
    ficha.cotizaciones.some(
      (c) => c.estado === "Aprobado" && c.modalidad === "Avance" && TIPOS_QUE_SE_CERTIFICAN.includes(c.tipo)
    );
  const aprobados = certificados.filter((c) => c.estado === "Aprobado");
  const retenido = fondoRetenido(certificados);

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

      {error && <p style={errorBox}>{error}</p>}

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

      {contratos.length > 0 && (
        <>
          <div style={ui.toolbar}>
            <h3 style={ui.sectionTitle}>Sus cuotas</h3>
          </div>
          <section style={ui.panel}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ ...ui.table, width: "100%" }}>
                <thead>
                  <tr>
                    <th style={ui.th}>Rubro</th>
                    <th style={ui.thRight}>Cotizado</th>
                    <th style={ui.thRight}>Cuota hoy</th>
                    <th style={ui.thRight}>Pagado</th>
                    <th style={ui.thRight}>Pagado %</th>
                    <th style={ui.thRight}>Avance %</th>
                    <th style={ui.thRight}>Diferencia</th>
                    <th style={ui.thRight}>Queda</th>
                    <th style={ui.th}></th>
                  </tr>
                </thead>
                <tbody>
                  {contratos.map((k) => {
                    const dif = k.control.diferencia;
                    return (
                      <tr key={k.rubroId}>
                        <td style={ui.td}>
                          {k.rubro}
                          <span style={{ color: "#5B6470" }}> · {k.cada}</span>
                        </td>
                        <td style={ui.tdRight}>{formatMoney(k.cotizado)}</td>
                        <td style={ui.tdRight}>
                          {k.cuotaHoy ? formatMoney(k.cuotaHoy.monto) : "—"}
                          {k.cuotaHoy && k.cuotaHoy.factor.factor !== 1 && (
                            <div style={chico}>{textoFactor(k.cuotaHoy.factor.factor, k.cuotaHoy.factor.mes)}</div>
                          )}
                        </td>
                        <td style={ui.tdRight}>{formatMoney(k.pagado)}</td>
                        <td style={ui.tdRight}>{pct(k.control.pagadoPct)}</td>
                        <td style={ui.tdRight}>{k.control.avancePct === null ? "—" : pct(k.control.avancePct)}</td>
                        <td
                          style={{
                            ...ui.tdRight,
                            color: dif === null || Math.abs(dif) < 0.01 ? undefined : dif > 0 ? ui.ROJO : ui.VERDE,
                          }}
                        >
                          {dif === null ? "—" : `${dif > 0 ? "Adelantado" : "Atrasado"} ${formatMoney(Math.abs(dif))}`}
                        </td>
                        <td style={ui.tdRight}>{formatMoney(k.control.queda)}</td>
                        <td style={{ ...ui.td, whiteSpace: "nowrap", textAlign: "right" }}>
                          {esAdmin && (
                            <Link href={`/obras/${obra.slug}/presupuestos/${k.presupuestoId}/pago`} style={enlace}>
                              Forma de pago
                            </Link>
                          )}
                          {k.cuotaHoy && (
                            <Link
                              href={`/obras/${obra.slug}/gastos/nuevo?cuota=${k.presupuestoId}`}
                              style={{ ...ui.button, marginLeft: "12px" }}
                            >
                              Pagar cuota
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {certifica && (
        <>
          <div style={ui.toolbar}>
            <h3 style={ui.sectionTitle}>Sus certificados</h3>
            {esAdmin && (
              <form action={crearCertificado}>
                <input type="hidden" name="slug" value={obra.slug} />
                <input type="hidden" name="proveedor_id" value={proveedorId} />
                <button type="submit" style={ui.button}>
                  {certificados.some((c) => c.estado === "Borrador") ? "Seguir el borrador" : "Nuevo certificado"}
                </button>
              </form>
            )}
          </div>
          <section style={ui.panel}>
            {certificados.length === 0 ? (
              <p style={ui.vacio}>
                Todavía no tiene certificados. El nuevo trae, de cada rubro, lo que
                Avances dice hecho y todavía no se certificó.
              </p>
            ) : (
              <table style={{ ...ui.table, width: "100%" }}>
                <thead>
                  <tr>
                    <th style={ui.th}>N.°</th>
                    <th style={ui.th}>Período</th>
                    <th style={ui.th}>Estado</th>
                    <th style={ui.thRight}>A pagar</th>
                    <th style={ui.thRight}>Pagado</th>
                    <th style={ui.thRight}>Falta pagar</th>
                    <th style={ui.th}></th>
                  </tr>
                </thead>
                <tbody>
                  {certificados.map((c) => (
                    <tr key={c.id}>
                      <td style={ui.td}>{c.numero}</td>
                      <td style={{ ...ui.td, whiteSpace: "nowrap" }}>
                        {formatDate(c.desde)} al {formatDate(c.hasta)}
                      </td>
                      <td style={ui.td}>
                        <span style={{ ...chip, ...colorDeCertificado(c.estado, c.estadoPago) }}>
                          {c.estado === "Borrador" ? "Borrador" : c.estadoPago}
                        </span>
                      </td>
                      <td style={ui.tdRight}>{formatMoney(c.montos.neto)}</td>
                      <td style={ui.tdRight}>{c.estado === "Borrador" ? "—" : formatMoney(c.pagado)}</td>
                      <td style={{ ...ui.tdRight, color: c.estado === "Aprobado" && c.saldo > 0.01 ? ui.ROJO : undefined }}>
                        {c.estado === "Borrador" ? "—" : formatMoney(c.saldo)}
                      </td>
                      <td style={ui.td}>
                        <Link href={`/obras/${obra.slug}/certificados/${c.id}`} style={enlace}>
                          Ver
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {(aprobados.length > 0 || anticipo > 0) && (
              <p style={{ ...ui.note, marginBottom: 0 }}>
                {[
                  aprobados.length > 0 &&
                    `Certificado y aprobado: ${formatMoney(aprobados.reduce((s, c) => s + c.montos.bruto, 0))}`,
                  retenido > 0 && `fondo de reparo retenido: ${formatMoney(retenido)}`,
                  anticipo > 0 && `pagado sin certificado y sin descontar: ${formatMoney(anticipo)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                .
              </p>
            )}
          </section>
        </>
      )}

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
                  <th style={ui.th}>Pago</th>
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
                    <td style={ui.td}>
                      {TIPOS_QUE_SE_CERTIFICAN.includes(c.tipo) ? (
                        esAdmin ? (
                          <Link href={`/obras/${obra.slug}/presupuestos/${c.id}/pago`} style={enlace}>
                            {c.modalidad === "Cuota" ? "Cuota fija" : "Por avance"}
                          </Link>
                        ) : c.modalidad === "Cuota" ? (
                          "Cuota fija"
                        ) : (
                          "Por avance"
                        )
                      ) : (
                        "—"
                      )}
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

function colorDeCertificado(estado: string, pago: string) {
  if (estado === "Borrador") return { color: "#5B6470", borderColor: "#C4CAD2" };
  if (pago === "Pagado") return { color: ui.VERDE, borderColor: ui.VERDE };
  return { color: ui.ROJO, borderColor: ui.ROJO };
}

const errorBox = { border: "1px solid #1C2026", padding: "14px", fontSize: "14px", margin: 0 };

function colorDeEstado(estado: string) {
  if (estado === "Aprobado") return { color: ui.VERDE, borderColor: ui.VERDE };
  if (estado === "Rechazado") return { color: ui.ROJO, borderColor: ui.ROJO };
  return { color: "#5B6470", borderColor: "#C4CAD2" };
}

const botones = { display: "flex", gap: "10px", flexWrap: "wrap" as const };

const chico = { fontSize: "12px", color: "#5B6470", marginTop: "2px" };

const pct = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`;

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
