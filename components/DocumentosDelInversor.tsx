"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { quitarDocumentoDelInversor, subirDocumentoDelInversor } from "@/app/obras/[obraId]/inversores/actions";
import { useConfirmacion } from "@/components/Confirmacion";
import * as ui from "@/components/ui";
import { MESA } from "@/lib/mesa-tecnica";

export type DocumentoDelInversor = {
  id: string;
  /** El nombre del documento: "Boleto de compraventa", "Documento de identidad"… */
  tipo: string;
  driveFileId: string;
  /** El nombre del archivo, tal como se subió. */
  nombre: string;
};

/** Dos nombres de documento son el mismo aunque cambien mayúsculas o espacios. */
function clave(nombre: string) {
  return nombre.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
}

/**
 * Los documentos de la ficha de un inversor o comprador (pedido del usuario,
 * 15/12/2026). Un renglón por documento cargado, con sus archivos y el botón
 * para subir otro. "Cargar archivo" pide qué documento es —de una lista o
 * con un nombre propio— y el archivo; sin nada cargado no hay renglones
 * vacíos. Los archivos van a Drive, a la carpeta con el nombre de la persona.
 */
export default function DocumentosDelInversor({
  slug,
  inversorId,
  sugeridos,
  documentos,
  volver,
}: {
  slug: string;
  inversorId: string;
  /** Los documentos que se ofrecen en la lista al cargar uno nuevo. */
  sugeridos: readonly string[];
  documentos: DocumentoDelInversor[];
  /** Adónde vuelve el visor al cerrar un archivo: la ficha. */
  volver: string;
}) {
  const router = useRouter();
  const { preguntar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, empezar] = useTransition();
  /** El documento nuevo, mientras se carga: lo elegido de la lista y, con
   *  "Otro nombre", el que se escribe. Null sin cargar. */
  const [nuevo, setNuevo] = useState<{ eleccion: string; propio: string } | null>(null);

  // Los cargados, en el orden en que se cargaron.
  const renglones: string[] = [];
  for (const d of documentos) {
    if (!renglones.some((r) => clave(r) === clave(d.tipo))) renglones.push(d.tipo);
  }
  // Lo que se escribe a mano toma el nombre ya usado si es el mismo documento.
  const nombreDe = (escrito: string) =>
    [...renglones, ...sugeridos].find((r) => clave(r) === clave(escrito)) ?? escrito.trim().replace(/\s+/g, " ");

  const subir = async (tipo: string, archivos: FileList | null) => {
    if (!archivos || archivos.length === 0) return false;
    const datos = new FormData();
    datos.set("slug", slug);
    datos.set("inversor_id", inversorId);
    datos.set("tipo", tipo);
    for (const a of Array.from(archivos)) datos.append("archivo", a);
    setOcupado(tipo);
    setError(null);
    const r = await subirDocumentoDelInversor(datos);
    setOcupado(null);
    if (r.error) {
      setError(r.error);
      return false;
    }
    return true;
  };

  const quitar = async (d: DocumentoDelInversor) => {
    if (!(await preguntar(`¿Quitar "${d.nombre}"? Se borra también de Drive.`, "Quitar"))) return;
    // Ocupado, pero no con una subida: el botón de su renglón no dice "Subiendo…".
    setOcupado(`quitar:${d.id}`);
    setError(null);
    const r = await quitarDocumentoDelInversor(slug, d.id);
    setOcupado(null);
    if (r.error) setError(r.error);
    else router.refresh();
  };

  const quieto = ocupado !== null ? { opacity: 0.6, cursor: "default" } : {};
  // La lista: los de siempre y los que ya se usaron en esta ficha.
  const opciones = [...sugeridos, ...renglones.filter((r) => !sugeridos.some((s) => clave(s) === clave(r)))];
  const escrito = nuevo === null ? "" : nuevo.eleccion === OTRO ? nuevo.propio : nuevo.eleccion;
  const sinNombre = !escrito.trim();

  return (
    <>
      <div style={ui.toolbar}>
        <h3 style={ui.sectionTitle}>Documentos</h3>
        <button
          type="button"
          onClick={() => {
            setNuevo({ eleccion: "", propio: "" });
            setError(null);
          }}
          disabled={nuevo !== null}
          style={{ ...ui.button, fontFamily: "inherit", ...(nuevo !== null ? { opacity: 0.6, cursor: "default" } : {}) }}
        >
          Cargar archivo
        </button>
      </div>

      {(renglones.length > 0 || nuevo !== null || error) && (
      <section style={ui.panel}>
        <table style={ui.table}>
          <thead>
            <tr>
              <th style={{ ...ui.th, width: "260px" }}>Documento</th>
              <th style={ui.th}>Archivos</th>
              <th style={{ ...ui.th, width: "1%" }}></th>
            </tr>
          </thead>
          <tbody>
            {renglones.map((tipo) => {
              const suyos = documentos.filter((d) => clave(d.tipo) === clave(tipo));
              return (
                <tr key={clave(tipo)}>
                  <td style={{ ...celda, fontWeight: 600 }}>{tipo}</td>
                  <td style={celda}>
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
                  <td style={{ ...celda, whiteSpace: "nowrap" }}>
                    {/* El botón es la etiqueta de su propia entrada de archivos:
                        cada renglón sabe qué documento sube. */}
                    <label style={{ ...subirBoton, ...quieto }}>
                      {ocupado === tipo ? "Subiendo…" : "Subir"}
                      <input
                        type="file"
                        multiple
                        accept={ACEPTA}
                        aria-label={`Subir ${tipo}`}
                        disabled={ocupado !== null}
                        style={{ display: "none" }}
                        onChange={(e) => {
                          void subir(tipo, e.target.files)
                            .then((bien) => {
                              if (bien) empezar(() => router.refresh());
                            })
                            .finally(() => {
                              e.target.value = "";
                            });
                        }}
                      />
                    </label>
                  </td>
                </tr>
              );
            })}

            {/* El documento nuevo: qué es —de la lista o con otro nombre— y
                después el archivo. */}
            {nuevo !== null && (
              <tr>
                <td style={celda}>
                  <select
                    autoFocus
                    value={nuevo.eleccion}
                    onChange={(e) => setNuevo({ ...nuevo, eleccion: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setNuevo(null);
                    }}
                    aria-label="Qué documento es"
                    style={campo}
                  >
                    <option value="" disabled>
                      Tipo de documento
                    </option>
                    {opciones.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                    <option value={OTRO}>Otro nombre…</option>
                  </select>
                </td>
                <td style={celda}>
                  {nuevo.eleccion === OTRO && (
                    <input
                      autoFocus
                      value={nuevo.propio}
                      onChange={(e) => setNuevo({ ...nuevo, propio: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setNuevo(null);
                      }}
                      maxLength={120}
                      placeholder="Nombre del documento"
                      aria-label="Nombre del documento"
                      style={{ ...campo, maxWidth: "320px" }}
                    />
                  )}
                </td>
                <td style={{ ...celda, whiteSpace: "nowrap" }}>
                  <div style={acciones}>
                    <button type="button" onClick={() => setNuevo(null)} disabled={ocupado !== null} style={{ ...quitarBoton, fontSize: "13px" }}>
                      Cancelar
                    </button>
                    <label style={{ ...subirBoton, ...(sinNombre ? { opacity: 0.45, cursor: "default" } : quieto) }}>
                      {!sinNombre && ocupado === nombreDe(escrito) ? "Subiendo…" : "Elegir archivo"}
                      <input
                        type="file"
                        multiple
                        accept={ACEPTA}
                        aria-label="Elegir archivo del documento nuevo"
                        disabled={sinNombre || ocupado !== null}
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const tipo = nombreDe(escrito);
                          void subir(tipo, e.target.files)
                            .then((bien) => {
                              // El renglón nuevo se va junto con la llegada del
                              // documento: la sección no parpadea.
                              if (bien)
                                empezar(() => {
                                  setNuevo(null);
                                  router.refresh();
                                });
                            })
                            .finally(() => {
                              e.target.value = "";
                            });
                        }}
                      />
                    </label>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {error && <p style={{ ...ui.note, color: ui.ROJO, marginTop: "12px" }}>{error}</p>}
      </section>
      )}
      {dialogo}
    </>
  );
}

const ACEPTA = "application/pdf,image/*,.doc,.docx";

/** La opción de la lista para escribir un nombre propio. */
const OTRO = "__otro__";

const campo = { ...ui.input, padding: "8px 10px", fontSize: "13px" };

const celda = { ...ui.td, verticalAlign: "middle" as const };

const lista = { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "6px" };

const renglon = { display: "flex", alignItems: "baseline", gap: "12px", minWidth: 0 };

const acciones = { display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "14px" };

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
  display: "inline-block",
  padding: "8px 14px",
  fontSize: "13px",
  fontFamily: "inherit",
};
