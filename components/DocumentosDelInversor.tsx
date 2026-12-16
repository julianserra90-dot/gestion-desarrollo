"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import BotonDescarga from "@/components/BotonDescarga";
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
  mimeType: string | null;
};

/** Dos nombres de documento son el mismo aunque cambien mayúsculas o espacios. */
function clave(nombre: string) {
  return nombre.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
}

/**
 * Los documentos de la ficha de un inversor o comprador (pedido del usuario,
 * 15/12/2026). Un renglón por documento cargado, con sus archivos y el botón
 * para subir otro. "Cargar archivo" pide qué documento es —de una lista o
 * con un nombre propio— y el archivo. Las columnas se ven aunque no haya
 * nada cargado. Cada archivo se abre en un visor encima de la ficha, sin
 * salir de ella. Los archivos van a Drive, a la carpeta con el nombre de la
 * persona.
 */
export default function DocumentosDelInversor({
  slug,
  inversorId,
  sugeridos,
  documentos,
}: {
  slug: string;
  inversorId: string;
  /** Los documentos que se ofrecen en la lista al cargar uno nuevo. */
  sugeridos: readonly string[];
  documentos: DocumentoDelInversor[];
}) {
  const router = useRouter();
  const { preguntar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, empezar] = useTransition();
  /** El documento nuevo, mientras se carga: lo elegido de la lista y, con
   *  "Otro nombre", el que se escribe. Null sin cargar. */
  const [nuevo, setNuevo] = useState<{ eleccion: string; propio: string } | null>(null);
  /** El archivo abierto en el visor; null con el visor cerrado. */
  const [abierto, setAbierto] = useState<string | null>(null);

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

  // El visor recorre los archivos en el orden de la tabla.
  const enOrden = renglones.flatMap((r) => documentos.filter((d) => clave(d.tipo) === clave(r)));
  const posicion = enOrden.findIndex((d) => d.id === abierto);
  const visto = posicion >= 0 ? enOrden[posicion] : null;
  const mover = (paso: number) => {
    if (enOrden.length > 1 && posicion >= 0) setAbierto(enOrden[(posicion + paso + enOrden.length) % enOrden.length].id);
  };

  useEffect(() => {
    if (!visto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(null);
      else if (e.key === "ArrowLeft") mover(-1);
      else if (e.key === "ArrowRight") mover(1);
    };
    window.addEventListener("keydown", tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
  });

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
                            <button type="button" onClick={() => setAbierto(d.id)} style={enlace}>
                              {d.nombre}
                            </button>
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

            {renglones.length === 0 && nuevo === null && (
              <tr>
                <td style={{ ...celda, color: MESA.tinta2 }}>—</td>
                <td style={{ ...celda, color: MESA.tinta2 }}>—</td>
                <td style={celda}></td>
              </tr>
            )}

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
      {visto && <Visor documento={visto} posicion={posicion} total={enOrden.length} mover={mover} cerrar={() => setAbierto(null)} />}
      {dialogo}
    </>
  );
}

/** El visor: el archivo encima de la ficha, con su nombre, la descarga y el
 *  paso al anterior o al siguiente. */
function Visor({
  documento,
  posicion,
  total,
  mover,
  cerrar,
}: {
  documento: DocumentoDelInversor;
  posicion: number;
  total: number;
  mover: (paso: number) => void;
  cerrar: () => void;
}) {
  const mime = documento.mimeType ?? "";
  const esPdf = mime.includes("pdf") || documento.nombre.toLowerCase().endsWith(".pdf");
  const esImagen = mime.startsWith("image/");
  const url = `/archivos/${documento.driveFileId}`;

  return (
    <div style={fondoVisor} onClick={cerrar} role="dialog" aria-modal="true" aria-label={documento.nombre}>
      <div style={ventanaVisor} onClick={(e) => e.stopPropagation()}>
        <div style={barraVisor}>
          <div style={{ minWidth: 0 }}>
            <p style={{ ...ui.eyebrow, margin: 0 }}>{documento.tipo}</p>
            <p style={tituloVisor}>{documento.nombre}</p>
          </div>
          <div style={accionesVisor}>
            {total > 1 && (
              <div style={pasos}>
                <button type="button" onClick={() => mover(-1)} style={botonPaso} aria-label="Anterior">
                  ‹
                </button>
                <span style={contador}>
                  {posicion + 1} de {total}
                </span>
                <button type="button" onClick={() => mover(1)} style={botonPaso} aria-label="Siguiente">
                  ›
                </button>
              </div>
            )}
            <BotonDescarga fileId={documento.driveFileId} etiqueta="Descargar" />
            <button type="button" onClick={cerrar} style={botonCerrar} aria-label="Cerrar">
              ✕
            </button>
          </div>
        </div>

        <div style={cuerpoVisor}>
          {esPdf ? (
            <iframe key={documento.id} src={url} title={documento.nombre} style={marcoVisor} />
          ) : esImagen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={documento.id} src={url} alt={documento.nombre} style={imagenVisor} />
          ) : (
            <div style={sinVista}>
              <BotonDescarga fileId={documento.driveFileId} etiqueta="Descargar archivo" />
            </div>
          )}
        </div>
      </div>
    </div>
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
  background: "none",
  border: "none",
  padding: 0,
  font: "inherit",
  textAlign: "left" as const,
  color: MESA.tinta,
  textDecoration: "underline",
  overflowWrap: "anywhere" as const,
  cursor: "pointer",
};

const fondoVisor = {
  position: "fixed" as const,
  inset: 0,
  zIndex: 1000,
  background: "rgba(28, 32, 38, 0.45)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "32px",
};

const ventanaVisor = {
  width: "min(1100px, 100%)",
  height: "100%",
  background: "#FFFFFF",
  border: `1px solid ${MESA.linea}`,
  borderRadius: "8px",
  boxShadow: "0 12px 32px rgba(28, 32, 38, 0.18)",
  display: "flex",
  flexDirection: "column" as const,
  overflow: "hidden",
};

const barraVisor = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "16px",
  padding: "12px 16px 12px 20px",
  borderBottom: `1px solid ${MESA.linea}`,
  background: MESA.encabezado,
};

const tituloVisor = {
  margin: "4px 0 0",
  fontSize: "15px",
  fontWeight: 600,
  color: MESA.tinta,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap" as const,
};

const accionesVisor = { display: "flex", alignItems: "center", gap: "16px", flexShrink: 0 };

const pasos = { display: "flex", alignItems: "center", gap: "6px" };

const botonPaso = {
  ...ui.secondaryButton,
  width: "32px",
  height: "32px",
  padding: 0,
  fontSize: "18px",
  lineHeight: 1,
  fontFamily: "inherit",
};

const contador = { fontSize: "13px", color: MESA.tinta2, minWidth: "48px", textAlign: "center" as const };

const botonCerrar = {
  background: "none",
  border: "none",
  padding: "0 4px",
  fontSize: "20px",
  lineHeight: 1,
  color: MESA.tinta2,
  cursor: "pointer",
};

const cuerpoVisor = {
  flex: 1,
  minHeight: 0,
  background: MESA.mesa,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const marcoVisor = { width: "100%", height: "100%", border: "none", background: MESA.mesa };

const imagenVisor = { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" as const, display: "block" };

const sinVista = { padding: "24px" };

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
