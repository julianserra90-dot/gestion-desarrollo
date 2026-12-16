"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import InputMonto from "@/components/InputMonto";
import * as ui from "@/components/ui";
import { formatM2, formatUSD } from "@/lib/format";
import {
  COLOR_DE_ESTADO,
  ESTADOS_DE_UNIDAD,
  precioAlCosto,
  precioCalculado,
  TIPOS_DE_UNIDAD,
  type DatosDeUnidad,
  type EstadoDeUnidad,
  type MedidaDeUnidad,
  type TipoDeUnidad,
} from "@/lib/unidades-funcionales";

type Datos = Omit<DatosDeUnidad, "id"> & { id: string | null };

export type FilaDeLaTabla = {
  clave: string;
  rotulo: string;
  /** Null: ya no está en el plano. */
  medida: MedidaDeUnidad | null;
  datos: Datos;
};

type Comprador = {
  id: string;
  nombre: string;
  tipo: string;
  aportadoUsd: number;
  restaUsd: number;
  sinCompromiso: boolean;
};

/**
 * La tabla de las unidades: lo que mide cada una sale del plano y no se
 * toca acá; el tipo, el precio, el estado y el comprador se cambian en la
 * fila y se guardan solos.
 */
export default function TablaDeUnidades({
  obraId,
  obraSlug,
  valorM2,
  costoM2Venta,
  filas,
  fuera,
  compradores,
  guardar,
  borrar,
  subirImagen,
}: {
  obraId: string;
  obraSlug: string;
  valorM2: number | null;
  /** Lo que cuesta cada m² de venta: el valor de las unidades al costo. */
  costoM2Venta: number | null;
  filas: FilaDeLaTabla[];
  fuera: FilaDeLaTabla[];
  compradores: Comprador[];
  guardar: (obraId: string, datos: Datos) => Promise<{ error?: string; id?: string }>;
  borrar: (id: string) => Promise<{ error?: string }>;
  subirImagen: (formData: FormData) => Promise<{ error?: string; id?: string; imagenDriveId?: string }>;
}) {
  const router = useRouter();
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState("");
  // Lo cambiado en esta visita, por clave, para verlo enseguida.
  const [cambios, setCambios] = useState<Record<string, Datos>>({});
  // El precio mientras se escribe: se guarda al salir del campo.
  const [precios, setPrecios] = useState<Record<string, string>>({});

  const datosDe = (f: FilaDeLaTabla) => cambios[f.clave] ?? f.datos;
  // La unidad cuya imagen se está subiendo.
  const [subiendo, setSubiendo] = useState<string | null>(null);

  // La imagen de la unidad, para el resumen del comprador (pedido del
  // usuario, 15/12/2026): se elige y se sube en el momento.
  const elegirImagen = (f: FilaDeLaTabla, archivo: File | undefined) => {
    if (!archivo) return;
    const d = datosDe(f);
    const fd = new FormData();
    fd.set("obra_id", obraId);
    fd.set("slug", obraSlug);
    fd.set("datos", JSON.stringify(d));
    fd.set("imagen", archivo);
    setSubiendo(f.clave);
    iniciar(async () => {
      const r = await subirImagen(fd);
      setSubiendo(null);
      if (r.error) return setError(r.error);
      setError("");
      setCambios((c) => ({ ...c, [f.clave]: { ...d, id: r.id ?? d.id, imagenDriveId: r.imagenDriveId } }));
      router.refresh();
    });
  };

  const cambiar = (f: FilaDeLaTabla, parte: Partial<Datos>) => {
    const antes = datosDe(f);
    const nuevos = { ...antes, ...parte };
    // Con comprador, una unidad disponible pasa a vendida: es lo que pasó.
    if (parte.compradorId && nuevos.estado === "Disponible") nuevos.estado = "Vendida";
    setCambios((c) => ({ ...c, [f.clave]: nuevos }));
    iniciar(async () => {
      const r = await guardar(obraId, nuevos);
      if (r.error) {
        setError(r.error);
        setCambios((c) => ({ ...c, [f.clave]: antes }));
        return;
      }
      setError("");
      if (r.id) setCambios((c) => ({ ...c, [f.clave]: { ...nuevos, id: r.id! } }));
      router.refresh();
    });
  };

  const guardarPrecio = (f: FilaDeLaTabla) => {
    const texto = precios[f.clave];
    if (texto === undefined) return;
    setPrecios((p) => {
      const resto = { ...p };
      delete resto[f.clave];
      return resto;
    });
    const precioUsd = texto.trim() === "" ? null : Number(texto);
    const d = datosDe(f);
    // Un precio escrito en una unidad al costo la pasa a pactada.
    if (d.alCosto && precioUsd !== null) cambiar(f, { precioUsd, alCosto: false });
    else if (precioUsd !== d.precioUsd) cambiar(f, { precioUsd });
  };

  const quitar = (f: FilaDeLaTabla) => {
    const id = datosDe(f).id;
    if (!id) return;
    iniciar(async () => {
      const r = await borrar(id);
      if (r.error) return setError(r.error);
      setError("");
      router.refresh();
    });
  };

  const renglon = (f: FilaDeLaTabla) => {
    const d = datosDe(f);
    const calculado = d.alCosto ? precioAlCosto(f.medida, costoM2Venta) : precioCalculado(f.medida, valorM2);
    const comprador = compradores.find((c) => c.id === d.compradorId) ?? null;
    return (
      <tr key={f.clave}>
        <td style={{ ...ui.td, fontWeight: 600, whiteSpace: "nowrap" }}>{f.rotulo}</td>
        <td style={celdaCampo}>
          <label title={d.imagenDriveId ? "Cambiar la imagen" : "Subir una imagen de la unidad"} style={miniatura}>
            {subiendo === f.clave ? (
              <span style={apagado}>…</span>
            ) : d.imagenDriveId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/archivos/${d.imagenDriveId}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <span style={apagado}>+</span>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={ocupado}
              onChange={(e) => {
                elegirImagen(f, e.target.files?.[0]);
                e.target.value = "";
              }}
              style={{ display: "none" }}
            />
          </label>
        </td>
        <td style={celdaCampo}>
          <select
            value={d.tipo}
            onChange={(e) => cambiar(f, { tipo: e.target.value as TipoDeUnidad })}
            aria-label={`Qué es ${f.rotulo}`}
            style={campo}
          >
            {TIPOS_DE_UNIDAD.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </td>
        {f.medida ? (
          <>
            <td style={ui.tdRight}>{m2(f.medida.cubierta.area)}</td>
            <td style={ui.tdRight}>{m2(f.medida.semicubierta.area)}</td>
            <td style={ui.tdRight}>{m2(f.medida.descubierta.area)}</td>
            <td style={{ ...ui.tdRight, fontWeight: 600 }}>{formatM2(f.medida.venta)}</td>
          </>
        ) : (
          <td colSpan={4} style={{ ...ui.td, ...apagado, textAlign: "center" }}>
            ya no está en el plano
          </td>
        )}
        <td style={celdaCampo} onBlur={() => guardarPrecio(f)}>
          <InputMonto
            value={precios[f.clave] ?? (d.precioUsd === null ? "" : String(d.precioUsd))}
            onChange={(limpio) => setPrecios((p) => ({ ...p, [f.clave]: limpio }))}
            placeholder={calculado === null ? "—" : new Intl.NumberFormat("es-AR").format(calculado)}
            style={{ ...campo, width: "120px", textAlign: "right" }}
          />
          {d.alCosto && <span style={alCostoMarca}>al costo</span>}
        </td>
        <td style={celdaCampo}>
          <span style={{ ...punto, background: COLOR_DE_ESTADO[d.estado] }} />
          <select
            value={d.estado}
            onChange={(e) => cambiar(f, { estado: e.target.value as EstadoDeUnidad })}
            aria-label={`Estado de ${f.rotulo}`}
            style={{ ...campo, color: COLOR_DE_ESTADO[d.estado], fontWeight: 600 }}
          >
            {ESTADOS_DE_UNIDAD.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </td>
        <td style={celdaCampo}>
          <select
            value={d.compradorId ?? ""}
            onChange={(e) => cambiar(f, { compradorId: e.target.value || null })}
            aria-label={`Comprador de ${f.rotulo}`}
            style={{ ...campo, maxWidth: "190px" }}
          >
            <option value="">—</option>
            {["Comprador", "Inversor"].map((tipo) => {
              const deEste = compradores.filter((c) => (tipo === "Comprador" ? c.tipo === tipo : c.tipo !== "Comprador"));
              return (
                deEste.length > 0 && (
                  <optgroup key={tipo} label={tipo === "Comprador" ? "Compradores" : "Inversores"}>
                    {deEste.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </optgroup>
                )
              );
            })}
          </select>
        </td>
        <td style={ui.tdRight}>
          {comprador ? (
            <Link href={`/obras/${obraSlug}/inversores/${comprador.id}`} style={enlace}>
              {formatUSD(comprador.aportadoUsd)}
              {!comprador.sinCompromiso && comprador.restaUsd > 0 && (
                <span style={{ ...apagado, display: "block" }}>resta {formatUSD(comprador.restaUsd)}</span>
              )}
            </Link>
          ) : (
            <span style={apagado}>—</span>
          )}
        </td>
        <td style={{ ...ui.td, width: "28px" }}>
          {!f.medida && (
            <button
              type="button"
              onClick={() => quitar(f)}
              disabled={ocupado}
              title="Borrar lo cargado de esta unidad"
              aria-label={`Borrar ${f.rotulo}`}
              style={botonBorrar}
            >
              ×
            </button>
          )}
        </td>
      </tr>
    );
  };

  const encabezado = (
    <thead>
      <tr>
        <th style={ui.th}>Unidad</th>
        <th style={{ ...ui.th, ...centrado }}>Imagen</th>
        <th style={{ ...ui.th, ...centrado }}>Tipo</th>
        <th style={ui.thRight}>Cubierta</th>
        <th style={ui.thRight}>Semicub.</th>
        <th style={ui.thRight}>Descub.</th>
        <th style={ui.thRight}>Venta</th>
        <th style={{ ...ui.th, ...centrado }}>Precio US$</th>
        <th style={{ ...ui.th, ...centrado }}>Estado</th>
        <th style={{ ...ui.th, ...centrado }}>Comprador</th>
        <th style={ui.thRight}>Cobrado</th>
        <th style={ui.th}></th>
      </tr>
    </thead>
  );

  return (
    <>
      {error && <p style={textoError}>{error}</p>}
      <section style={{ ...ui.panel, overflowX: "auto" }}>
        {filas.length === 0 ? (
          <p style={ui.vacio}>
            Todavía no hay unidades. En Plantas, modo Venta, cada superficie dice de qué unidad es.
          </p>
        ) : (
          <table style={ui.table}>
            {encabezado}
            <tbody>{filas.map(renglon)}</tbody>
          </table>
        )}
      </section>

      {fuera.length > 0 && (
        <>
          <h3 style={{ ...ui.sectionTitle, marginTop: "24px" }}>Ya no están en el plano</h3>
          <section style={{ ...ui.panel, overflowX: "auto" }}>
            <table style={ui.table}>
              {encabezado}
              <tbody>{fuera.map(renglon)}</tbody>
            </table>
          </section>
        </>
      )}
    </>
  );
}

/** Los m², sin nada en cero: una cochera no tiene semicubierta. */
function m2(valor: number) {
  return valor > 0.005 ? formatM2(valor) : <span style={apagado}>—</span>;
}

const centrado = { textAlign: "center" as const };

const celdaCampo = { ...ui.td, padding: "6px", textAlign: "center" as const, whiteSpace: "nowrap" as const };

const campo = {
  ...ui.input,
  padding: "6px 8px",
  fontSize: "13px",
  width: "auto",
};

const punto = {
  display: "inline-block",
  width: "8px",
  height: "8px",
  borderRadius: "50%",
  marginRight: "6px",
  verticalAlign: "middle",
};

const miniatura = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "38px",
  margin: "0 auto",
  borderRadius: "6px",
  border: "1px dashed #d4d4d4",
  overflow: "hidden",
  cursor: "pointer",
  background: "#F7F8F9",
};

const apagado = { color: "#8B939E", fontSize: "12px" };

const enlace = { color: "inherit", textDecoration: "none" };

const botonBorrar = {
  background: "none",
  border: "none",
  color: "#8B939E",
  fontSize: "16px",
  cursor: "pointer",
};

const textoError = { color: ui.ROJO, fontSize: "14px", margin: "0 0 12px" };

const alCostoMarca = {
  display: "block",
  marginTop: "2px",
  fontSize: "11px",
  color: "#5B6470",
  textAlign: "right" as const,
};
