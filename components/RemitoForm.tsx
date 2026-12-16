"use client";

import Link from "next/link";
import ItemsDeMaterial, {
  type ItemCargado,
  type MaterialOpcion,
} from "@/components/ItemsDeMaterial";
import * as ui from "@/components/ui";

/**
 * Un remito de una compra de materiales: qué llegó, cuándo y adónde (la obra
 * o un depósito), con su número y la foto del papel firmado.
 *
 * El detalle es el mismo componente que el del gasto. En una compra común va
 * sin precio —lo que costó ya lo dice la factura—; en un acopio el precio es
 * opcional y, si falta, se toma del material acopiado.
 */
export default function RemitoForm({
  action,
  slug,
  gastoId,
  rubroNombre,
  materiales,
  depositos,
  conPrecio,
  remito,
  itemsIniciales = [],
  error,
  textoBoton = "Guardar remito",
}: {
  action: (formData: FormData) => void;
  slug: string;
  gastoId: string;
  /** El rubro de la compra, por nombre: su acordeón arranca abierto. */
  rubroNombre: string;
  materiales: MaterialOpcion[];
  depositos: { id: string; nombre: string }[];
  conPrecio: boolean;
  remito?: {
    id: string;
    fecha: string;
    numero: string | null;
    depositoId: string | null;
    observaciones: string | null;
    archivo: { id: string; nombre: string | null } | null;
  };
  itemsIniciales?: ItemCargado[];
  error?: string;
  textoBoton?: string;
}) {
  const ficha = `/obras/${slug}/gastos/${gastoId}`;
  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gasto_id" value={gastoId} />
      {remito && <input type="hidden" name="remito_id" value={remito.id} />}

      {error && <p style={errorBox}>{error}</p>}

      <div style={ui.panel}>
        <div style={grid}>
          <label style={field}>
            <span style={labelCampo}>Fecha</span>
            <input
              type="date"
              name="fecha"
              defaultValue={remito?.fecha ?? new Date().toISOString().slice(0, 10)}
              required
              style={ui.input}
            />
          </label>

          <label style={field}>
            <span style={labelCampo}>Nº de remito</span>
            <input
              type="text"
              name="numero"
              defaultValue={remito?.numero ?? ""}
              placeholder="0001-00001234"
              style={ui.input}
            />
          </label>

          <label style={field}>
            <span style={labelCampo}>Se entregó en</span>
            <select name="deposito_id" defaultValue={remito?.depositoId ?? ""} style={ui.input}>
              <option value="">La obra</option>
              {depositos.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre}
                </option>
              ))}
            </select>
          </label>

          <label style={field}>
            <span style={labelCampo}>Foto o archivo</span>
            <input type="file" name="archivo" accept="image/*,application/pdf" style={ui.input} />
            {remito?.archivo && (
              <span style={archivoGuardado}>
                <Link
                  href={`/ver/${remito.archivo.id}?volver=${encodeURIComponent(ficha)}`}
                  style={enlace}
                >
                  {remito.archivo.nombre ?? "Ver remito"}
                </Link>
                <label style={quitar}>
                  <input type="checkbox" name="quitar_archivo" /> Quitar
                </label>
              </span>
            )}
          </label>

          <div style={fieldAncho}>
            <span style={labelCampo}>Materiales</span>
            <ItemsDeMaterial
              materiales={materiales}
              rubroNombre={rubroNombre}
              iniciales={itemsIniciales}
              origen="remito"
              sinPrecio={!conPrecio}
            />
          </div>

          <label style={fieldAncho}>
            <span style={labelCampo}>Observaciones</span>
            <textarea
              name="observaciones"
              defaultValue={remito?.observaciones ?? ""}
              placeholder="Opcional"
              style={textarea}
            />
          </label>
        </div>
      </div>

      <div style={acciones}>
        <Link href={ficha} style={ui.secondaryButton}>
          Cancelar
        </Link>
        <button type="submit" style={ui.button}>
          {textoBoton}
        </button>
      </div>
    </form>
  );
}

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "20px",
};

const field = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};

const fieldAncho = {
  ...field,
  gridColumn: "1 / -1",
};

const labelCampo = {
  fontSize: "13px",
  color: "#4A525D",
};

const textarea = {
  ...ui.input,
  minHeight: "80px",
  resize: "vertical" as const,
};

const archivoGuardado = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  fontSize: "13px",
};

const enlace = {
  color: "#1C2026",
  textDecoration: "underline",
};

const quitar = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  color: "#4A525D",
};

const acciones = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  marginTop: "24px",
};

const errorBox = {
  border: "1px solid #1C2026",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};
