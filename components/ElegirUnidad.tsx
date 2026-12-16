"use client";

import { useState } from "react";
import { siguienteUnidad } from "@/lib/repetir-unidad";

const NUEVA = "\u0000nueva";
const OTRA = "\u0000otra";

/**
 * La unidad de una superficie, elegida de un menú y no tipeada (pedido del
 * usuario, 13/12/2026: "que el nombre sea siempre el mismo", porque puede
 * haber A, B, C, D, E, F). Las que ya hay en la planta, la siguiente letra
 * libre, y otro nombre para un "Local" o una "Cochera 1".
 *
 * Va en su archivo: el editor de plantas se queda con sus hooks como estaban.
 */
export default function ElegirUnidad({
  valor,
  unidades,
  alCambiar,
}: {
  valor: string;
  /** Las que ya hay en la planta. */
  unidades: string[];
  alCambiar: (unidad: string) => void;
}) {
  const [escribiendo, setEscribiendo] = useState(false);
  const actual = valor.trim();
  const clave = (u: string) => u.trim().toLocaleLowerCase("es");
  // La que tiene, aunque todavía no esté dibujada en ninguna otra.
  const lista =
    actual && !unidades.some((u) => clave(u) === clave(actual)) ? [...unidades, actual] : unidades;
  const elegida = lista.find((u) => clave(u) === clave(actual)) ?? "";
  const nueva = siguienteLetra(lista);

  if (escribiendo) {
    const cerrar = (texto: string | null) => {
      setEscribiendo(false);
      if (texto !== null && texto.trim()) alCambiar(texto.trim());
    };
    return (
      <input
        type="text"
        autoFocus
        placeholder="Nombre"
        aria-label="Nombre de la unidad"
        onBlur={(e) => cerrar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") cerrar(e.currentTarget.value);
          else if (e.key === "Escape") cerrar(null);
          // Que las teclas no lleguen a los atajos del editor.
          e.stopPropagation();
        }}
        style={pastilla}
      />
    );
  }

  return (
    <select
      value={elegida}
      aria-label="Unidad de la superficie"
      onChange={(e) => {
        const v = e.target.value;
        if (v === OTRA) setEscribiendo(true);
        else if (v === NUEVA) {
          if (nueva) alCambiar(nueva);
        } else alCambiar(v);
      }}
      style={{ ...pastilla, cursor: "pointer" }}
    >
      <option value="">Común</option>
      {lista.map((u) => (
        <option key={clave(u)} value={u}>
          {u}
        </option>
      ))}
      {nueva && <option value={NUEVA}>+ Nueva: {nueva}</option>}
      <option value={OTRA}>Otro nombre…</option>
    </select>
  );
}

/**
 * La que sigue a la última letra usada, con el mismo nombre delante: tras
 * "A"… "F", "G"; tras "Unidad A", "Unidad B". Si se llegó a la Z, la primera
 * libre. Sin ninguna, la A.
 */
function siguienteLetra(unidades: string[]): string | null {
  const conLetra = unidades.flatMap((u) => {
    const m = /^(.*?)([A-Za-z])$/.exec(u.trim());
    // "Local" no es la L de nada: la letra va sola o después de un espacio.
    return m && (m[1] === "" || m[1].endsWith(" ")) ? [{ prefijo: m[1], letra: m[2].toUpperCase() }] : [];
  });
  if (conLetra.length === 0) {
    // Numeradas ("Unidad 1", "Unidad 2"): la que sigue con número, no la A.
    const numerada = unidades.find((u) => /\d+$/.test(u.trim()));
    return numerada ? siguienteUnidad(numerada, unidades) : "A";
  }
  const ultima = conLetra.reduce((a, b) => (b.letra > a.letra ? b : a));
  const prefijo = ultima.prefijo;
  const usadas = new Set(
    conLetra.filter((c) => c.prefijo.toLocaleLowerCase("es") === prefijo.toLocaleLowerCase("es")).map((c) => c.letra)
  );
  const despues = ultima.letra.charCodeAt(0) + 1;
  if (despues <= 90) return prefijo + String.fromCharCode(despues);
  for (let c = 65; c <= 90; c++) if (!usadas.has(String.fromCharCode(c))) return prefijo + String.fromCharCode(c);
  return null;
}

const pastilla = {
  width: "100%",
  boxSizing: "border-box" as const,
  height: "28px",
  border: "none",
  borderRadius: "6px",
  background: "#F3F4F6",
  padding: "0 8px",
  fontSize: "13px",
  fontFamily: "inherit",
  color: "#1C2026",
};
