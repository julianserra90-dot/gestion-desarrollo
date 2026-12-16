import type { ReactNode } from "react";
import BotonImprimir from "@/components/BotonImprimir";
import Logo from "@/components/Logo";
import Volver from "@/components/Volver";
import { avanceGeneral, getAvancePorRubro } from "@/lib/avances";
import { calcularBalanceSocias, fichasDeBalance } from "@/lib/balance-socias";
import { calcularBeneficio } from "@/lib/beneficio";
import { getCaja } from "@/lib/caja";
import { formatM2, formatMoney, formatUSD } from "@/lib/format";
import { getLote } from "@/lib/lote";
import { getObraPorSlug } from "@/lib/obras";
import { createClient } from "@/lib/supabase/server";
import { superficieConstruccion, superficieDelLote, superficieVenta } from "@/lib/superficies";
import { getTotalesUsd } from "@/lib/totales-usd";

/**
 * El resumen de la obra en una hoja, para guardar en PDF o imprimir: cómo
 * viene la economía, en qué se gastó, qué entró y de quién, el lote, el
 * balance entre socias y el beneficio estimado.
 *
 * Pedido del usuario (09/12/2026): algo para mandar o archivar que junte lo
 * importante de la obra sin recorrer todas las solapas. Cada número sale de la
 * misma cuenta que su solapa —el balance entre socias, de
 * `lib/balance-socias.ts`, igual que el Balance—, así el papel y la pantalla
 * dicen lo mismo.
 *
 * Como el presupuesto del cómputo, es una página aparte y sin la barra de la
 * app: lo que se ve es lo que sale en el papel, y el botón usa el diálogo de
 * impresión del navegador, que es el que guarda el PDF.
 */
export default async function ResumenObraPage({
  params,
}: {
  params: Promise<{ obraId: string }>;
}) {
  const { obraId } = await params;
  const obra = await getObraPorSlug(obraId);
  if (!obra) return <p style={{ padding: "24px" }}>Obra no encontrada</p>;

  const supabase = await createClient();

  const [
    { data: balance },
    { data: resumen },
    { data: gastos },
    { data: cotizaciones },
    { data: ingresos },
    caja,
    lote,
    totales,
    rubrosConAvance,
  ] = await Promise.all([
    supabase
      .from("obra_balance")
      .select("empresa_id, empresa, porcentaje")
      .eq("obra_id", obra.id),
    supabase
      .from("obra_resumen")
      .select("total_gastado, avance_financiero")
      .eq("obra_id", obra.id)
      .maybeSingle(),
    supabase
      .from("gastos")
      .select(
        "monto, moneda, monto_usd, monto_caja, empresa_pagadora_id, empresa_receptora_id, compartido, estado, tipo_gasto, rubro_id, rubros(nombre)"
      )
      .eq("obra_id", obra.id),
    supabase
      .from("obra_presupuesto")
      .select("rubro_id, rubro, cotizado, gastado")
      .eq("obra_id", obra.id),
    supabase
      .from("ingresos")
      .select("origen, empresa_id, moneda, monto, monto_usd")
      .eq("obra_id", obra.id),
    getCaja(obra.id),
    getLote(
      obra.id,
      obra.lote_valor_usd,
      superficieDelLote(obra),
      obra.lote_vendedor,
      obra.lote_detalle
    ),
    getTotalesUsd(obra.id),
    getAvancePorRubro(obra.id),
  ]);

  // ------------------------------ Economía ---------------------------------
  const totalGastado = Number(resumen?.total_gastado ?? 0);
  const avance = avanceGeneral(rubrosConAvance);
  const hayPresupuesto = Number(obra.presupuesto ?? 0) > 0;
  const inversionUsd = totales.gastadoUsd + lote.totalUsd;

  // Lo que falta de lo cotizado: cada rubro y tipo contra lo suyo, y un rubro
  // pasado no compensa a otro —la misma cuenta que "Resta pagar" del Balance—.
  const restaPagar = (cotizaciones ?? [])
    .filter((c) => Number(c.cotizado) > 0)
    .reduce((acc, c) => acc + Math.max(Number(c.cotizado) - Number(c.gastado), 0), 0);

  // -------------------------- Gastos por rubro -----------------------------
  // Sin anulados ni ajustes de saldo, como en el gráfico del Balance: un ajuste
  // mueve plata entre socias, no compra nada para la obra.
  const porRubro = new Map<string, { nombre: string; gastado: number; cotizado: number }>();
  const fila = (id: string | null, nombre: string) => {
    const clave = id ?? "sin-rubro";
    const actual = porRubro.get(clave) ?? { nombre, gastado: 0, cotizado: 0 };
    porRubro.set(clave, actual);
    return actual;
  };
  for (const g of gastos ?? []) {
    if (g.estado === "Anulado" || g.tipo_gasto === "Ajuste de saldo") continue;
    fila(g.rubro_id, g.rubros?.nombre ?? "Sin rubro").gastado += Number(g.monto);
  }
  for (const c of cotizaciones ?? []) {
    if (!(Number(c.cotizado) > 0)) continue;
    fila(c.rubro_id, c.rubro ?? "—").cotizado += Number(c.cotizado);
  }
  const rubros = [...porRubro.values()].sort((a, b) => b.gastado - a.gastado);
  const sumaGastado = rubros.reduce((acc, r) => acc + r.gastado, 0);
  const sumaCotizado = rubros.reduce((acc, r) => acc + r.cotizado, 0);

  // ------------------------- Ingresos por origen ---------------------------
  // Cada uno en su moneda, sin valuar: los dólares que entraron son dólares.
  const ORIGENES = [
    { origen: "Empresa socia", rotulo: "Empresas socias" },
    { origen: "Inversor", rotulo: "Inversores" },
    { origen: "Comprador", rotulo: "Compradores (ventas)" },
  ];
  const porOrigen = ORIGENES.map(({ origen, rotulo }) => {
    const lista = (ingresos ?? []).filter((i) => i.origen === origen);
    return {
      rotulo,
      cantidad: lista.length,
      ars: lista.reduce((acc, i) => acc + (i.moneda === "USD" ? 0 : Number(i.monto)), 0),
      usd: lista.reduce((acc, i) => acc + (i.moneda === "USD" ? Number(i.monto_usd ?? 0) : 0), 0),
    };
  });
  const ingresadoArs = porOrigen.reduce((acc, o) => acc + o.ars, 0);
  const ingresadoUsd = porOrigen.reduce((acc, o) => acc + o.usd, 0);

  // ------------------------------- Socias ----------------------------------
  const balanceSocias = calcularBalanceSocias(
    fichasDeBalance(balance ?? []),
    gastos ?? [],
    (ingresos ?? []).filter((i) => i.origen === "Empresa socia")
  );

  // -------------------------------- Lote -----------------------------------
  const hayLote = lote.pagos.length > 0 || (lote.valorUsd ?? 0) > 0;
  const faltaLote = lote.saldoUsd !== null && lote.saldoUsd > 0.005;

  // ------------------------------ Beneficio --------------------------------
  const beneficio = calcularBeneficio({
    valorVentaM2Usd: obra.valor_venta_m2_usd,
    supVentaM2: superficieVenta(obra),
    objetivoM2Usd: obra.valor_m2_usd,
    supConstruccionM2: superficieConstruccion(obra),
    costoTerrenoUsd: (lote.valorUsd ?? lote.pagadoCompraUsd) + lote.asociadosUsd,
  });

  const hoy = new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());

  const subtitulo = [obra.domicilio ?? obra.ubicacion, obra.estado].filter(Boolean).join(" · ");

  // Cada moneda por su lado y sólo la que tiene algo: si todo entró en
  // dólares, un "$ 0,00" arriba se lee como que no hay plata. Sin nada en
  // ninguna, queda el cero en pesos, que es cómo se lee "no hay".
  const enDosMonedas = (ars: number, usd: number) => {
    const lados = [
      ...(Math.abs(ars) >= 0.005 ? [formatMoney(ars)] : []),
      ...(Math.abs(usd) >= 0.005 ? [formatUSD(usd)] : []),
    ];
    return lados.length > 0 ? lados : [formatMoney(0)];
  };
  const ingresado = enDosMonedas(ingresadoArs, ingresadoUsd);
  const saldos = enDosMonedas(caja.arsSaldo, caja.usdSaldo);

  return (
    <main style={hoja}>
      <style>{IMPRESION}</style>

      <div style={barra} data-no-imprimir>
        <Volver href={`/obras/${obra.slug}`} enBarra>
          Balance
        </Volver>
        <BotonImprimir />
      </div>

      <header style={encabezado}>
        <div>
          <p style={sobretitulo}>Resumen de obra</p>
          <h1 style={titulo}>{obra.nombre}</h1>
          <p style={datos}>
            {subtitulo && `${subtitulo} · `}Al {hoy}
          </p>
        </div>
        <Logo ancho="110px" />
      </header>

      <Seccion titulo="Economía general">
        <div style={grilla}>
          <Dato rotulo="Total gastado" valor={formatMoney(totalGastado)}>
            {totales.gastadoUsd > 0 && `≈ ${formatUSD(totales.gastadoUsd)} al dólar de cada fecha`}
          </Dato>
          <Dato rotulo="Inversión total (obra + lote)" valor={formatUSD(inversionUsd)} />
          <Dato rotulo="Ingresado en la cuenta" valor={ingresado[0]} extra={ingresado[1]} />
          <Dato rotulo="Dinero en cuenta" valor={saldos[0]} extra={saldos[1]} />
          <Dato
            rotulo="Resta pagar de lo cotizado"
            valor={restaPagar > 0 ? formatMoney(restaPagar) : "—"}
          />
          <Dato
            rotulo="Avance físico · presupuesto consumido"
            valor={`${avance}% · ${hayPresupuesto ? `${resumen?.avance_financiero ?? 0}%` : "—"}`}
          />
        </div>
      </Seccion>

      <Seccion titulo="Gastos por rubro">
        {rubros.length === 0 ? (
          <p style={vacio}>Todavía no hay gastos cargados.</p>
        ) : (
          <table style={tabla}>
            <colgroup>
              <col />
              <col style={{ width: "22%" }} />
              <col style={{ width: "22%" }} />
              <col style={{ width: "13%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={thTexto}>Rubro</th>
                <th style={thNum}>Cotizado</th>
                <th style={thNum}>Gastado</th>
                <th style={thNum}>Incidencia</th>
              </tr>
            </thead>
            <tbody>
              {rubros.map((r) => (
                <tr key={r.nombre} className="renglon">
                  <td style={td}>{r.nombre}</td>
                  <td style={tdNum}>{r.cotizado > 0 ? formatMoney(r.cotizado) : "—"}</td>
                  <td style={tdNum}>{r.gastado > 0 ? formatMoney(r.gastado) : "—"}</td>
                  <td style={tdNum}>
                    {sumaGastado > 0 ? `${formatPorcentaje((r.gastado / sumaGastado) * 100)} %` : "—"}
                  </td>
                </tr>
              ))}
              <tr>
                <td style={total}>Total</td>
                <td style={totalNum}>{sumaCotizado > 0 ? formatMoney(sumaCotizado) : "—"}</td>
                <td style={totalNum}>{formatMoney(sumaGastado)}</td>
                <td style={totalNum} />
              </tr>
            </tbody>
          </table>
        )}
      </Seccion>

      <Seccion titulo="Ingresos por origen">
        <table style={tabla}>
          <colgroup>
            <col />
            <col style={{ width: "14%" }} />
            <col style={{ width: "22%" }} />
            <col style={{ width: "22%" }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thTexto}>Origen</th>
              <th style={thNum}>Aportes</th>
              <th style={thNum}>En pesos</th>
              <th style={thNum}>En dólares</th>
            </tr>
          </thead>
          <tbody>
            {porOrigen.map((o) => (
              <tr key={o.rotulo} className="renglon">
                <td style={td}>{o.rotulo}</td>
                <td style={tdNum}>{o.cantidad || "—"}</td>
                <td style={tdNum}>{o.ars ? formatMoney(o.ars) : "—"}</td>
                <td style={tdNum}>{o.usd ? formatUSD(o.usd) : "—"}</td>
              </tr>
            ))}
            <tr>
              <td style={total}>Total</td>
              <td style={totalNum}>{porOrigen.reduce((acc, o) => acc + o.cantidad, 0)}</td>
              <td style={totalNum}>{ingresadoArs ? formatMoney(ingresadoArs) : "—"}</td>
              <td style={totalNum}>{ingresadoUsd ? formatUSD(ingresadoUsd) : "—"}</td>
            </tr>
          </tbody>
        </table>
      </Seccion>

      {hayLote && (
        <Seccion titulo="Lote">
          <div style={grilla}>
            <Dato rotulo="Precio pactado" valor={lote.valorUsd ? formatUSD(lote.valorUsd) : "—"} />
            <Dato rotulo="Pagado de la compra" valor={formatUSD(lote.pagadoCompraUsd)} />
            <Dato
              rotulo="Falta pagar"
              valor={lote.saldoUsd !== null ? formatUSD(Math.max(lote.saldoUsd, 0)) : "—"}
            />
            <Dato rotulo="Gastos de la operación" valor={formatUSD(lote.asociadosUsd)}>
              Escribanía, sellos, comisión y otros
            </Dato>
            <Dato rotulo="Total desembolsado" valor={formatUSD(lote.totalUsd)} />
            {lote.superficieM2 ? (
              <Dato rotulo="Superficie" valor={formatM2(lote.superficieM2)} />
            ) : null}
          </div>

          {lote.socios.length > 0 && (
            <table style={{ ...tabla, marginTop: "12px" }}>
              <colgroup>
                <col />
                <col style={{ width: "22%" }} />
                {faltaLote && <col style={{ width: "22%" }} />}
              </colgroup>
              <thead>
                <tr>
                  <th style={thTexto}>Socia</th>
                  <th style={thNum}>Puso</th>
                  {faltaLote && <th style={thNum}>Le resta pagar</th>}
                </tr>
              </thead>
              <tbody>
                {lote.socios.map((s) => (
                  <tr key={s.empresaId} className="renglon">
                    <td style={td}>{s.empresa}</td>
                    <td style={tdNum}>{s.puestoUsd > 0 ? formatUSD(s.puestoUsd) : "—"}</td>
                    {faltaLote && (
                      <td style={tdNum}>{formatUSD((s.porcentaje / 100) * (lote.saldoUsd ?? 0))}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Seccion>
      )}

      {balanceSocias.socias.length > 0 && (
        <Seccion titulo="Balance entre socias">
          <table style={tabla}>
            <colgroup>
              <col />
              <col style={{ width: "12%" }} />
              {balanceSocias.hayDolares && <col style={{ width: "19%" }} />}
              <col style={{ width: "19%" }} />
              <col style={{ width: "19%" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={thTexto}>Socia</th>
                <th style={thNum}>Particip.</th>
                {balanceSocias.hayDolares && <th style={thNum}>Aporte en dólares</th>}
                <th style={thNum}>Aporte en pesos</th>
                <th style={thNum}>Diferencia</th>
              </tr>
            </thead>
            <tbody>
              {balanceSocias.socias.map((s) => (
                <tr key={s.empresaId} className="renglon">
                  <td style={td}>{s.empresa}</td>
                  <td style={tdNum}>{s.porcentaje}%</td>
                  {balanceSocias.hayDolares && <td style={tdNum}>{formatUSD(s.usd)}</td>}
                  <td style={tdNum}>{formatMoney(s.ars)}</td>
                  <td style={tdNum}>
                    {balanceSocias.hayDolares && <div>{conSigno(s.diferenciaUsd, formatUSD)}</div>}
                    <div>{conSigno(s.diferenciaArs, formatMoney)}</div>
                  </td>
                </tr>
              ))}
              <tr>
                <td style={total} colSpan={2}>
                  Total
                </td>
                {balanceSocias.hayDolares && (
                  <td style={totalNum}>{formatUSD(balanceSocias.totalUsd)}</td>
                )}
                <td style={totalNum}>{formatMoney(balanceSocias.totalArs)}</td>
                <td style={totalNum} />
              </tr>
            </tbody>
          </table>
          <p style={nota}>
            La diferencia es lo que cada socia puso de más (+) o de menos (−) respecto de lo
            que le toca por su participación, en cada moneda por separado. El lote va aparte.
          </p>
        </Seccion>
      )}

      <Seccion titulo="Beneficio estimado">
        {beneficio ? (
          <>
            <div style={grilla}>
              <Dato rotulo="Venta estimada" valor={formatUSD(beneficio.ventaUsd)} />
              <Dato rotulo="Costo total (obra + terreno)" valor={formatUSD(beneficio.costoTotalUsd)} />
              <Dato
                rotulo="Beneficio · margen"
                valor={`${formatUSD(beneficio.beneficioUsd)} · ${beneficio.margen}%`}
              />
            </div>
            <p style={nota}>
              Con el plan: el valor de venta por m² cargado en la obra y el costo objetivo por
              m², no con lo que se lleva gastado.
            </p>
          </>
        ) : (
          <p style={vacio}>
            Falta cargar en la obra el valor de venta y el objetivo de costo por m², o las
            superficies.
          </p>
        )}
      </Seccion>

      <p style={pie}>Generado desde Gestión de desarrollo el {hoy}.</p>
    </main>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section style={seccion} className="seccion">
      <h2 style={tituloSeccion} className="titulo-seccion">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

/** Un número con su rótulo, y abajo una línea gris si hace falta aclararlo. */
function Dato({
  rotulo,
  valor,
  extra,
  children,
}: {
  rotulo: string;
  valor: string;
  /** Un segundo número del mismo peso: los dólares al lado de los pesos. */
  extra?: string;
  children?: ReactNode;
}) {
  return (
    <div style={dato}>
      <p style={rotuloDato}>{rotulo}</p>
      <p style={valorDato}>{valor}</p>
      {extra && <p style={valorDato}>{extra}</p>}
      {children && <p style={aclaracion}>{children}</p>}
    </div>
  );
}

/** Con signo: impreso en blanco y negro, el color no alcanza. */
function conSigno(valor: number, formato: (n: number) => string) {
  if (Math.abs(valor) < 0.005) return formato(0);
  return `${valor > 0 ? "+" : ""}${formato(valor)}`;
}

function formatPorcentaje(n: number) {
  return new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
}

/**
 * En papel: A4 con márgenes de imprenta, cada sección y cada renglón enteros
 * en su hoja y el título pegado a lo suyo.
 */
const IMPRESION = `
@page { size: A4; margin: 14mm 12mm; }
@media print {
  body { background: #ffffff !important; }
  .renglon, .seccion { break-inside: avoid; }
  .titulo-seccion { break-after: avoid; }
  thead { display: table-header-group; }
}
`;

const hoja = {
  maxWidth: "860px",
  margin: "0 auto",
  padding: "28px 24px 48px",
  background: "#ffffff",
  color: "#1C2026",
  fontSize: "12px",
};

const barra = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: "24px",
};

const encabezado = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: "16px",
  borderBottom: "2px solid #1C2026",
  paddingBottom: "12px",
  marginBottom: "22px",
};

const sobretitulo = {
  fontSize: "11px",
  letterSpacing: "0.12em",
  textTransform: "uppercase" as const,
  color: "#5B6470",
  margin: 0,
};

const titulo = { fontSize: "24px", fontWeight: 700, margin: "4px 0 2px" };

const datos = { fontSize: "13px", color: "#4A525D", margin: 0 };

const seccion = { marginBottom: "24px" };

const tituloSeccion = {
  fontSize: "15px",
  fontWeight: 700,
  margin: "0 0 10px",
  paddingBottom: "4px",
  borderBottom: "1px solid #D9DDE3",
};

// Tres por fila, sin cajas: en papel una grilla de números limpia se lee
// mejor que tarjetas con sombra.
const grilla = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "14px 20px",
};

const dato = { minWidth: 0 };

const rotuloDato = {
  fontSize: "10px",
  fontWeight: 600,
  textTransform: "uppercase" as const,
  letterSpacing: "0.04em",
  color: "#5B6470",
  margin: 0,
};

const valorDato = {
  fontSize: "16px",
  fontWeight: 600,
  margin: "4px 0 0",
  overflowWrap: "break-word" as const,
};

const aclaracion = { fontSize: "11px", color: "#5B6470", margin: "2px 0 0" };

const tabla = { width: "100%", borderCollapse: "collapse" as const, tableLayout: "fixed" as const };

const RELLENO = "7px 8px";

const th = {
  fontSize: "10px",
  fontWeight: 600,
  textTransform: "uppercase" as const,
  letterSpacing: "0.04em",
  color: "#5B6470",
  padding: RELLENO,
  borderBottom: "1px solid #C4CAD2",
  whiteSpace: "nowrap" as const,
};

const thTexto = { ...th, textAlign: "left" as const };

const thNum = { ...th, textAlign: "right" as const };

const td = { padding: RELLENO, borderBottom: "1px solid #E3E6EA", verticalAlign: "top" as const };

const tdNum = { ...td, textAlign: "right" as const, whiteSpace: "nowrap" as const };

const total = {
  padding: RELLENO,
  fontWeight: 700,
  borderTop: "2px solid #1C2026",
};

const totalNum = { ...total, textAlign: "right" as const, whiteSpace: "nowrap" as const };

const nota = { fontSize: "11px", color: "#5B6470", margin: "8px 0 0", lineHeight: 1.5 };

const vacio = { color: "#5B6470", margin: 0 };

const pie = {
  fontSize: "10px",
  color: "#8B939E",
  borderTop: "1px solid #E3E6EA",
  paddingTop: "8px",
  marginTop: "8px",
};
