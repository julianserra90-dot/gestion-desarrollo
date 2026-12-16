"use client";

import Link from "next/link";
import InputMonto from "@/components/InputMonto";
import PlanDePagoEditor from "@/components/PlanDePagoEditor";
import { useState } from "react";
import * as ui from "@/components/ui";
import { formatM2, formatMoney, formatUSD } from "@/lib/format";
import { errorDelTramo, totalesDelPlan, type Tramo } from "@/lib/plan-de-pago";
import type { UnidadParaElegir } from "@/lib/unidades-funcionales";

const TIPOS = ["Inversor", "Comprador"];

export type InversorExistente = {
  id: string;
  tipo: string;
  nombre: string;
  apellido: string | null;
  comprometido_ars: number;
  comprometido_usd: number;
  observaciones: string | null;
};

export default function InversorForm({
  action,
  obraId,
  slug,
  error,
  inversor,
  aportado,
  unidades = [],
  plan = { tramos: [], disponible: false },
  textoBoton = "Guardar ficha",
}: {
  action: (formData: FormData) => void;
  obraId: string;
  slug: string;
  error?: string;
  /** Si viene, el formulario corrige esa ficha en vez de crear una nueva. */
  inversor?: InversorExistente;
  /** Lo que ya puso, para mostrar en el acto cuánto le quedaría faltando. */
  aportado: { ars: number; usd: number };
  /** Las que se le pueden marcar: las libres y las que ya son suyas. */
  unidades?: UnidadParaElegir[];
  /** Su plan de pago. Sin `disponible` (falta la migración) no se muestra. */
  plan?: { tramos: Tramo[]; disponible: boolean };
  textoBoton?: string;
}) {
  const [tramos, setTramos] = useState(plan.tramos);
  const totalesPlan = totalesDelPlan(tramos);
  const conPlan = tramos.length > 0;
  const [elegidas, setElegidas] = useState(() => new Set(unidades.filter((u) => u.suya).map((u) => u.clave)));
  // Sin un monto en dólares cargado, el compromiso es lo que valen sus
  // unidades: se va sumando al marcarlas, hasta que se escriba otro.
  const [usdSolo, setUsdSolo] = useState(!inversor || inversor.comprometido_usd === 0);
  const [tipo, setTipo] = useState(inversor?.tipo ?? "Inversor");
  const [ars, setArs] = useState(
    inversor ? String(inversor.comprometido_ars) : ""
  );
  const [usd, setUsd] = useState(
    inversor ? String(inversor.comprometido_usd) : ""
  );

  const marcar = (clave: string) => {
    const nuevas = new Set(elegidas);
    if (nuevas.has(clave)) nuevas.delete(clave);
    else nuevas.add(clave);
    setElegidas(nuevas);
    if (usdSolo && !conPlan) {
      const total = unidades.filter((u) => nuevas.has(u.clave)).reduce((t, u) => t + (u.precio ?? 0), 0);
      setUsd(total > 0 ? String(Math.round(total * 100) / 100) : "");
    }
  };

  // Con plan, lo comprometido es lo que suma el plan, a valores de la firma.
  const arsMostrado = conPlan ? String(totalesPlan.ars) : ars;
  const usdMostrado = conPlan ? String(totalesPlan.usd) : usd;
  const comprometidoArs = Number(arsMostrado) || 0;
  const comprometidoUsd = Number(usdMostrado) || 0;
  const valorDeSusUnidades = unidades
    .filter((u) => elegidas.has(u.clave))
    .reduce((t, u) => t + (u.precio ?? 0), 0);

  // Poner de más no deja una deuda negativa: queda saldado.
  const restaArs = Math.max(0, comprometidoArs - aportado.ars);
  const restaUsd = Math.max(0, comprometidoUsd - aportado.usd);

  const sinCompromiso = comprometidoArs === 0 && comprometidoUsd === 0;

  return (
    <form action={action} style={layout}>
      <input type="hidden" name="obra_id" value={obraId} />
      <input type="hidden" name="slug" value={slug} />
      {inversor && (
        <input type="hidden" name="inversor_id" value={inversor.id} />
      )}

      <div>
        {error && <p style={errorBox}>{error}</p>}

        <div style={ui.panel}>
          <div style={grid}>
            <label style={field}>
              <span style={labelCampo}>Qué es</span>
              <select
                name="tipo"
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                style={ui.input}
              >
                {TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <div style={field} />

            <label style={field}>
              <span style={labelCampo}>Nombre</span>
              <input
                type="text"
                name="nombre"
                defaultValue={inversor?.nombre ?? ""}
                placeholder={tipo === "Inversor" ? "Ej: Juan" : "Ej: Familia García"}
                required
                style={ui.input}
              />
            </label>

            <label style={field}>
              <span style={labelCampo}>
                Apellido <span style={opcional}>opcional</span>
              </span>
              <input
                type="text"
                name="apellido"
                defaultValue={inversor?.apellido ?? ""}
                placeholder="Ej: Pérez"
                style={ui.input}
              />
            </label>

            {unidades.length > 0 && (
              <div style={fieldAncho}>
                <span style={labelCampo}>
                  Unidades <span style={opcional}>opcional</span>
                </span>
                {/* Va siempre, aunque no se marque ninguna: dice que la lista
                    se mostró, y que desmarcar todas es sacárselas. */}
                <input type="hidden" name="con_unidades" value="1" />
                {[...elegidas].map((clave) => (
                  <input key={clave} type="hidden" name="unidades" value={clave} />
                ))}
                {/* Un desplegable y las elegidas al lado, para sacarlas con la
                    cruz (pedido del usuario, 14/12/2026: "más prolijo"). */}
                <div style={listaDeUnidades}>
                  {unidades
                    .filter((u) => elegidas.has(u.clave))
                    .map((u) => (
                      <span key={u.clave} style={unidadElegida}>
                        <strong>{u.rotulo}</strong>
                        <span style={{ opacity: 0.7 }}>{formatM2(u.venta)}</span>
                        <button
                          type="button"
                          onClick={() => marcar(u.clave)}
                          aria-label={`Sacar ${u.rotulo}`}
                          style={sacarUnidad}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  {unidades.some((u) => !elegidas.has(u.clave)) && (
                    <select
                      value=""
                      onChange={(e) => e.target.value && marcar(e.target.value)}
                      aria-label="Agregar unidad"
                      style={{ ...ui.input, width: "auto", minWidth: "220px" }}
                    >
                      <option value="">Agregar unidad…</option>
                      {unidades
                        .filter((u) => !elegidas.has(u.clave))
                        .map((u) => (
                          <option key={u.clave} value={u.clave}>
                            {u.rotulo} · {formatM2(u.venta)}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              </div>
            )}

            {plan.disponible && (
              <div style={fieldAncho}>
                <span style={labelCampo}>
                  Plan de pago <span style={opcional}>opcional</span>
                </span>
                <input type="hidden" name="con_plan" value="1" />
                <input
                  type="hidden"
                  name="plan"
                  value={JSON.stringify(tramos.filter((t) => t.monto > 0 && !errorDelTramo(t)))}
                />
                <PlanDePagoEditor
                  tramos={tramos}
                  alCambiar={setTramos}
                  sugerirUsd={valorDeSusUnidades - totalesPlan.usd}
                />
              </div>
            )}

            {/* Los dos montos y no uno con su moneda: se puede firmar por las
                dos cosas a la vez, y cada lado se sigue por su cuenta. */}
            <label style={field}>
              <span style={labelCampo}>
                Comprometido en pesos <span style={opcional}>opcional</span>
              </span>
              <InputMonto
                name="comprometido_ars"
                value={arsMostrado}
                onChange={setArs}
                readOnly={conPlan}
                style={conPlan ? soloLectura : ui.input}
              />
            </label>

            <label style={field}>
              <span style={labelCampo}>
                Comprometido en dólares <span style={opcional}>opcional</span>
              </span>
              <InputMonto
                name="comprometido_usd"
                value={usdMostrado}
                readOnly={conPlan}
                onChange={(v) => {
                  setUsd(v);
                  setUsdSolo(false);
                }}
                style={conPlan ? soloLectura : ui.input}
              />
              <span style={ayudaCampo}>
                Los dos lados no se mezclan: aportar pesos no baja lo que se
                debe en dólares.
              </span>
            </label>

            <div style={fieldAncho}>
              <span style={labelCampo}>
                Observaciones <span style={opcional}>opcional</span>
              </span>
              <textarea
                name="observaciones"
                defaultValue={inversor?.observaciones ?? ""}
                placeholder="Ej: firmó boleto el 3/8, paga en 12 cuotas"
                style={textarea}
              />
            </div>
          </div>

          <div style={acciones}>
            <Link href={`/obras/${slug}/inversores`} style={ui.secondaryButton}>
              Cancelar
            </Link>
            <button type="submit" style={ui.button}>
              {textoBoton}
            </button>
          </div>
        </div>
      </div>

      <aside style={resumen}>
        <p style={ui.eyebrow}>Cálculo automático</p>
        <h3 style={tituloResumen}>Cuánto falta</h3>

        {sinCompromiso ? (
          <p style={ui.note}>
            Sin monto comprometido no hay saldo que seguir. La ficha sirve igual
            para juntar los aportes en un solo lugar.
          </p>
        ) : (
          <>
            {comprometidoArs > 0 && (
              <div style={caja}>
                <p style={tituloCaja}>En pesos</p>
                <div style={filaDesglose}>
                  <span>Comprometido</span>
                  <span>{formatMoney(comprometidoArs)}</span>
                </div>
                <div style={filaDesglose}>
                  <span>Ya puso</span>
                  <span>{formatMoney(aportado.ars)}</span>
                </div>
                <div style={filaTotal}>
                  <strong>Resta poner</strong>
                  <strong style={{ color: restaArs > 0 ? ui.ROJO : ui.VERDE }}>
                    {formatMoney(restaArs)}
                  </strong>
                </div>
              </div>
            )}

            {comprometidoUsd > 0 && (
              <div style={caja}>
                <p style={tituloCaja}>En dólares</p>
                <div style={filaDesglose}>
                  <span>Comprometido</span>
                  <span>{formatUSD(comprometidoUsd)}</span>
                </div>
                <div style={filaDesglose}>
                  <span>Ya puso</span>
                  <span>{formatUSD(aportado.usd)}</span>
                </div>
                <div style={filaTotal}>
                  <strong>Resta poner</strong>
                  <strong style={{ color: restaUsd > 0 ? ui.ROJO : ui.VERDE }}>
                    {formatUSD(restaUsd)}
                  </strong>
                </div>
              </div>
            )}
          </>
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

const field = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};

const fieldAncho = {
  ...field,
  gridColumn: "1 / -1",
};

const soloLectura = { ...ui.input, background: "#f6f6f4", color: "#4A525D" };

const listaDeUnidades = {
  display: "flex",
  flexWrap: "wrap" as const,
  alignItems: "center",
  gap: "8px",
};

const unidadElegida = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "44px",
  boxSizing: "border-box" as const,
  padding: "0 6px 0 14px",
  borderRadius: "8px",
  background: "#1C2026",
  color: "#ffffff",
  fontSize: "14px",
};

const sacarUnidad = {
  width: "26px",
  height: "26px",
  border: "none",
  borderRadius: "6px",
  background: "transparent",
  color: "#ffffff",
  fontSize: "18px",
  lineHeight: 1,
  cursor: "pointer",
};

const labelCampo = {
  fontSize: "13px",
  color: "#4A525D",
};

const ayudaCampo = {
  fontSize: "13px",
  color: "#8B939E",
};

const opcional = {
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
