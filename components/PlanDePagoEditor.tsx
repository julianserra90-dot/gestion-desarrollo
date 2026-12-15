"use client";

import { useState } from "react";
import InputMonto from "@/components/InputMonto";
import * as ui from "@/components/ui";
import { formatMoney, formatUSD } from "@/lib/format";
import {
  CADENCIAS,
  errorDelTramo,
  mesActual,
  nombreDelMes,
  sumarMeses,
  type Moneda,
  type Tramo,
} from "@/lib/plan-de-pago";

/**
 * Los tramos del plan de pago de una ficha (pedido del usuario, 14/12/2026:
 * "debería tener cierta flexibilidad la carga para ir anotando todo"). Cada
 * tramo es un pago o una tira de cuotas iguales: un anticipo en dólares y 24
 * cuotas en pesos con CAC son dos.
 */
export default function PlanDePagoEditor({
  tramos,
  alCambiar,
  sugerirUsd,
}: {
  tramos: Tramo[];
  alCambiar: (tramos: Tramo[]) => void;
  /** Lo que falta cubrir en dólares de sus unidades: el monto del tramo nuevo. */
  sugerirUsd: number;
}) {
  // El texto de cada monto mientras se escribe: el número limpio lo lleva el
  // tramo, pero "1.000," a medio escribir no es un número todavía.
  const [montos, setMontos] = useState(() => tramos.map((t) => (t.monto > 0 ? String(t.monto) : "")));

  const cambiar = (i: number, parte: Partial<Tramo>) => {
    const nuevo = { ...tramos[i], ...parte };
    // Pasar a dólares saca el CAC; ponerle CAC propone el mes de la firma.
    if (nuevo.moneda === "USD") nuevo.ajuste = "ninguno";
    if (nuevo.ajuste === "CAC" && !nuevo.mesBase) nuevo.mesBase = mesActual();
    if (nuevo.ajuste === "ninguno") nuevo.mesBase = null;
    alCambiar(tramos.map((t, j) => (j === i ? nuevo : t)));
  };

  const agregar = () => {
    const ultimo = tramos[tramos.length - 1];
    const sugerido = Math.max(0, Math.round(sugerirUsd * 100) / 100);
    const nuevo: Tramo = {
      concepto: tramos.length === 0 ? "Anticipo" : "Cuotas",
      moneda: "USD",
      monto: tramos.length === 0 ? sugerido : 0,
      cuotas: 1,
      // El que sigue arranca después de que termina el anterior.
      desde: ultimo ? sumarMeses(ultimo.desde, ultimo.cuotas * ultimo.cadaMeses) : mesActual(),
      cadaMeses: 1,
      ajuste: "ninguno",
      mesBase: null,
    };
    setMontos([...montos, nuevo.monto > 0 ? String(nuevo.monto) : ""]);
    alCambiar([...tramos, nuevo]);
  };

  const sacar = (i: number) => {
    setMontos(montos.filter((_, j) => j !== i));
    alCambiar(tramos.filter((_, j) => j !== i));
  };

  return (
    <div style={{ display: "grid", gap: "10px" }}>
      {tramos.map((t, i) => {
        const error = t.monto > 0 ? errorDelTramo(t) : null;
        const plata = t.moneda === "USD" ? formatUSD : formatMoney;
        const hasta = sumarMeses(t.desde, (t.cuotas - 1) * t.cadaMeses);
        return (
          <div key={i} style={tarjeta}>
            <div style={fila}>
              <Campo nombre="Concepto">
                <input
                  type="text"
                  value={t.concepto}
                  placeholder="Ej: Anticipo"
                  onChange={(e) => cambiar(i, { concepto: e.target.value })}
                  style={campo}
                />
              </Campo>
              <Campo nombre="Moneda">
                <select
                  value={t.moneda}
                  onChange={(e) => cambiar(i, { moneda: e.target.value as Moneda })}
                  style={campo}
                >
                  <option value="USD">Dólares</option>
                  <option value="ARS">Pesos</option>
                </select>
              </Campo>
              <Campo nombre="Ajuste">
                <select
                  value={t.ajuste}
                  disabled={t.moneda === "USD"}
                  onChange={(e) => cambiar(i, { ajuste: e.target.value as Tramo["ajuste"] })}
                  style={t.moneda === "USD" ? apagadoCampo : campo}
                >
                  <option value="ninguno">Sin ajuste</option>
                  <option value="CAC">CAC</option>
                </select>
              </Campo>
              <Campo nombre="Mes base CAC">
                <input
                  type="month"
                  value={t.mesBase ?? ""}
                  disabled={t.ajuste !== "CAC"}
                  onChange={(e) => cambiar(i, { mesBase: e.target.value || null })}
                  style={t.ajuste !== "CAC" ? apagadoCampo : campo}
                />
              </Campo>
              <button type="button" onClick={() => sacar(i)} aria-label="Sacar este pago" style={sacar_}>
                ×
              </button>
            </div>
            <div style={fila}>
              <Campo nombre="Cuotas">
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={t.cuotas}
                  onChange={(e) => cambiar(i, { cuotas: Math.max(1, Math.floor(Number(e.target.value) || 1)) })}
                  style={campo}
                />
              </Campo>
              <Campo nombre={t.cuotas > 1 ? "Monto de cada cuota" : "Monto"}>
                <InputMonto
                  value={montos[i] ?? ""}
                  onChange={(v) => {
                    setMontos(montos.map((m, j) => (j === i ? v : m)));
                    cambiar(i, { monto: Number(v) || 0 });
                  }}
                  style={campo}
                />
              </Campo>
              <Campo nombre={t.cuotas > 1 ? "Primera" : "Mes"}>
                <input
                  type="month"
                  value={t.desde}
                  onChange={(e) => e.target.value && cambiar(i, { desde: e.target.value })}
                  style={campo}
                />
              </Campo>
              <Campo nombre="Cada">
                <select
                  value={t.cadaMeses}
                  disabled={t.cuotas === 1}
                  onChange={(e) => cambiar(i, { cadaMeses: Number(e.target.value) })}
                  style={t.cuotas === 1 ? apagadoCampo : campo}
                >
                  {CADENCIAS.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <span />
            </div>
            <p style={error ? { ...pie, color: ui.ROJO } : pie}>
              {error ??
                (t.monto > 0
                  ? `${t.cuotas > 1 ? `${t.cuotas} × ${plata(t.monto)} = ` : ""}${plata(t.monto * t.cuotas)}` +
                    ` · ${t.cuotas > 1 ? `${nombreDelMes(t.desde)} a ${nombreDelMes(hasta)}` : nombreDelMes(t.desde)}` +
                    (t.ajuste === "CAC" && t.mesBase ? ` · CAC base ${nombreDelMes(t.mesBase)}` : "")
                  : "")}
            </p>
          </div>
        );
      })}
      <button type="button" onClick={agregar} style={agregar_}>
        + Agregar pago
      </button>
    </div>
  );
}

function Campo({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "grid", gap: "4px", minWidth: 0 }}>
      <span style={{ fontSize: "12px", color: "#777777" }}>{nombre}</span>
      {children}
    </label>
  );
}

const tarjeta = {
  border: "1px solid #e5e5e5",
  borderRadius: "10px",
  padding: "14px",
  display: "grid",
  gap: "10px",
};

// minmax(0, …): un campo de mes tiene un ancho mínimo propio y, sin esto,
// empuja a la columna de al lado.
const fila = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1.3fr) repeat(3, minmax(0, 1fr)) 32px",
  gap: "10px",
  alignItems: "start",
};

// Todos de la misma altura, sean texto, desplegable o mes.
const campo = { ...ui.input, height: "38px", padding: "0 10px", minWidth: 0 };

const apagadoCampo = { ...campo, background: "#f6f6f4", color: "#aaaaaa" };

const pie = { margin: 0, fontSize: "13px", color: "#666666", minHeight: "16px" };

const sacar_ = {
  marginTop: "20px",
  width: "32px",
  height: "38px",
  border: "none",
  borderRadius: "8px",
  background: "transparent",
  color: "#999999",
  fontSize: "20px",
  cursor: "pointer",
};

const agregar_ = {
  justifySelf: "start" as const,
  border: "1px dashed #bbbbbb",
  borderRadius: "10px",
  background: "#ffffff",
  padding: "10px 16px",
  fontSize: "14px",
  fontFamily: "inherit",
  cursor: "pointer",
};
