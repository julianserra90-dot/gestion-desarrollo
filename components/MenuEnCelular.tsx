"use client";

import IconoObra from "@/components/IconoObra";

/**
 * Lo que la barra lateral suma en el celular (pedido del usuario, 13/12/2026:
 * "no es lo más cómodo visualmente"): ahí la barra no ocupa lugar, queda
 * escondida a la izquierda y la abre este botón, con los nombres a la vista.
 * Tocar afuera la cierra. En la PC el botón y el telón no se ven: lo decide
 * `globals.css` (`.boton-del-menu`, `.telon-del-menu`).
 */
export default function MenuEnCelular({ abierta, alCambiar }: { abierta: boolean; alCambiar: (abierta: boolean) => void }) {
  return (
    <>
      <button
        type="button"
        className="boton-del-menu"
        data-no-imprimir
        aria-label="Menú"
        aria-expanded={abierta}
        onClick={() => alCambiar(!abierta)}
        style={boton}
      >
        <IconoObra nombre="menu" />
      </button>
      {abierta && <div className="telon-del-menu" data-no-imprimir onClick={() => alCambiar(false)} style={telon} />}
    </>
  );
}

const boton = {
  position: "fixed" as const,
  top: "12px",
  left: "12px",
  width: "40px",
  height: "40px",
  display: "none",
  alignItems: "center",
  justifyContent: "center",
  background: "#ffffff",
  color: "#1C2026",
  border: "1px solid #E3E6EA",
  borderRadius: "999px",
  boxShadow: "0 4px 16px rgba(28, 32, 38, 0.08)",
  cursor: "pointer",
  zIndex: 39,
};

const telon = {
  position: "fixed" as const,
  inset: 0,
  background: "rgba(28, 32, 38, 0.25)",
  display: "none",
  zIndex: 39,
};
