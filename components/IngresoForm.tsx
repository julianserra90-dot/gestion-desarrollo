"use client";

import Link from "next/link";
import { useState } from "react";
import DetallePredefinido from "@/components/DetallePredefinido";
import InputMonto from "@/components/InputMonto";
import * as ui from "@/components/ui";
import { formatDate, formatMoney, formatUSD } from "@/lib/format";

type Socio = { empresa_id: string; nombre: string; porcentaje: number };

/** Una ficha de la agenda: quien no es socia aporta desde una de éstas. */
type Inversor = { id: string; tipo: string; nombreCompleto: string };

const DE_SOCIA = "Empresa socia";
const ORIGENES = [DE_SOCIA, "Inversor", "Comprador"];

/**
 * Valor del desplegable de empresa cuando ponen todas a la vez. Se guarda un
 * ingreso por socia (el balance cuenta aportes por empresa), pero se carga una
 * sola vez: cuando la obra pide plata, la suelen poner todas el mismo día.
 */
export const TODAS_LAS_SOCIAS = "todas";

/** Cuánto va a poner cada socia: igual para todas, o lo que se escribió. */
function repartirEntreSocias(
  socios: Socio[],
  total: number,
  diferentes: boolean,
  porSocia: Record<string, string>
) {
  if (diferentes) {
    return socios.map((s) => ({ ...s, monto: Number(porSocia[s.empresa_id]) || 0 }));
  }
  const parte = socios.length ? total / socios.length : 0;
  return socios.map((s) => ({ ...s, monto: parte }));
}

export type IngresoExistente = {
  id: string;
  fecha: string;
  origen: string;
  empresa_id: string | null;
  aportante: string | null;
  inversor_id: string | null;
  concepto: string;
  monto: number;
  moneda: string;
  monto_usd: number | null;
  observaciones: string | null;
  comprobante_drive_id: string | null;
  comprobante_nombre: string | null;
};

/**
 * El cobro de una cuota de un comprador o inversor: su ficha, y —si tiene
 * plan— la cuota más vieja que falta pagar, con lo pendiente.
 */
export type CobroDeFicha = {
  inversorId: string;
  origen: string;
  moneda: string | null;
  monto: number | null;
  detalle: string | null;
};

/** La cuota de la agenda que este ingreso viene a cumplir, si es el caso. */
export type CuotaPrevista = {
  id: string;
  empresaId: string;
  fechaPrevista: string;
  detalle: string;
  monto: number;
  moneda: string;
};

export default function IngresoForm({
  action,
  obraId,
  slug,
  socios,
  inversores,
  saldosCaja,
  error,
  ingreso,
  previsto,
  cobro,
  cotizacion,
  detallesPredefinidos = [],
  textoBoton = "Guardar ingreso",
}: {
  action: (formData: FormData) => void;
  obraId: string;
  slug: string;
  socios: Socio[];
  /** La agenda de la obra, para elegir quién aporta en vez de escribirlo. */
  inversores: Inversor[];
  /** Los dos lados de la cuenta, para mostrar cómo queda después del ingreso. */
  saldosCaja: { ars: number; usd: number };
  error?: string;
  /** Si viene, el formulario edita ese ingreso en vez de crear uno nuevo. */
  ingreso?: IngresoExistente;
  /** Si viene, el ingreso nuevo cumple esa cuota: todo llega precargado. */
  previsto?: CuotaPrevista;
  /** Si viene, el ingreso nuevo es el cobro de esa ficha: llega precargado. */
  cobro?: CobroDeFicha;
  /** Dólar blue de hoy, sólo para la vista previa de la conversión. */
  cotizacion?: number | null;
  /** El catálogo de detalles de ingreso, para elegir uno en vez de escribirlo. */
  detallesPredefinidos?: string[];
  textoBoton?: string;
}) {
  // Al editar se muestra el número tal como se cargó: si el ingreso se ingresó
  // en dólares, se ve en dólares, no su equivalente en pesos. Al cumplir una
  // cuota prevista se arranca con lo previsto, que casi siempre es lo que
  // entró.
  const [monto, setMonto] = useState(
    ingreso
      ? String(ingreso.moneda === "USD" ? (ingreso.monto_usd ?? "") : ingreso.monto)
      : previsto
        ? String(previsto.monto)
        : cobro?.monto
          ? String(cobro.monto)
          : ""
  );
  const [moneda, setMoneda] = useState(ingreso?.moneda ?? previsto?.moneda ?? cobro?.moneda ?? "ARS");
  const [origen, setOrigen] = useState(ingreso?.origen ?? cobro?.origen ?? DE_SOCIA);
  const [empresaId, setEmpresaId] = useState(
    ingreso?.empresa_id ?? previsto?.empresaId ?? ""
  );
  const [inversorId, setInversorId] = useState(ingreso?.inversor_id ?? cobro?.inversorId ?? "");
  const [reemplazar, setReemplazar] = useState(false);
  const [montosDiferentes, setMontosDiferentes] = useState(false);
  const [montoPorSocia, setMontoPorSocia] = useState<Record<string, string>>({});

  // Con "todas" y montos distintos, el total sale de sumar lo de cada una;
  // el campo Monto general no se muestra. Sólo al crear: un ingreso ya
  // guardado es de una sola empresa.
  const sonTodas = !ingreso && empresaId === TODAS_LAS_SOCIAS;
  const porSocia = repartirEntreSocias(
    socios,
    Number(monto) || 0,
    sonTodas && montosDiferentes,
    montoPorSocia
  );
  const ingresado =
    sonTodas && montosDiferentes
      ? porSocia.reduce((acc, s) => acc + s.monto, 0)
      : Number(monto) || 0;

  // La caja se lleva en pesos, igual que el resto de la obra.
  const total =
    moneda === "USD" ? (cotizacion ? ingresado * cotizacion : 0) : ingresado;

  const esDeSocia = origen === DE_SOCIA;
  const esUsd = moneda === "USD";

  // La agenda ofrece sólo los del origen elegido: un ingreso de un inversor no
  // puede colgar de la ficha de un comprador. Al cambiar el origen, lo que
  // estaba elegido deja de valer, así que el desplegable vuelve a vacío en vez
  // de mostrar un nombre que ya no está en la lista.
  const deLaAgenda = inversores.filter((i) => i.tipo === origen);
  const elegido = deLaAgenda.some((i) => i.id === inversorId) ? inversorId : "";

  // Al editar, el monto viejo ya está contado en el saldo de su lado: se
  // descuenta para que la vista previa no lo sume dos veces.
  const antesArs =
    saldosCaja.ars -
    (ingreso && ingreso.moneda !== "USD" ? Number(ingreso.monto) : 0);
  const antesUsd =
    saldosCaja.usd -
    (ingreso && ingreso.moneda === "USD" ? Number(ingreso.monto_usd ?? 0) : 0);

  const nombreEmpresa = socios.find((s) => s.empresa_id === empresaId)?.nombre;

  return (
    <form action={action} style={layout}>
      <input type="hidden" name="obra_id" value={obraId} />
      <input type="hidden" name="slug" value={slug} />
      {ingreso && <input type="hidden" name="ingreso_id" value={ingreso.id} />}
      {previsto && <input type="hidden" name="previsto_id" value={previsto.id} />}

      <div>
        {error && <p style={errorBox}>{error}</p>}

        {/* Lo que se está cumpliendo, para no perder de vista que este
            ingreso va a quedar enganchado a esa cuota de la agenda. */}
        {previsto && (
          <p style={avisoPrevisto}>
            Cumple <strong>{previsto.detalle}</strong>, prevista para el{" "}
            {formatDate(previsto.fechaPrevista)}. Si entró otro monto, corregilo
            acá: la agenda muestra lo que entró de verdad.
          </p>
        )}

        <div style={ui.panel}>
          <div style={grid}>
            <label style={field}>
              <span style={labelCampo}>Fecha</span>
              <input
                type="date"
                name="fecha"
                defaultValue={ingreso?.fecha ?? previsto?.fechaPrevista ?? ""}
                required
                style={ui.input}
              />
            </label>

            <label style={field}>
              <span style={labelCampo}>De dónde viene</span>
              <select
                name="origen"
                value={origen}
                onChange={(e) => setOrigen(e.target.value)}
                style={ui.input}
              >
                {ORIGENES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>

            {esDeSocia ? (
              <label style={field}>
                <span style={labelCampo}>Empresa que aporta</span>
                <select
                  name="empresa_id"
                  value={empresaId}
                  onChange={(e) => setEmpresaId(e.target.value)}
                  required
                  style={ui.input}
                >
                  <option value="">Seleccionar empresa</option>
                  {socios.map((socio) => (
                    <option key={socio.empresa_id} value={socio.empresa_id}>
                      {socio.nombre}
                    </option>
                  ))}
                  {/* Sólo al crear y con más de una socia: un ingreso ya
                      guardado es de una empresa, y con una sola no hay
                      entre quiénes repartir. */}
                  {!ingreso && socios.length > 1 && (
                    <option value={TODAS_LAS_SOCIAS}>
                      {socios.length === 2 ? "Ambas empresas" : "Todas las socias"}
                    </option>
                  )}
                </select>
                {sonTodas ? (
                  <label style={casilla}>
                    <input
                      type="checkbox"
                      name="montos_diferentes"
                      checked={montosDiferentes}
                      onChange={(e) => setMontosDiferentes(e.target.checked)}
                    />
                    Aportan montos diferentes
                  </label>
                ) : (
                  <span style={ayudaCampo}>
                    Cuenta como aporte suyo en el balance de la obra.
                  </span>
                )}
              </label>
            ) : (
              <label style={field}>
                <span style={labelCampo}>
                  Quién aporta
                </span>
                <select
                  name="inversor_id"
                  value={elegido}
                  onChange={(e) => setInversorId(e.target.value)}
                  required
                  style={ui.input}
                  disabled={deLaAgenda.length === 0}
                >
                  <option value="">
                    Seleccionar {origen === "Inversor" ? "inversor" : "comprador"}
                  </option>
                  {deLaAgenda.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.nombreCompleto}
                    </option>
                  ))}
                </select>
                {/* La agenda vacía no es un error del formulario: falta darlo
                    de alta, y desde acá no se puede sin perder lo cargado. */}
                <span style={ayudaCampo}>
                  {deLaAgenda.length === 0 ? (
                    <>
                      Todavía no hay ninguno cargado.{" "}
                      <Link
                        href={`/obras/${slug}/inversores/nuevo`}
                        style={enlaceChico}
                      >
                        Cargalo en Inversores y compradores
                      </Link>{" "}
                      y volvé.
                    </>
                  ) : (
                    "El aporte le baja el saldo que le falta poner."
                  )}
                </span>
              </label>
            )}

            <div style={fieldAncho}>
              <DetallePredefinido
                catalogo={detallesPredefinidos}
                defaultValue={ingreso?.concepto ?? previsto?.detalle ?? cobro?.detalle ?? ""}
                placeholder={
                  esDeSocia
                    ? "Ej: Fondos para cubrir gastos de agosto"
                    : origen === "Comprador"
                      ? "Ej: Seña departamento 3B"
                      : "Ej: Aporte de capital para la obra"
                }
                required
              />
            </div>

            {sonTodas && montosDiferentes ? (
              <div style={fieldAncho}>
                <span style={labelCampo}>Monto que aporta cada una</span>
                <div style={gridSocias}>
                  {socios.map((socio) => (
                    <label key={socio.empresa_id} style={field}>
                      <span style={ayudaCampo}>{socio.nombre}</span>
                      <InputMonto
                        name={`monto_socia_${socio.empresa_id}`}
                        value={montoPorSocia[socio.empresa_id] ?? ""}
                        onChange={(limpio) =>
                          setMontoPorSocia((prev) => ({
                            ...prev,
                            [socio.empresa_id]: limpio,
                          }))
                        }
                        required
                        style={ui.input}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <label style={field}>
                <span style={labelCampo}>
                  {sonTodas ? "Monto total" : "Monto"}
                </span>
                <InputMonto
                  name="monto"
                  value={monto}
                  onChange={setMonto}
                  required
                  style={ui.input}
                />
                {sonTodas && (
                  <span style={ayudaCampo}>
                    Se divide en partes iguales entre las {socios.length} socias.
                  </span>
                )}
              </label>
            )}

            <label style={field}>
              <span style={labelCampo}>Moneda</span>
              <select
                name="moneda"
                value={moneda}
                onChange={(e) => setMoneda(e.target.value)}
                style={ui.input}
              >
                <option value="ARS">ARS</option>
                <option value="USD">USD</option>
              </select>
              {moneda === "USD" && (
                <span style={ayudaCampo}>
                  {cotizacion
                    ? `Se guarda también en pesos al dólar de la fecha del ingreso (hoy ≈ ${formatMoney(cotizacion)}).`
                    : "Se guarda también en pesos al dólar de la fecha del ingreso."}
                </span>
              )}
            </label>

            <div style={fieldAncho}>
              <span style={labelCampo}>Comprobante</span>

              {ingreso?.comprobante_drive_id && !reemplazar ? (
                <div style={comprobanteActual}>
                  <span style={{ flex: 1 }}>
                    {ingreso.comprobante_nombre ?? "Comprobante cargado"}
                  </span>

                  <a
                    href={`/ver/${ingreso.comprobante_drive_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={enlaceChico}
                  >
                    Ver
                  </a>

                  <button
                    type="button"
                    onClick={() => setReemplazar(true)}
                    style={ui.secondaryButton}
                  >
                    Reemplazar
                  </button>

                  <label style={quitarLabel}>
                    <input type="checkbox" name="quitar_comprobante" />
                    Quitar
                  </label>
                </div>
              ) : (
                <>
                  <input type="file" name="comprobante" style={ui.input} />
                  {ingreso?.comprobante_drive_id && (
                    <span style={ayudaCampo}>
                      Al guardar reemplaza el comprobante anterior.
                    </span>
                  )}
                </>
              )}
            </div>

            <label style={fieldAncho}>
              <span style={labelCampo}>Observaciones</span>
              <textarea
                name="observaciones"
                defaultValue={ingreso?.observaciones ?? ""}
                placeholder="Opcional"
                style={textarea}
              />
            </label>
          </div>
        </div>

        <div style={acciones}>
          <Link href={`/obras/${slug}/ingresos`} style={ui.secondaryButton}>
            Cancelar
          </Link>

          <button type="submit" style={ui.button}>
            {textoBoton}
          </button>
        </div>
      </div>

      <aside style={resumen}>
        <p style={ui.eyebrow}>Cálculo automático</p>
        <h3 style={tituloResumen}>Efecto del ingreso</h3>

        {/* Un aporte en dólares queda en dólares: entra al lado en dólares de
            la cuenta y sale de ahí cuando se vendan. */}
        <div style={filaDesglose}>
          <span>{esUsd ? "Dólares" : "Pesos"} en cuenta antes</span>
          <span>{esUsd ? formatUSD(antesUsd) : formatMoney(antesArs)}</span>
        </div>

        <div style={filaDesglose}>
          <span>Este ingreso</span>
          <span>+ {esUsd ? formatUSD(ingresado) : formatMoney(ingresado)}</span>
        </div>

        <div style={filaTotal}>
          <span>Quedan en cuenta</span>
          <strong>
            {esUsd
              ? formatUSD(antesUsd + ingresado)
              : formatMoney(antesArs + ingresado)}
          </strong>
        </div>

        {esUsd && (
          <div style={{ ...filaDesglose, paddingTop: "14px" }}>
            <span>El otro lado queda igual</span>
            <span>{formatMoney(antesArs)}</span>
          </div>
        )}

        <div style={caja}>
          <p style={tituloCaja}>En el balance entre socias</p>

          {esDeSocia && sonTodas ? (
            // Se guarda un ingreso por socia: acá se ve cuánto le queda
            // anotado a cada una antes de confirmar.
            <div style={{ fontSize: "14px", lineHeight: 1.6 }}>
              {porSocia.map((s) => (
                <div key={s.empresa_id} style={filaSocia}>
                  <span>{s.nombre}</span>
                  <strong>{esUsd ? formatUSD(s.monto) : formatMoney(s.monto)}</strong>
                </div>
              ))}
              <p style={{ margin: "10px 0 0", color: "#5B6470" }}>
                Se carga un ingreso por empresa y cada uno suma a lo que ya puso.
              </p>
            </div>
          ) : esDeSocia ? (
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6 }}>
              {empresaId ? (
                <>
                  Suma <strong>{formatMoney(total)}</strong> a lo que ya puso{" "}
                  <strong>{nombreEmpresa}</strong>, igual que si hubiera pagado
                  gastos por ese monto.
                </>
              ) : (
                "Elegí la empresa que aporta para ver el efecto."
              )}
            </p>
          ) : (
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6 }}>
              Baja en <strong>{formatMoney(total)}</strong> el gasto que se
              reparten las socias. No cuenta como aporte de ninguna.
            </p>
          )}
        </div>

        {/* Sólo la aclaración del dólar: que un aporte en pesos quede
            disponible para gastar no hace falta explicarlo. */}
        {esUsd && (
          <p style={{ ...ui.note, marginTop: "20px", marginBottom: 0 }}>
            Los dólares quedan como dólares hasta que se usen. Para el balance
            cuentan por {formatMoney(total)}, su valor al blue de la fecha del
            aporte. Si después se venden mejor, esa diferencia le rinde a la
            obra.
          </p>
        )}
      </aside>
    </form>
  );
}

const layout = {
  display: "grid",
  gridTemplateColumns: "1fr 360px",
  gap: "24px",
  alignItems: "start",
};

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "20px",
};

// `alignContent: start` mantiene los campos alineados: sin eso, una celda con
// ayuda debajo estira a su vecina y el input de al lado queda flotando a media
// altura en vez de arrancar en la misma línea.
const field = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};

const fieldAncho = {
  ...field,
  gridColumn: "1 / -1",
};

const labelCampo = {
  fontSize: "13px",
  color: "#4A525D",
};

const gridSocias = {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "20px",
};

const casilla = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  color: "#4A525D",
  cursor: "pointer",
};

const filaSocia = {
  display: "flex",
  justifyContent: "space-between",
  paddingTop: "4px",
};

const ayudaCampo = {
  fontSize: "13px",
  color: "#8B939E",
};

const textarea = {
  ...ui.input,
  minHeight: "90px",
  resize: "vertical" as const,
};

const acciones = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  marginTop: "24px",
};

const resumen = {
  border: "1px solid #E3E6EA",
  padding: "24px",
  position: "sticky" as const,
  top: "24px",
};

const tituloResumen = {
  fontSize: "20px",
  fontWeight: 400,
  margin: "12px 0 20px",
};

const filaDesglose = {
  display: "flex",
  justifyContent: "space-between",
  fontSize: "14px",
  color: "#5B6470",
  paddingTop: "8px",
};

const filaTotal = {
  display: "flex",
  justifyContent: "space-between",
  borderTop: "1px solid #E3E6EA",
  paddingTop: "14px",
  marginTop: "10px",
};

const comprobanteActual = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  border: "1px solid #D9DDE3",
  padding: "10px 12px",
  fontSize: "14px",
  flexWrap: "wrap" as const,
};

const enlaceChico = {
  color: "#1C2026",
  fontSize: "14px",
};

const quitarLabel = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "14px",
  color: "#4A525D",
  cursor: "pointer",
};

const caja = {
  border: "1px solid #1C2026",
  padding: "16px",
  marginTop: "20px",
};

const tituloCaja = {
  fontSize: "12px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  color: "#4A525D",
  margin: "0 0 10px",
};

const errorBox = {
  border: "1px solid #1C2026",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};

const avisoPrevisto = {
  border: "1px solid #E3E6EA",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
  color: "#4A525D",
  lineHeight: 1.6,
};
