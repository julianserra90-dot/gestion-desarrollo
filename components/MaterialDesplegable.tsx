"use client";

import { useState, type ReactNode } from "react";
import * as ui from "@/components/ui";

/**
 * El renglón de un material en el Resumen, que se abre para mostrar sus
 * compras (pedido del usuario, 16/12/2026: con muchas facturas, todas a la
 * vista hacían la lista larguísima).
 *
 * `celdas` son las columnas que siguen al nombre; `children`, los renglones
 * de cada compra, que sólo se muestran abierto.
 */
export default function MaterialDesplegable({
  material,
  celdas,
  children,
}: {
  material: string;
  celdas: ReactNode;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <tr onClick={() => setAbierto(!abierto)} style={fila}>
        <td style={ui.td}>
          <button type="button" aria-expanded={abierto} style={boton}>
            <span style={flecha}>{abierto ? "▾" : "▸"}</span>
            <span>{material}</span>
          </button>
        </td>
        {celdas}
      </tr>
      {abierto && children}
    </>
  );
}

const fila = {
  cursor: "pointer",
};

const boton = {
  display: "flex",
  alignItems: "baseline",
  padding: 0,
  border: "none",
  background: "none",
  font: "inherit",
  color: "inherit",
  textAlign: "left" as const,
  cursor: "pointer",
};

const flecha = {
  display: "inline-block",
  // Fijo: el nombre de cada compra, abajo, arranca donde arranca éste
  // (`celdaCompraPrimera` en el Resumen deja estos 18px más).
  width: "18px",
  flexShrink: 0,
  color: "#5B6470",
};
