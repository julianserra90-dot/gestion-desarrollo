"use client";

import { useEffect } from "react";

/**
 * El punto del teclado numérico escribe una coma en los campos de números con
 * decimales: acá la coma es la que separa los decimales —0,61 m, $ 1.234,50—
 * y el punto del teclado numérico es lo más rápido para tipear una cota.
 * Pedido del usuario (13/12/2026).
 *
 * Sólo en los campos de texto que piden decimales (`inputMode="decimal"`): en
 * un nombre o un mail el punto sigue siendo punto. Los campos de número del
 * navegador (`type="number"`) ya toman el punto como decimal y no aceptan
 * que se les escriba una coma, así que quedan como están.
 *
 * No dibuja nada: va una vez en el layout y escucha todo el documento.
 */
export default function PuntoDelTecladoNumerico() {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.code !== "NumpadDecimal" || e.key === "," || e.ctrlKey || e.altKey || e.metaKey) return;
      const campo = e.target;
      if (!(campo instanceof HTMLInputElement)) return;
      if (campo.type !== "text" || campo.inputMode !== "decimal" || campo.readOnly) return;
      e.preventDefault();
      // Como si se hubiera tipeado: entra al deshacer del campo y React se
      // entera por el evento de siempre.
      if (!document.execCommand("insertText", false, ",")) {
        campo.setRangeText(",", campo.selectionStart ?? campo.value.length, campo.selectionEnd ?? campo.value.length, "end");
        campo.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    document.addEventListener("keydown", alTeclear, true);
    return () => document.removeEventListener("keydown", alTeclear, true);
  }, []);
  return null;
}
