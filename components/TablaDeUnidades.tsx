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
  limpiarTipo,
  TIPOS_DE_UNIDAD,
  type DatosDeUnidad,
  type EstadoDeUnidad,
  type MedidaDeUnidad,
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
}) {
  const router = useRouter();
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState("");
  // Lo cambiado en esta visita, por clave, para verlo enseguida.
  const [cambios, setCambios] = useState<Record<string, Datos>>({});
  // El precio mientras se escribe: se guarda al salir del campo.
  const [precios, setPrecios] = useState<Record<string, string>>({});

  const datosDe = (f: FilaDeLaTabla) => cambios[f.clave] ?? f.datos;
  // La tipología nueva mientras se escribe, en la unidad donde se eligió
  // "Agregar tipología…" (pedido del usuario, 15/12/2026).
  const [tipologia, setTipologia] = useState<{ clave: string; texto: string } | null>(null);
  // Los tipos para elegir: los de siempre y los que ya usa la obra.
  const tipos = [...TIPOS_DE_UNIDAD] as string[];
  for (const f of [...filas, ...fuera]) {
    const tipo = datosDe(f).tipo;
    if (!tipos.some((t) => t.toLocaleLowerCase("es") === tipo.toLocaleLowerCase("es"))) tipos.push(tipo);
  }
  const ponerTipologia = (f: FilaDeLaTabla) => {
    if (!tipologia || tipologia.clave !== f.clave) return;
    const escrito = limpiarTipo(tipologia.texto);
    setTipologia(null);
    if (!escrito) return;
    // Si ya existe con otras mayúsculas, se usa la que está.
    const tipo = tipos.find((t) => t.toLocaleLowerCase("es") === escrito.toLocaleLowerCase("es")) ?? escrito;
    if (tipo !== datosDe(f).tipo) cambiar(f, { tipo });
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
          {tipologia?.clave === f.clave ? (
            <input
              autoFocus
              value={tipologia.texto}
              onChange={(e) => setTipologia({ clave: f.clave, texto: e.target.value })}
              onBlur={() => ponerTipologia(f)}
              onKeyDown={(e) => {
                if (e.key === "Enter") ponerTipologia(f);
                if (e.key === "Escape") setTipologia(null);
              }}
              maxLength={60}
              placeholder="Tipología"
              aria-label={`Tipología nueva de ${f.rotulo}`}
              style={{ ...campo, width: "130px" }}
            />
          ) : (
            <select
              value={d.tipo}
              onChange={(e) =>
                e.target.value === NUEVA_TIPOLOGIA
                  ? setTipologia({ clave: f.clave, texto: "" })
                  : cambiar(f, { tipo: e.target.value })
              }
              aria-label={`Qué es ${f.rotulo}`}
              style={campo}
            >
              {tipos.map((t) => (
                <option key={t}>{t}</option>
              ))}
              <option value={NUEVA_TIPOLOGIA}>Agregar tipología…</option>
            </select>
          )}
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
          {d.alCosto && <span style={alCostoMarca}>al costo</span>}
          <InputMonto
            value={precios[f.clave] ?? (d.precioUsd === null ? "" : String(d.precioUsd))}
            onChange={(limpio) => setPrecios((p) => ({ ...p, [f.clave]: limpio }))}
            placeholder={calculado === null ? "—" : new Intl.NumberFormat("es-AR").format(calculado)}
            style={{ ...campo, width: "120px", textAlign: "right" }}
          />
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
            </Link>
          ) : (
            <span style={apagado}>—</span>
          )}
        </td>
        {/* El saldo en su columna, así la fila no crece (pedido del usuario,
            15/12/2026); saldado, dice Pagado. */}
        <td style={{ ...ui.tdRight, whiteSpace: "nowrap" }}>
          {!comprador || comprador.sinCompromiso ? (
            <span style={apagado}>—</span>
          ) : comprador.restaUsd > 0 ? (
            // La deuda, en el rojo de "Vendida", para verla de un vistazo.
            <span style={{ color: COLOR_DE_ESTADO.Vendida, fontWeight: 600 }}>{formatUSD(comprador.restaUsd)}</span>
          ) : (
            <span style={{ color: ui.VERDE, fontWeight: 600 }}>Pagado</span>
          )}
        </td>
        {/* Borrar, sólo en las que ya no están en el plano. */}
        {!f.medida && (
          <td style={{ ...ui.td, width: "28px" }}>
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
          </td>
        )}
      </tr>
    );
  };

  const encabezado = (conBorrar: boolean) => (
    <thead>
      <tr>
        <th style={ui.th}>Unidad</th>
        <th style={{ ...ui.th, ...centrado }}>Tipo</th>
        <th style={ui.thRight}>Cubierta</th>
        <th style={ui.thRight}>Semicub.</th>
        <th style={ui.thRight}>Descub.</th>
        <th style={ui.thRight}>Venta</th>
        <th style={{ ...ui.th, ...centrado }}>Precio US$</th>
        <th style={{ ...ui.th, ...centrado }}>Estado</th>
        <th style={{ ...ui.th, ...centrado }}>Comprador</th>
        <th style={ui.thRight}>Cobrado</th>
        <th style={ui.thRight}>Saldo</th>
        {conBorrar && <th style={ui.th}></th>}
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
            {encabezado(false)}
            <tbody>{filas.map(renglon)}</tbody>
          </table>
        )}
      </section>

      {fuera.length > 0 && (
        <>
          <h3 style={{ ...ui.sectionTitle, marginTop: "24px" }}>Ya no están en el plano</h3>
          <section style={{ ...ui.panel, overflowX: "auto" }}>
            <table style={ui.table}>
              {encabezado(true)}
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

const alCostoMarca = { fontSize: "11px", color: "#5B6470", marginRight: "6px" };

/** La opción del tipo que abre el campo para escribir una tipología propia. */
const NUEVA_TIPOLOGIA = "__nueva__";
