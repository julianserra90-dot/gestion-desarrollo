"use client";

import Link from "next/link";
import * as ui from "@/components/ui";

/**
 * Volver, el PDF y guardar en el registro. No salen en el PDF. El PDF es el
 * de imprimir del navegador ("Guardar como PDF"): sale igual a la hoja.
 * Guardar levanta la imagen del 3D ya dibujada.
 */
export default function BotonesDelResumen({
  volver,
  guardar,
  slug,
  inversorId,
}: {
  volver: string;
  /** Sin él, es un resumen ya guardado: sólo se vuelve a bajar. */
  guardar?: (formData: FormData) => void;
  slug: string;
  inversorId: string;
}) {
  return (
    <div data-no-imprimir style={barra}>
      <Link href={volver} style={ui.secondaryButton}>
        ← Volver a la ficha
      </Link>
      <div style={{ display: "flex", gap: "10px" }}>
        <button type="button" onClick={() => window.print()} style={ui.secondaryButton}>
          Descargar PDF
        </button>
        {guardar && (
          <form
            action={guardar}
            onSubmit={(e) => {
              const img = document.getElementById("imagen-del-resumen") as HTMLImageElement | null;
              const campo = e.currentTarget.elements.namedItem("imagen") as HTMLInputElement;
              campo.value = img?.src ?? "";
            }}
          >
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="inversor_id" value={inversorId} />
            <input type="hidden" name="imagen" value="" />
            <button type="submit" style={ui.button}>
              Guardar en el registro
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

const barra = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  marginBottom: "24px",
};
