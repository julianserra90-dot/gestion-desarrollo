"use client";

import Link from "next/link";
import { useState } from "react";
import * as ui from "@/components/ui";
import { recibirMarcado } from "@/app/obras/[obraId]/materiales/entregas/actions";
import { formatCantidad } from "@/lib/entregas-calculo";

/**
 * Lo que le falta llegar a una compra, con un tilde por material para marcar
 * lo que llegó (pedido del usuario, 16/12/2026: "de cada compra debería poder
 * tildar que llegó para saber qué faltó de un remito").
 *
 * Al tildar, *Llegó* se llena con lo que faltaba y se puede bajar si vino
 * menos. Guardar arma un remito en la obra, con la fecha elegida, con lo
 * tildado; lo que no se tildó sigue pendiente. Para cargarlo con número, foto
 * o en un depósito está "Cargar remito".
 */
export default function LlegadaDeCompra({
  slug,
  gastoId,
  titulo,
  hrefCompra,
  hrefRemito,
  hoy,
  materiales,
}: {
  slug: string;
  gastoId: string;
  titulo: string;
  hrefCompra: string;
  hrefRemito: string;
  hoy: string;
  materiales: { materialId: string; material: string; pendiente: number; unidad: string }[];
}) {
  const [tildados, setTildados] = useState<Set<string>>(new Set());
  const todos = tildados.size === materiales.length;

  function tildar(id: string, si: boolean) {
    const nuevos = new Set(tildados);
    if (si) nuevos.add(id);
    else nuevos.delete(id);
    setTildados(nuevos);
  }

  return (
    <form action={recibirMarcado} style={ui.panel}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gasto_id" value={gastoId} />

      <div style={cabecera}>
        <Link href={hrefCompra} style={tituloCompra}>
          {titulo}
        </Link>
        <Link href={hrefRemito} style={ui.secondaryButton}>
          Cargar remito
        </Link>
      </div>

      <table className="tabla-fija" style={tabla}>
        <colgroup>
          <col style={{ width: "44px" }} />
          <col />
          <col style={{ width: "110px" }} />
          <col style={{ width: "140px" }} />
          <col style={{ width: "80px" }} />
        </colgroup>
        <thead>
          <tr>
            <th style={ui.th}>
              <input
                type="checkbox"
                aria-label="Llegó todo"
                checked={todos}
                onChange={(e) =>
                  setTildados(new Set(e.target.checked ? materiales.map((m) => m.materialId) : []))
                }
              />
            </th>
            <th style={ui.th}>Material</th>
            <th style={ui.thRight}>Falta</th>
            <th style={ui.thRight}>Llegó</th>
            <th style={ui.th}>Unidad</th>
          </tr>
        </thead>
        <tbody>
          {materiales.map((m) => {
            const tildado = tildados.has(m.materialId);
            return (
              <tr key={m.materialId}>
                <td style={ui.td}>
                  <input
                    type="checkbox"
                    name={`llego_${m.materialId}`}
                    aria-label={`Llegó ${m.material}`}
                    checked={tildado}
                    onChange={(e) => tildar(m.materialId, e.target.checked)}
                  />
                </td>
                <td style={ui.td}>{m.material}</td>
                <td style={{ ...ui.tdRight, color: ui.ROJO }}>{formatCantidad(m.pendiente)}</td>
                <td style={celdaCantidad}>
                  {/* Se monta al tildar, con lo que faltaba: sin tilde no va. */}
                  {tildado && (
                    <input
                      type="number"
                      name={`cantidad_${m.materialId}`}
                      defaultValue={m.pendiente}
                      min="0"
                      max={m.pendiente}
                      step="any"
                      required
                      aria-label={`Cantidad de ${m.material} que llegó`}
                      style={inputCantidad}
                    />
                  )}
                </td>
                <td style={ui.td}>{m.unidad}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div style={pie}>
        <input type="date" name="fecha" defaultValue={hoy} aria-label="Fecha de llegada" style={inputFecha} />
        <button type="submit" disabled={tildados.size === 0} style={tildados.size === 0 ? botonApagado : ui.button}>
          Guardar lo que llegó
        </button>
      </div>
    </form>
  );
}

const cabecera = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "16px",
  marginBottom: "12px",
};

const tituloCompra = {
  fontSize: "16px",
  color: "#1C2026",
  textDecoration: "underline",
};

const tabla = {
  ...ui.table,
  tableLayout: "fixed" as const,
};

const celdaCantidad = {
  ...ui.tdRight,
  paddingTop: "8px",
  paddingBottom: "8px",
};

// Más baja que un campo común: tildar no tiene que agrandar el renglón.
const inputCantidad = {
  ...ui.input,
  padding: "6px 10px",
  width: "100%",
  textAlign: "right" as const,
};

const pie = {
  display: "flex",
  justifyContent: "flex-end",
  alignItems: "center",
  gap: "12px",
  marginTop: "16px",
};

const inputFecha = {
  ...ui.input,
  width: "180px",
};

const botonApagado = {
  ...ui.button,
  opacity: 0.4,
  cursor: "default",
};
