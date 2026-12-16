"use client";

import { useState, type ReactNode } from "react";
import * as ui from "@/components/ui";

/**
 * El renglón de un material en el Resumen, que se abre para mostrar sus
 * compras (pedido del usuario, 16/12/2026: con muchas facturas, todas a la
 * vista hacían la lista larguísima).
 *
 * La flecha va en una columna propia, antes del nombre: así el nombre arranca
 * donde arranca el título de su columna. `celdas` son las columnas que
 * siguen al nombre; `children`, los renglones de cada compra, que sólo se
 * muestran abierto.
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
          <button
            type="button"
            aria-expanded={abierto}
            aria-label={`Compras de ${material}`}
            style={boton}
          >
            {abierto ? "▾" : "▸"}
          </button>
        </td>
        <td style={ui.td}>{material}</td>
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
  padding: 0,
  border: "none",
  background: "none",
  font: "inherit",
  color: "#5B6470",
  cursor: "pointer",
};
