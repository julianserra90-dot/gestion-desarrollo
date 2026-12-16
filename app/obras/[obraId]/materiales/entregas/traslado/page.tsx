import Link from "next/link";
import AppShell from "@/components/AppShell";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import CantidadEnColumna from "@/components/CantidadEnColumna";
import * as ui from "@/components/ui";
import { getEntregasDeObra, guardadoEn } from "@/lib/entregas";
import { formatCantidad } from "@/lib/entregas-calculo";
import { getObraPorSlug } from "@/lib/obras";
import { crearTraslado } from "../actions";

/**
 * Llevar de un depósito a la obra: la lista de lo que la obra tiene guardado
 * ahí, compra por compra, y cuánto se lleva de cada cosa.
 */
export default async function TrasladoPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string }>;
  searchParams: Promise<{ deposito?: string; error?: string }>;
}) {
  const { obraId } = await params;
  const { deposito: depositoId, error } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const todo = await getEntregasDeObra(obra.id);
  const deposito = todo.depositos.find((d) => d.id === depositoId);
  if (!deposito) {
    return <AppShell>Depósito no encontrado</AppShell>;
  }
  const guardado = guardadoEn(todo, deposito.id);
  const volver = `/obras/${obra.slug}/materiales/entregas`;

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="materiales" />}>
      <ObraHeader obra={obra} activeSection="materiales" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{deposito.nombre}</p>
        <h2 style={ui.pageTitle}>Llevar a obra</h2>
      </section>

      <form action={crearTraslado}>
        <input type="hidden" name="slug" value={obra.slug} />
        <input type="hidden" name="obra_id" value={obra.id} />
        <input type="hidden" name="deposito_id" value={deposito.id} />

        {error && <p style={errorBox}>{error}</p>}

        <div style={ui.panel}>
          <div style={grid}>
            <label style={field}>
              <span style={labelCampo}>Fecha</span>
              <input
                type="date"
                name="fecha"
                defaultValue={new Date().toISOString().slice(0, 10)}
                required
                style={ui.input}
              />
            </label>
            <label style={field}>
              <span style={labelCampo}>Nº de remito</span>
              <input type="text" name="numero" placeholder="Opcional" style={ui.input} />
            </label>
            <label style={field}>
              <span style={labelCampo}>Foto o archivo</span>
              <input type="file" name="archivo" accept="image/*,application/pdf" style={ui.input} />
            </label>
          </div>

          {guardado.length === 0 ? (
            <p style={{ ...ui.vacio, marginTop: "20px" }}>No hay nada de esta obra en el depósito.</p>
          ) : (
            <table className="tabla-fija" style={{ ...ui.table, tableLayout: "fixed", marginTop: "20px" }}>
              <colgroup>
                <col />
                <col />
                <col style={{ width: "110px" }} />
                <col style={{ width: "140px" }} />
                <col style={{ width: "80px" }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={ui.th}>Material</th>
                  <th style={ui.th}>Compra</th>
                  <th style={ui.thRight}>Hay</th>
                  <th style={ui.thRight}>Se lleva</th>
                  <th style={ui.th}>Unidad</th>
                </tr>
              </thead>
              <tbody>
                {guardado.map((g) => (
                  <tr key={`${g.gastoId}-${g.materialId}`}>
                    <td style={ui.td}>{g.material}</td>
                    <td style={ui.td}>{g.compra}</td>
                    <td style={ui.tdRight}>{formatCantidad(g.cantidad)}</td>
                    <td style={ui.celdaDeCantidad}>
                      <CantidadEnColumna
                        name={`llevar_${g.gastoId}_${g.materialId}`}
                        etiqueta={`Cantidad de ${g.material} que se lleva`}
                      />
                    </td>
                    <td style={ui.td}>{g.unidad}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <label style={{ ...field, marginTop: "20px" }}>
            <span style={labelCampo}>Observaciones</span>
            <textarea name="observaciones" placeholder="Opcional" style={textarea} />
          </label>
        </div>

        <div style={acciones}>
          <Link href={volver} style={ui.secondaryButton}>
            Cancelar
          </Link>
          <button type="submit" style={ui.button}>
            Guardar traslado
          </button>
        </div>
      </form>
    </AppShell>
  );
}

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "20px",
};

const field = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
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
