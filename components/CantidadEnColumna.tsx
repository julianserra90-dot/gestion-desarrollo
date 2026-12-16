"use client";

import * as ui from "@/components/ui";
import { formatCantidad, leerCantidad } from "@/lib/entregas-calculo";

/**
 * Una cantidad que se escribe dentro de una columna de números: el texto
 * termina donde terminan los números y el título de la columna, y se muestra
 * como el resto ("27.000"). Va en una celda con `celdaDeCantidad`.
 *
 * El server la lee con `leerCantidad`.
 */
export default function CantidadEnColumna({
  name,
  etiqueta,
  inicial,
  required,
}: {
  name: string;
  etiqueta: string;
  inicial?: number;
  required?: boolean;
}) {
  return (
    <input
      type="text"
      inputMode="decimal"
      name={name}
      aria-label={etiqueta}
      placeholder="0"
      required={required}
      defaultValue={inicial === undefined ? undefined : formatCantidad(inicial)}
      onBlur={(e) => {
        const valor = leerCantidad(e.target.value);
        if (Number.isFinite(valor)) e.target.value = formatCantidad(valor);
      }}
      style={campo}
    />
  );
}

// 1px de borde + 11px de aire = los 12px del título y de los números de la
// columna: los tres terminan en la misma línea.
const campo = {
  ...ui.input,
  padding: "6px 11px",
  textAlign: "right" as const,
};
