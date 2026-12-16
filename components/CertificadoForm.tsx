"use client";

import { useState } from "react";
import BotonConfirmar from "@/components/BotonConfirmar";
import InputMonto from "@/components/InputMonto";
import * as ui from "@/components/ui";
import { montosDelCertificado, type RenglonCertificado } from "@/lib/certificados-calculo";
import { formatMoney } from "@/lib/format";
import { textoFactor } from "@/lib/forma-de-pago";

/**
 * El certificado en borrador: el período, cuánto se certifica de cada rubro y
 * los descuentos, con los montos recalculados mientras se escribe. Los mismos
 * números salen después de `montosDelCertificado` en el servidor: la vista
 * previa no decide nada.
 */
export default function CertificadoForm({
  slug,
  certificadoId,
  desde,
  hasta,
  renglones,
  fondoReparoPct,
  anticipoDescontado,
  anticipoDisponible,
  observaciones,
  accion,
  accionAprobar,
  accionEliminar,
}: {
  slug: string;
  certificadoId: string;
  desde: string;
  hasta: string;
  renglones: RenglonCertificado[];
  fondoReparoPct: number;
  anticipoDescontado: number;
  /** Lo pagado sin certificado que todavía se puede descontar acá. */
  anticipoDisponible: number;
  observaciones: string | null;
  accion: (formData: FormData) => void;
  accionAprobar: (formData: FormData) => void;
  accionEliminar: (formData: FormData) => void;
}) {
  const [avances, setAvances] = useState<Record<string, string>>(
    Object.fromEntries(renglones.map((r) => [r.rubroId, String(r.avancePeriodo)]))
  );
  const [fondo, setFondo] = useState(String(fondoReparoPct));
  const [anticipo, setAnticipo] = useState(String(anticipoDescontado));

  // La columna del CAC, sólo si algún rubro lo lleva.
  const conCac = renglones.some((r) => r.factorCac !== 1);
  const montos = montosDelCertificado({
    renglones: renglones.map((r) => ({
      ...r,
      avancePeriodo: Math.max(0, Number(avances[r.rubroId]?.replace(",", ".")) || 0),
    })),
    fondoReparoPct: Number(fondo) || 0,
    anticipoDescontado: Number(anticipo) || 0,
  });

  return (
    <form action={accion} style={formulario}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="certificado_id" value={certificadoId} />

      <section style={ui.panel}>
        <div style={fechas}>
          <label style={campo}>
            <span style={etiqueta}>Desde</span>
            <input type="date" name="desde" defaultValue={desde} required style={ui.input} />
          </label>
          <label style={campo}>
            <span style={etiqueta}>Hasta</span>
            <input type="date" name="hasta" defaultValue={hasta} required style={ui.input} />
          </label>
          <p style={{ ...ui.note, margin: 0, alignSelf: "end" }}>
            &quot;Avances dice&quot; es el acumulado cargado en Avances hasta el
            cierre. Si cambiás la fecha, se actualiza al guardar.
          </p>
        </div>
      </section>

      <section style={ui.panel}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ ...ui.table, width: "100%" }}>
            <thead>
              <tr>
                <th style={ui.th}>Rubro</th>
                <th style={ui.thRight}>Cotizado</th>
                {conCac && <th style={ui.thRight}>CAC</th>}
                <th style={ui.thRight}>Certificado antes</th>
                <th style={ui.thRight}>Avances dice</th>
                <th style={{ ...ui.th, textAlign: "center" }}>Este período</th>
                <th style={ui.thRight}>Acumulado</th>
                <th style={ui.thRight}>Monto</th>
              </tr>
            </thead>
            <tbody>
              {montos.renglones.map((r) => {
                const acumulado = r.avanceAnterior + r.avancePeriodo;
                // Se certifica distinto de lo que dice Avances: queda a la
                // vista, no se frena (puede ser a propósito).
                const distinto =
                  r.avanceCargado !== null && Math.abs(acumulado - r.avanceCargado) > 0.01;
                return (
                  <tr key={r.rubroId}>
                    <td style={ui.td}>{r.rubro}</td>
                    <td style={ui.tdRight}>{formatMoney(r.cotizado)}</td>
                    {conCac && <td style={ui.tdRight}>{textoFactor(r.factorCac, r.mesCac)}</td>}
                    <td style={ui.tdRight}>{pct(r.avanceAnterior)}</td>
                    <td style={ui.tdRight}>{r.avanceCargado === null ? "—" : pct(r.avanceCargado)}</td>
                    <td style={{ ...ui.td, textAlign: "center", whiteSpace: "nowrap" }}>
                      <input
                        type="number"
                        name={`avance_${r.rubroId}`}
                        value={avances[r.rubroId] ?? ""}
                        onChange={(e) => setAvances({ ...avances, [r.rubroId]: e.target.value })}
                        min={0}
                        max={100 - r.avanceAnterior}
                        step="0.01"
                        required
                        style={{ ...ui.input, width: "90px", textAlign: "center" }}
                      />{" "}
                      %
                    </td>
                    <td style={{ ...ui.tdRight, color: distinto ? ui.ROJO : undefined }}>
                      {pct(acumulado)}
                    </td>
                    <td style={ui.tdRight}>{formatMoney(r.bruto)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {montos.renglones.some(
          (r) => r.avanceCargado !== null && Math.abs(r.avanceAnterior + r.avancePeriodo - r.avanceCargado) > 0.01
        ) && (
          <p style={{ ...ui.note, marginBottom: 0 }}>
            En rojo, el acumulado que no coincide con lo cargado en Avances.
          </p>
        )}
      </section>

      <section style={ui.panel}>
        <div style={pie}>
          <div style={descuentos}>
            <label style={campo}>
              <span style={etiqueta}>Fondo de reparo (%)</span>
              <input
                type="number"
                name="fondo_reparo_pct"
                value={fondo}
                onChange={(e) => setFondo(e.target.value)}
                min={0}
                max={100}
                step="0.01"
                style={{ ...ui.input, width: "120px" }}
              />
            </label>
            <label style={campo}>
              <span style={etiqueta}>Descontar anticipo</span>
              <InputMonto
                name="anticipo_descontado"
                value={anticipo}
                onChange={setAnticipo}
                style={{ ...ui.input, width: "180px" }}
              />
              <span style={ui.note}>
                {anticipoDisponible > 0
                  ? `Pagado sin certificado y sin descontar: ${formatMoney(anticipoDisponible)}`
                  : "No tiene anticipos sin descontar."}
              </span>
            </label>
            <label style={{ ...campo, flex: 1, minWidth: "220px" }}>
              <span style={etiqueta}>Observaciones</span>
              <textarea
                name="observaciones"
                defaultValue={observaciones ?? ""}
                rows={2}
                style={{ ...ui.input, resize: "vertical" }}
              />
            </label>
          </div>

          <Totales montos={montos} />
        </div>
      </section>

      <div style={botones}>
        <BotonConfirmar
          mensaje="¿Borrar este borrador de certificado?"
          formAction={accionEliminar}
          style={ui.secondaryButton}
        >
          Borrar
        </BotonConfirmar>
        <button type="submit" style={ui.secondaryButton}>
          Guardar borrador
        </button>
        <BotonConfirmar
          mensaje="Al aprobarlo queda fijo y se puede pagar. ¿Aprobar el certificado?"
          formAction={accionAprobar}
          style={ui.button}
        >
          Aprobar
        </BotonConfirmar>
      </div>
    </form>
  );
}

/** Los totales del certificado. Los usa también la vista de uno aprobado. */
export function Totales({
  montos,
}: {
  montos: ReturnType<typeof montosDelCertificado>;
}) {
  return (
    <dl style={totales}>
      <dt>Certificado del período</dt>
      <dd>{formatMoney(montos.bruto)}</dd>
      {montos.fondoReparo > 0 && (
        <>
          <dt>Fondo de reparo</dt>
          <dd>− {formatMoney(montos.fondoReparo)}</dd>
        </>
      )}
      {montos.anticipo > 0 && (
        <>
          <dt>Anticipo descontado</dt>
          <dd>− {formatMoney(montos.anticipo)}</dd>
        </>
      )}
      <dt style={{ fontWeight: 700 }}>A pagar</dt>
      <dd style={{ fontWeight: 700 }}>{formatMoney(montos.neto)}</dd>
    </dl>
  );
}

const pct = (n: number) => `${Math.round(n * 100) / 100} %`;

// `minmax(0, 1fr)`: sin eso la grilla toma el ancho de la tabla y la página
// entera se corre de costado en una pantalla angosta.
const formulario = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "20px" };
const fechas = { display: "flex", gap: "16px", flexWrap: "wrap" as const, alignItems: "end" };
const campo = { display: "grid", gap: "6px" };
const etiqueta = { fontSize: "12px", color: "#5B6470" };
const pie = {
  display: "flex",
  gap: "32px",
  flexWrap: "wrap" as const,
  justifyContent: "space-between",
  alignItems: "start",
};
const descuentos = { display: "flex", gap: "16px", flexWrap: "wrap" as const, flex: 1 };
const totales = {
  display: "grid",
  gridTemplateColumns: "auto auto",
  gap: "8px 24px",
  margin: 0,
  fontSize: "14px",
  textAlign: "right" as const,
  minWidth: "280px",
};
const botones = { display: "flex", gap: "10px", justifyContent: "flex-end", flexWrap: "wrap" as const };
