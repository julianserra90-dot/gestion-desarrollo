"use client";

import { useState } from "react";
import * as ui from "@/components/ui";

/**
 * Dónde se entregó una compra: en obra, en uno de los depósitos, o en un lugar
 * nuevo que se agrega desde acá (nombre y dirección) sin salir del formulario.
 *
 * Manda `name` con el id del depósito ("" = en obra, "nuevo" = el que se
 * escribe), y `<name>_nombre` / `<name>_direccion` cuando es nuevo. El server
 * lo resuelve con `lugarDeEntrega` de `lib/depositos.ts`.
 */
export default function LugarDeEntrega({
  name,
  depositos,
  inicial = "",
}: {
  name: string;
  depositos: { id: string; nombre: string }[];
  inicial?: string;
}) {
  const [valor, setValor] = useState(inicial);
  return (
    <div style={campo}>
      <label style={campo}>
        <span style={etiqueta}>Lugar de entrega</span>
        <select name={name} value={valor} onChange={(e) => setValor(e.target.value)} style={ui.input}>
          <option value="">En obra</option>
          {depositos.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nombre}
            </option>
          ))}
          <option value="nuevo">Nuevo lugar de entrega…</option>
        </select>
      </label>
      {valor === "nuevo" && (
        <>
          <input
            type="text"
            name={`${name}_nombre`}
            placeholder="Nombre del lugar"
            required
            aria-label="Nombre del lugar de entrega"
            style={ui.input}
          />
          <input
            type="text"
            name={`${name}_direccion`}
            placeholder="Dirección"
            aria-label="Dirección del lugar de entrega"
            style={ui.input}
          />
        </>
      )}
    </div>
  );
}

const campo = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};

const etiqueta = {
  fontSize: "13px",
  color: "#4A525D",
};
