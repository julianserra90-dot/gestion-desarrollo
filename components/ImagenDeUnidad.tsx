"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { subirImagenDeUnidad } from "@/app/obras/[obraId]/unidades/actions";
import * as ui from "@/components/ui";
import type { DatosDeUnidad } from "@/lib/unidades-funcionales";

/**
 * La imagen de una unidad, en la ficha de su comprador (pedido del usuario,
 * 15/12/2026: salió de la tabla de Unidades y vino acá). Es la que muestra el
 * resumen que se le manda. Se toca la miniatura para subirla o cambiarla.
 */
export default function ImagenDeUnidad({
  obraId,
  slug,
  rotulo,
  datos,
}: {
  obraId: string;
  slug: string;
  rotulo: string;
  datos: Omit<DatosDeUnidad, "id"> & { id: string | null };
}) {
  const router = useRouter();
  const [subiendo, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const elegir = (archivo: File | undefined) => {
    if (!archivo) return;
    const fd = new FormData();
    fd.set("obra_id", obraId);
    fd.set("slug", slug);
    fd.set("datos", JSON.stringify(datos));
    fd.set("imagen", archivo);
    setError(null);
    iniciar(async () => {
      const r = await subirImagenDeUnidad(fd);
      if (r.error) setError(r.error);
      else router.refresh();
    });
  };

  return (
    <>
      <label title={error ?? (datos.imagenDriveId ? "Cambiar la imagen" : "Subir una imagen de la unidad")} style={miniatura}>
        {subiendo ? (
          <span style={apagado}>…</span>
        ) : datos.imagenDriveId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/archivos/${datos.imagenDriveId}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <span style={error ? { ...apagado, color: ui.ROJO } : apagado}>{error ? "!" : "+"}</span>
        )}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={`Imagen de ${rotulo}`}
          disabled={subiendo}
          onChange={(e) => {
            elegir(e.target.files?.[0]);
            e.target.value = "";
          }}
          style={{ display: "none" }}
        />
      </label>
      {error && <span style={textoError}>{error}</span>}
    </>
  );
}

const miniatura = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "38px",
  borderRadius: "6px",
  border: "1px dashed #D9DDE3",
  overflow: "hidden",
  cursor: "pointer",
  background: "#F7F8F9",
};

const apagado = { color: "#8B939E", fontSize: "13px" };

const textoError = { display: "block", marginTop: "4px", fontSize: "12px", color: ui.ROJO };
