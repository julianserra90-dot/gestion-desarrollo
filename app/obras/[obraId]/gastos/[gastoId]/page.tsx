import Link from "next/link";
import AppShell from "@/components/AppShell";
import EtiquetaComprobante from "@/components/EtiquetaComprobante";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { getRetirosDeAcopio } from "@/lib/acopios";
import { getEntregasDeCompra } from "@/lib/entregas";
import { totalEnDepositos } from "@/lib/entregas-calculo";
import { formatDate, formatMoney, formatPorcentaje, formatUSD } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { createClient } from "@/lib/supabase/server";
import { paramVolver, volverSeguro } from "@/lib/volver";

/**
 * La ficha de un gasto: todo lo cargado, sin ningún campo editable.
 *
 * Desde Materiales (y desde donde haga falta mirar un gasto) se llegaba
 * directo a la edición, y una pantalla llena de campos invita a tocar algo
 * sin querer. Acá se mira; para cambiar algo está el botón Editar, que es una
 * decisión aparte. Y si la factura está cargada, se abre desde acá.
 */
export default async function FichaGastoPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; gastoId: string }>;
  searchParams: Promise<{ volver?: string }>;
}) {
  const { obraId, gastoId } = await params;
  const { volver: volverPedido } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  // Abierta desde la cuenta de un proveedor: Editar lleva adónde volver
  // después de guardar, que es ahí y no Gastos.
  const volver = volverSeguro(volverPedido, obra.slug);

  const supabase = await createClient();

  const [{ data: gasto }, { data: items }] = await Promise.all([
    supabase
      .from("gastos")
      .select(
        "id, fecha, concepto, tipo_gasto, es_acopio, tipo_pago, tipo_factura, numero_factura, alicuota_iva, iva, precios_con_iva, descuento_detalle, monto, monto_usd, moneda, cotizacion, cotizacion_manual, caja_ars, caja_usd, monto_caja, compartido, estado, observaciones, comprobante_drive_id, comprobante_nombre, proveedor_id, certificado_id, certificados(numero), rubros(nombre), proveedores(nombre), pagadora:empresas!gastos_empresa_pagadora_id_fkey(nombre), receptora:empresas!gastos_empresa_receptora_id_fkey(nombre), titular:empresas!gastos_empresa_factura_id_fkey(nombre), gasto_facturas(empresa_id, monto, monto_usd, numero, comprobante_drive_id, orden, empresas(nombre))"
      )
      .eq("id", gastoId)
      .eq("obra_id", obra.id)
      .maybeSingle(),
    supabase
      .from("gasto_materiales")
      .select("cantidad, precio_unitario, materiales(nombre, unidad)")
      .eq("gasto_id", gastoId)
      .order("orden"),
  ]);

  if (!gasto) {
    return <AppShell>Gasto no encontrado</AppShell>;
  }

  // Una compra de materiales: qué llegó, dónde está y qué falta. En un
  // acopio, además, cuánta plata ya entró a la obra.
  const esCompra = gasto.tipo_gasto === "Materiales";
  const [entregas, retiros] = await Promise.all([
    esCompra ? getEntregasDeCompra(obra.id, gasto.id) : null,
    gasto.es_acopio ? getRetirosDeAcopio(gasto.id) : [],
  ]);
  const retirado = retiros.reduce((acc, r) => acc + r.valor, 0);
  const nombreDeposito = new Map((entregas?.depositos ?? []).map((d) => [d.id, d.nombre]));
  const compra = entregas?.compra ?? null;
  const conDeposito = (compra?.materiales ?? []).some((m) => totalEnDepositos(m) > 0);
  // Remitos y traslados juntos, del más nuevo al más viejo: el camino de lo
  // que se compró hasta la obra.
  const movimientos = [
    ...(compra?.remitos ?? []).map((m) => ({
      clave: m.id,
      fecha: m.fecha,
      numero: m.numero,
      archivo: m.archivo,
      donde: m.depositoId ? (nombreDeposito.get(m.depositoId) ?? "Depósito") : "Obra",
      items: m.items,
      observaciones: m.observaciones,
      editar: `/obras/${obra.slug}/gastos/${gasto.id}/remitos/${m.id}/editar`,
    })),
    ...(entregas?.traslados ?? []).map((tr) => ({
      clave: tr.id,
      fecha: tr.fecha,
      numero: tr.numero,
      archivo: tr.archivo,
      donde: `${nombreDeposito.get(tr.depositoId) ?? "Depósito"} → Obra`,
      items: tr.items.filter((i) => i.gastoId === gasto.id),
      observaciones: tr.observaciones,
      editar: null,
    })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));

  const base = `/obras/${obra.slug}/gastos`;
  const esAjuste = gasto.tipo_gasto === "Ajuste de saldo";
  const esUsd = gasto.moneda === "USD";
  const pagoConCuenta = Number(gasto.caja_ars) > 0 || Number(gasto.caja_usd) > 0;

  // Quién puso la plata, en una frase: la cuenta, una socia, todas, o una
  // mezcla de la cuenta y una socia cuando el saldo no alcanzó.
  const deEmpresa = Number(gasto.monto) - Number(gasto.monto_caja ?? 0);
  const quienPago = esAjuste
    ? `${gasto.pagadora?.nombre ?? "—"} → ${gasto.receptora?.nombre ?? "—"}`
    : gasto.compartido
      ? "Entre las socias"
      : pagoConCuenta && deEmpresa > 0.5
        ? `Dinero en cuenta y ${gasto.pagadora?.nombre ?? "—"} (${formatMoney(deEmpresa)})`
        : pagoConCuenta
          ? "Dinero en cuenta"
          : (gasto.pagadora?.nombre ?? "—");

  const detalle = items ?? [];
  // Facturado en varias facturas: cada una con su titular y su parte del IVA,
  // proporcional a su monto.
  const facturas = [...(gasto.gasto_facturas ?? [])].sort((a, b) => a.orden - b.orden);
  const ivaDe = (montoFactura: number) =>
    Number(gasto.monto) > 0 ? (Number(gasto.iva ?? 0) * montoFactura) / Number(gasto.monto) : 0;
  // Los precios del detalle se muestran como se cargaron; si son netos se
  // dice, para que no se comparen a ojo con el monto, que lleva el IVA.
  const preciosNetos = gasto.tipo_factura === "A" && gasto.precios_con_iva === false;
  const sumaDetalle = detalle.reduce(
    (acc, i) => acc + Number(i.cantidad) * Number(i.precio_unitario ?? 0),
    0
  );
  // Los precios quedan como en la factura, a precio de lista; el descuento va
  // al pie, con el porcentaje, que es lo que se pregunta al mirarla.
  const descuento = Number(gasto.descuento_detalle ?? 0);

  return (
    <AppShell
      sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="gastos" />}
    >
      <ObraHeader obra={obra} activeSection="gastos" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{obra.nombre}</p>
        {/* El detalle es opcional: sin él, el proveedor es lo que identifica
            la compra. */}
        <h2 style={ui.pageTitle}>
          {esAjuste
            ? "Ajuste de saldo"
            : (gasto.concepto ??
              (gasto.proveedores?.nombre
                ? `Compra a ${gasto.proveedores.nombre}`
                : "Gasto"))}
        </h2>
      </section>

      {/* Las dos acciones, y nada más: mirar la factura o ir a editar. Lo
          demás de esta pantalla no se toca. */}
      <div style={acciones}>
        {gasto.comprobante_drive_id && (
          <Link
            href={`/ver/${gasto.comprobante_drive_id}?volver=${encodeURIComponent(`${base}/${gasto.id}`)}`}
            style={ui.secondaryButton}
          >
            Ver factura
          </Link>
        )}
        {/* Facturado en varias: un botón por factura, con el titular. */}
        {facturas.map(
          (f) =>
            f.comprobante_drive_id && (
              <Link
                key={f.empresa_id}
                href={`/ver/${f.comprobante_drive_id}?volver=${encodeURIComponent(`${base}/${gasto.id}`)}`}
                style={ui.secondaryButton}
              >
                Ver factura de {f.empresas?.nombre ?? "—"}
              </Link>
            )
        )}
        {/* Repetir no toca este gasto: abre el alta con lo suyo puesto. Por
            eso va con los botones de mirar y no con el de editar. */}
        <Link
          href={`${base}/nuevo?repetir=${gasto.id}`}
          style={ui.secondaryButton}
        >
          ↻ Repetir gasto
        </Link>
        <Link
          href={`${base}/${gasto.id}/editar${paramVolver(volver)}`}
          style={ui.button}
        >
          Editar gasto
        </Link>
      </div>

      <section style={ui.panel}>
        <div style={grilla}>
          <Dato etiqueta="Fecha">{formatDate(gasto.fecha)}</Dato>
          <Dato etiqueta="Estado">
            {gasto.estado === "Anulado" ? (
              <span style={{ color: ui.ROJO }}>Anulado</span>
            ) : (
              gasto.estado
            )}
          </Dato>
          {!esAjuste && (
            <>
              <Dato etiqueta="Rubro">{gasto.rubros?.nombre ?? "Sin rubro"}</Dato>
              <Dato etiqueta="Tipo de gasto">{gasto.tipo_gasto}</Dato>
              <Dato etiqueta="Proveedor">
                {gasto.proveedores?.nombre && gasto.proveedor_id ? (
                  <Link href={`/obras/${obra.slug}/proveedor/${gasto.proveedor_id}`} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: "3px" }}>
                    {gasto.proveedores.nombre}
                  </Link>
                ) : (
                  "—"
                )}
              </Dato>
              {gasto.certificado_id && (
                <Dato etiqueta="Paga">
                  <Link href={`/obras/${obra.slug}/certificados/${gasto.certificado_id}`} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: "3px" }}>
                    Certificado N.° {gasto.certificados?.numero ?? ""}
                  </Link>
                </Dato>
              )}
              <Dato etiqueta="Comprobante">
                <EtiquetaComprobante
                  tipoFactura={gasto.tipo_factura}
                  numero={
                    facturas.length > 0
                      ? facturas.map((f) => f.numero).filter(Boolean).join(" + ") ||
                        `${facturas.length} facturas`
                      : gasto.numero_factura
                  }
                  driveId={gasto.comprobante_drive_id}
                  volver={`${base}/${gasto.id}`}
                />
              </Dato>
            </>
          )}
          <Dato etiqueta="Monto">
            <strong style={{ fontSize: "18px" }}>
              {esUsd
                ? formatUSD(Number(gasto.monto_usd ?? 0))
                : formatMoney(Number(gasto.monto))}
            </strong>
            {esUsd && (
              <span style={ui.note}>
                {" "}
                · {formatMoney(Number(gasto.monto))} al cambio de{" "}
                {formatMoney(Number(gasto.cotizacion ?? 0))}
                {gasto.cotizacion_manual ? " (personalizado)" : ""}
              </span>
            )}
          </Dato>
          {gasto.tipo_factura === "A" && (
            <Dato etiqueta={`IVA ${String(gasto.alicuota_iva ?? 21).replace(".", ",")}%`}>
              {formatMoney(Number(gasto.iva ?? 0))}
              {gasto.titular?.nombre && (
                <span style={ui.note}> · crédito fiscal de {gasto.titular.nombre}</span>
              )}
            </Dato>
          )}
          <Dato etiqueta={esAjuste ? "De quién a quién" : "Quién pagó"}>{quienPago}</Dato>
          {pagoConCuenta && (
            <Dato etiqueta="Salió de la cuenta">
              {[
                Number(gasto.caja_ars) > 0 ? formatMoney(Number(gasto.caja_ars)) : null,
                Number(gasto.caja_usd) > 0 ? formatUSD(Number(gasto.caja_usd)) : null,
              ]
                .filter(Boolean)
                .join(" y ")}
            </Dato>
          )}
          {gasto.observaciones && (
            <Dato etiqueta="Observaciones" ancho>
              {gasto.observaciones}
            </Dato>
          )}
        </div>
      </section>

      {/* Facturado en varias: el gasto es uno, el comprobante está partido.
          Cada factura con su titular, su monto, su número y su parte del IVA,
          que es el crédito fiscal de esa socia. */}
      {facturas.length > 0 && (
        <section style={{ ...ui.panel, marginTop: "20px" }}>
          <h3 style={{ ...ui.sectionTitle, marginBottom: "12px" }}>
            Facturado en {facturas.length} facturas
          </h3>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>A nombre de</th>
                <th style={ui.th}>Nº</th>
                <th style={ui.thRight}>Monto</th>
                {gasto.tipo_factura === "A" && <th style={ui.thRight}>Crédito fiscal</th>}
              </tr>
            </thead>
            <tbody>
              {facturas.map((f) => (
                <tr key={f.empresa_id}>
                  <td style={ui.td}>{f.empresas?.nombre ?? "—"}</td>
                  <td style={ui.td}>{f.numero ?? "—"}</td>
                  {/* Lo que dice el papel: en dólares si se escribió así, como
                      el Monto de arriba. El crédito fiscal al lado va en pesos,
                      igual que el IVA del gasto. */}
                  <td style={ui.tdRight}>
                    {f.monto_usd === null
                      ? formatMoney(Number(f.monto))
                      : formatUSD(Number(f.monto_usd))}
                  </td>
                  {gasto.tipo_factura === "A" && (
                    <td style={ui.tdRight}>{formatMoney(ivaDe(Number(f.monto)))}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {detalle.length > 0 && (
        <section style={{ ...ui.panel, marginTop: "20px" }}>
          <h3 style={{ ...ui.sectionTitle, marginBottom: "12px" }}>
            {gasto.es_acopio ? "Materiales acopiados" : "Materiales de la compra"}
          </h3>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Material</th>
                <th style={ui.thRight}>Cantidad</th>
                <th style={ui.th}>Unidad</th>
                <th style={ui.thRight}>
                  Precio unitario{preciosNetos ? " (sin IVA)" : ""}
                </th>
                <th style={ui.thRight}>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {detalle.map((i, n) => (
                <tr key={n}>
                  <td style={ui.td}>{i.materiales?.nombre ?? "—"}</td>
                  <td style={ui.tdRight}>{formatCantidad(Number(i.cantidad))}</td>
                  <td style={ui.td}>{i.materiales?.unidad ?? ""}</td>
                  <td style={ui.tdRight}>
                    {i.precio_unitario === null ? "—" : formatMoney(Number(i.precio_unitario))}
                  </td>
                  <td style={ui.tdRight}>
                    {i.precio_unitario === null
                      ? "—"
                      : formatMoney(Number(i.cantidad) * Number(i.precio_unitario))}
                  </td>
                </tr>
              ))}
            </tbody>
            {sumaDetalle > 0 && (
              <tfoot>
                <tr>
                  <td style={tdTotal} colSpan={4}>
                    Total del detalle{preciosNetos ? " (sin IVA)" : ""}
                  </td>
                  <td style={tdTotalRight}>{formatMoney(sumaDetalle)}</td>
                </tr>
                {descuento > 0 && (
                  <>
                    <tr>
                      <td style={ui.td} colSpan={4}>
                        Descuento aplicado {formatPorcentaje((descuento / sumaDetalle) * 100)}
                      </td>
                      <td style={ui.tdRight}>− {formatMoney(descuento)}</td>
                    </tr>
                    <tr>
                      <td style={tdTotal} colSpan={4}>
                        Total con descuento{preciosNetos ? " (sin IVA)" : ""}
                      </td>
                      <td style={tdTotalRight}>{formatMoney(sumaDetalle - descuento)}</td>
                    </tr>
                  </>
                )}
              </tfoot>
            )}
          </table>
        </section>
      )}

      {/* Las entregas de la compra: qué llegó con cada remito y adónde, lo que
          está en un depósito y lo que falta. En un acopio, además, cuánto de
          lo pagado ya entró a la obra. */}
      {esCompra && compra && (
        <section style={{ ...ui.panel, marginTop: "20px" }}>
          <div style={cabeceraAcopio}>
            <div>
              <h3 style={{ ...ui.sectionTitle, marginBottom: "4px" }}>Entregas</h3>
              {gasto.es_acopio && (
                <p style={{ ...ui.note, margin: 0 }}>
                  Acopio · pagado {formatMoney(Number(gasto.monto))}
                  {retirado > 0 && ` · ya entró ${formatMoney(retirado)}`}
                  {retirado > 0 &&
                    Number(gasto.monto) - retirado > 0.005 &&
                    ` · quedan ${formatMoney(Number(gasto.monto) - retirado)}`}
                </p>
              )}
            </div>
            <Link href={`${base}/${gasto.id}/remitos/nuevo`} style={ui.button}>
              Cargar remito
            </Link>
          </div>

          {compra.materiales.length > 0 && (
            <table style={{ ...ui.table, marginTop: "12px" }}>
              <thead>
                <tr>
                  <th style={ui.th}>Material</th>
                  <th style={ui.thRight}>Comprado</th>
                  <th style={ui.thRight}>En obra</th>
                  {conDeposito && <th style={ui.thRight}>En depósito</th>}
                  <th style={ui.thRight}>Pendiente</th>
                  <th style={ui.th}>Unidad</th>
                </tr>
              </thead>
              <tbody>
                {compra.materiales.map((m) => (
                  <tr key={m.materialId}>
                    <td style={ui.td}>{m.material}</td>
                    <td style={ui.tdRight}>{m.comprado > 0 ? formatCantidad(m.comprado) : "—"}</td>
                    <td style={ui.tdRight}>{formatCantidad(m.enObra)}</td>
                    {conDeposito && (
                      <td style={ui.tdRight}>
                        {Object.entries(m.enDeposito)
                          .map(([d, n]) => `${formatCantidad(n)} en ${nombreDeposito.get(d) ?? "depósito"}`)
                          .join(" · ") || "—"}
                      </td>
                    )}
                    <td style={{ ...ui.tdRight, color: m.pendiente > 0 ? ui.ROJO : undefined }}>
                      {m.pendiente > 0 ? formatCantidad(m.pendiente) : "—"}
                    </td>
                    <td style={ui.td}>{m.unidad}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {movimientos.length === 0 ? (
            <p style={{ ...ui.vacio, marginTop: "12px" }}>Todavía no llegó nada.</p>
          ) : (
            <table style={{ ...ui.table, marginTop: "16px" }}>
              <thead>
                <tr>
                  <th style={ui.th}>Fecha</th>
                  <th style={ui.th}>Remito</th>
                  <th style={ui.th}>Dónde</th>
                  <th style={ui.th}>Materiales</th>
                  <th style={ui.th}></th>
                </tr>
              </thead>
              <tbody>
                {movimientos.map((m) => (
                  <tr key={m.clave}>
                    <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{formatDate(m.fecha)}</td>
                    <td style={{ ...ui.td, whiteSpace: "nowrap" }}>
                      {m.archivo ? (
                        <Link
                          href={`/ver/${m.archivo.id}?volver=${encodeURIComponent(`${base}/${gasto.id}`)}`}
                          style={enlaceFactura}
                        >
                          {m.numero ?? "Ver"}
                        </Link>
                      ) : (
                        (m.numero ?? "—")
                      )}
                    </td>
                    <td style={{ ...ui.td, whiteSpace: "nowrap" }}>{m.donde}</td>
                    <td style={ui.td}>
                      {m.items
                        .map((i) => `${formatCantidad(i.cantidad)} ${i.unidad} ${i.material}`)
                        .join(" · ")}
                      {m.observaciones && (
                        <div style={{ ...ui.note, marginTop: "4px" }}>{m.observaciones}</div>
                      )}
                    </td>
                    <td style={{ ...ui.td, whiteSpace: "nowrap" }}>
                      {m.editar && (
                        <Link href={m.editar} style={enlaceFactura}>
                          Editar
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </AppShell>
  );
}

/** Un dato de la ficha: etiqueta chica arriba, valor abajo. */
function Dato({
  etiqueta,
  ancho = false,
  children,
}: {
  etiqueta: string;
  ancho?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={ancho ? { ...dato, gridColumn: "1 / -1" } : dato}>
      <p style={ui.label}>{etiqueta}</p>
      <div style={valor}>{children}</div>
    </div>
  );
}

function formatCantidad(valor: number) {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(valor);
}

const acciones = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  marginBottom: "20px",
};

const grilla = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
  gap: "20px 28px",
};

const dato = {
  display: "grid",
  gap: "6px",
  alignContent: "start" as const,
};

const valor = {
  fontSize: "15px",
  color: "#1C2026",
  lineHeight: 1.5,
};

const cabeceraAcopio = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "16px",
};

const enlaceFactura = {
  color: "#1C2026",
  textDecoration: "underline",
};

const tdTotal = {
  ...ui.td,
  fontWeight: 600,
  borderTop: "1px solid #1C2026",
};

const tdTotalRight = {
  ...ui.tdRight,
  fontWeight: 600,
  borderTop: "1px solid #1C2026",
};
