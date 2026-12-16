"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { quitarDocumentoDelInversor, subirDocumentoDelInversor } from "@/app/obras/[obraId]/inversores/actions";
import { useConfirmacion } from "@/components/Confirmacion";
import * as ui from "@/components/ui";
import { MESA } from "@/lib/mesa-tecnica";

export type DocumentoDelInversor = {
  id: string;
  tipo: string;
  driveFileId: string;
  nombre: string;
};

/**
 * Los documentos de la ficha de un inversor o comprador (pedido del usuario,
 * 15/12/2026): el boleto de compraventa, la factura de compra, la escritura y
 * otros. Un renglón por documento, con sus archivos y el botón para subir.
 * Los archivos van a Drive, a la carpeta con el nombre de la persona.
 */
export default function DocumentosDelInversor({
  slug,
  inversorId,
  tipos,
  documentos,
  volver,
}: {
  slug: string;
  inversorId: string;
  tipos: readonly string[];
  documentos: DocumentoDelInversor[];
  /** Adónde vuelve el visor al cerrar un archivo: la ficha. */
  volver: string;
}) {
  const router = useRouter();
  const { preguntar, dialogo } = useConfirmacion();
  const entrada = useRef<HTMLInputElement>(null);
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subir = async (tipo: string, archivos: FileList | null) => {
    if (!archivos || archivos.length === 0) return;
    const datos = new FormData();
    datos.set("slug", slug);
    datos.set("inversor_id", inversorId);
    datos.set("tipo", tipo);
    for (const a of Array.from(archivos)) datos.append("archivo", a);
    setOcupado(tipo);
    setError(null);
    const r = await subirDocumentoDelInversor(datos);
    setOcupado(null);
    if (r.error) setError(r.error);
    else router.refresh();
  };

  const quitar = async (d: DocumentoDelInversor) => {
    if (!(await preguntar(`¿Quitar "${d.nombre}"? Se borra también de Drive.`, "Quitar"))) return;
    setOcupado(d.tipo);
    setError(null);
    const r = await quitarDocumentoDelInversor(slug, d.id);
    setOcupado(null);
    if (r.error) setError(r.error);
    else router.refresh();
  };

  return (
    <section style={ui.panel}>
      {/* Una sola entrada de archivos para todos los renglones: el tipo es el
          del botón que la abrió. */}
      <input
        ref={entrada}
        type="file"
        multiple
        accept="application/pdf,image/*,.doc,.docx"
        style={{ display: "none" }}
        onChange={(e) => {
          const tipo = eligiendo;
          const archivos = e.target.files;
          setEligiendo(null);
          if (tipo) void subir(tipo, archivos);
          e.target.value = "";
        }}
      />
      <table style={ui.table}>
        <thead>
          <tr>
            <th style={{ ...ui.th, width: "220px" }}>Documento</th>
            <th style={ui.th}>Archivos</th>
            <th style={{ ...ui.th, width: "1%" }}></th>
          </tr>
        </thead>
        <tbody>
          {tipos.map((tipo) => {
            const suyos = documentos.filter((d) => d.tipo === tipo);
            return (
              <tr key={tipo}>
                <td style={{ ...ui.td, fontWeight: 600, verticalAlign: "middle" }}>{tipo}</td>
                <td style={{ ...ui.td, verticalAlign: "middle" }}>
                  {suyos.length === 0 ? (
                    <span style={{ color: MESA.tinta2 }}>—</span>
                  ) : (
                    <ul style={lista}>
                      {suyos.map((d) => (
                        <li key={d.id} style={renglon}>
                          <Link href={`/ver/${d.driveFileId}?volver=${encodeURIComponent(volver)}`} style={enlace}>
                            {d.nombre}
                          </Link>
                          <button type="button" onClick={() => void quitar(d)} disabled={ocupado !== null} style={quitarBoton}>
                            Quitar
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td style={{ ...ui.td, verticalAlign: "middle", whiteSpace: "nowrap" }}>
                  <button
                    type="button"
                    disabled={ocupado !== null}
                    onClick={() => {
                      setEligiendo(tipo);
                      entrada.current?.click();
                    }}
                    style={{ ...subirBoton, ...(ocupado !== null ? { opacity: 0.6, cursor: "default" } : {}) }}
                  >
                    {ocupado === tipo ? "Subiendo…" : "Subir"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {error && <p style={{ ...ui.note, color: ui.ROJO, marginTop: "12px" }}>{error}</p>}
      {dialogo}
    </section>
  );
}

const lista = { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "6px" };

const renglon = { display: "flex", alignItems: "baseline", gap: "12px", minWidth: 0 };

const enlace = {
  color: MESA.tinta,
  textDecoration: "underline",
  overflowWrap: "anywhere" as const,
};

const quitarBoton = {
  background: "none",
  border: "none",
  padding: 0,
  color: MESA.tinta2,
  fontSize: "13px",
  fontFamily: "inherit",
  textDecoration: "underline",
  cursor: "pointer",
};

const subirBoton = {
  ...ui.secondaryButton,
  padding: "8px 14px",
  fontSize: "13px",
  fontFamily: "inherit",
};
