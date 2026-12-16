import Link from "next/link";
import AppShell from "@/components/AppShell";
import CronogramaDePago from "@/components/CronogramaDePago";
import DocumentosDelInversor from "@/components/DocumentosDelInversor";
import ImagenDeUnidad from "@/components/ImagenDeUnidad";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { formatDate, formatM2, formatMoney, formatUSD } from "@/lib/format";
import { getIndicesCac } from "@/lib/computo";
import { DOCUMENTOS_SUGERIDOS, getInversor, getPlanDePago } from "@/lib/inversores";
import { getObraPorSlug } from "@/lib/obras";
import { diaEnBuenosAires } from "@/lib/resumen-de-ficha";
import { createClient } from "@/lib/supabase/server";
import { getUnidadesDeLaObra } from "@/lib/unidades-de-la-obra";
import { getCostoDelM2DeVenta } from "@/lib/beneficio-de-la-obra";
import { COLOR_DE_ESTADO, formaDePrecio, pisoCorto, precioDeUnidad } from "@/lib/unidades-funcionales";

/**
 * La ficha de un inversor o comprador, para leer (pedido del usuario,
 * 15/12/2026: "cuando ingreso a la ficha esta información ya debería estar
 * cargada, salvo que quiera editar el plan de pago; mostraría directamente la
 * cuenta corriente, saldo pendiente, cuotas"). Arriba lo que debe y lo que
 * puso; después su cuenta corriente cuota por cuota, sus unidades y sus
 * cobros. Los datos, las unidades y el plan se cambian en Editar.
 */
export default async function FichaDeInversorPage({
  params,
}: {
  params: Promise<{ obraId: string; inversorId: string }>;
}) {
  const { obraId, inversorId } = await params;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const inversor = await getInversor(obra.id, inversorId);

  if (!inversor) {
    return <AppShell>Inversor no encontrado</AppShell>;
  }

  const supabase = await createClient();

  // Las unidades que compró: la otra punta del vínculo con Unidades (pedido
  // del usuario, 13/12/2026: cada unidad vinculada con su comprador).
  const [unidades, costoM2Venta] = await Promise.all([getUnidadesDeLaObra(obra), getCostoDelM2DeVenta(obra)]);
  const valorM2 = obra.valor_venta_m2_usd === null ? null : Number(obra.valor_venta_m2_usd);
  const suyas = [...unidades.enElPlano, ...unidades.fueraDelPlano]
    .filter((f) => f.datos.compradorId === inversorId)
    .map((f) => ({
      clave: f.clave,
      rotulo:
        f.delPlano?.rotulo ??
        [pisoCorto(unidades.pisos.find((p) => p.numero === f.datos.piso) ?? null), f.datos.nombre].filter(Boolean).join(" "),
      enElPlano: f.delPlano !== null,
      tipo: f.datos.tipo,
      estado: f.datos.estado,
      venta: f.delPlano?.medida.venta ?? null,
      precio: precioDeUnidad(f.datos, f.delPlano?.medida ?? null, valorM2, costoM2Venta),
      forma: formaDePrecio(f.datos),
      datos: f.datos,
    }));

  const [plan, indices] = await Promise.all([getPlanDePago(inversor.id), getIndicesCac()]);

  const { data: aportes } = await supabase
    .from("ingresos")
    .select("id, fecha, concepto, moneda, monto, monto_usd")
    .eq("obra_id", obra.id)
    .eq("inversor_id", inversorId)
    .order("fecha", { ascending: false });

  // Los resúmenes que se le mandaron (pedido del usuario, 15/12/2026: "que se
  // pueda tener un registro"). Sin la migración, la consulta falla y no hay lista.
  const { data: enviados } = await supabase
    .from("resumenes_enviados")
    .select("id, creado_en")
    .eq("inversor_id", inversorId)
    .order("creado_en", { ascending: false });

  // Su boleto, su factura, su escritura (pedido del usuario, 15/12/2026). Sin
  // la migración, la consulta falla y la sección queda vacía.
  const { data: documentos } = await supabase
    .from("inversor_documentos")
    .select("id, tipo, drive_file_id, nombre, mime_type")
    .eq("inversor_id", inversorId)
    .order("creado_en");

  return (
    <AppShell
      sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="inversores" />}
    >
      <ObraHeader obra={obra} activeSection="inversores" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{inversor.tipo}</p>
        <h2 style={ui.pageTitle}>{inversor.nombreCompleto}</h2>
        {inversor.observaciones && <p style={{ ...ui.note, marginTop: "8px" }}>{inversor.observaciones}</p>}
      </section>

      {/* Sin plan de pago no hay cuotas: lo firmado contra lo puesto. */}
      {plan.tramos.length === 0 && (
        <section style={ui.statsGrid}>
          <div style={ui.statCard}>
            <p style={ui.label}>Comprometido</p>
            <Montos ars={inversor.comprometidoArs} usd={inversor.comprometidoUsd} />
          </div>
          <div style={ui.statCard}>
            <p style={ui.label}>Cobrado</p>
            <Montos ars={inversor.aportadoArs} usd={inversor.aportadoUsd} />
          </div>
          <div style={ui.statCard}>
            <p style={ui.label}>Saldo pendiente</p>
            <Montos ars={inversor.restaArs} usd={inversor.restaUsd} color={inversor.restaArs + inversor.restaUsd > 0 ? ui.ROJO : ui.VERDE} />
          </div>
          <div style={ui.statCard}>
            <p style={ui.label}>Plan de pago</p>
            <Link href={`/obras/${obra.slug}/inversores/${inversor.id}/editar`} style={{ ...editarLink, fontSize: "16px" }}>
              Cargar plan
            </Link>
          </div>
        </section>
      )}
      {plan.tramos.length === 0 && (
        <div style={ui.toolbar}>
          <h3 style={ui.sectionTitle}>Cuenta corriente</h3>
          <div style={botones}>
            <Link href={`/obras/${obra.slug}/inversores/${inversor.id}/resumen`} style={ui.secondaryButton}>
              Resumen
            </Link>
            <Link href={`/obras/${obra.slug}/inversores/${inversor.id}/editar`} style={ui.secondaryButton}>
              Editar ficha
            </Link>
            <Link href={`/obras/${obra.slug}/ingresos/nuevo?cobro=${inversor.id}`} style={ui.button}>
              Registrar cobro
            </Link>
          </div>
        </div>
      )}

      {plan.tramos.length > 0 && (
        <CronogramaDePago
          tramos={plan.tramos}
          indices={indices}
          aportado={{ ars: inversor.aportadoArs, usd: inversor.aportadoUsd }}
          cobrarHref={`/obras/${obra.slug}/ingresos/nuevo?cobro=${inversor.id}`}
          editarHref={`/obras/${obra.slug}/inversores/${inversor.id}/editar`}
          resumenHref={`/obras/${obra.slug}/inversores/${inversor.id}/resumen`}
        />
      )}

      {suyas.length > 0 && (
        <>
          <div style={ui.toolbar}>
            <h3 style={ui.sectionTitle}>Sus unidades</h3>
          </div>
          <section style={ui.panel}>
            {/* Anchos fijos (pedido del usuario, 15/12/2026: "que se vea
                ordenado"): los textos a la izquierda y las cifras juntas a la
                derecha. */}
            <table style={tablaFija}>
              <colgroup>
                <col style={{ width: "88px" }} />
                <col style={{ width: "18%" }} />
                <col style={{ width: "15%" }} />
                <col style={{ width: "15%" }} />
                <col style={{ width: "15%" }} />
                <col style={{ width: "14%" }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={ui.th}>Imagen</th>
                  <th style={ui.th}>Unidad</th>
                  <th style={ui.th}>Tipo</th>
                  <th style={ui.th}>Estado</th>
                  <th style={ui.th}>Forma</th>
                  <th style={ui.thRight}>De venta</th>
                  <th style={ui.thRight}>Valor</th>
                </tr>
              </thead>
              <tbody>
                {suyas.map((u) => (
                  <tr key={u.clave}>
                    <td style={{ ...celda, padding: "8px 12px" }}>
                      <ImagenDeUnidad obraId={obra.id} slug={obra.slug} rotulo={u.rotulo} datos={u.datos} />
                    </td>
                    <td style={celda}>
                      {u.enElPlano ? (
                        <Link
                          href={`/obras/${obra.slug}/unidades?unidad=${encodeURIComponent(u.clave)}`}
                          style={{ ...editarLink, fontWeight: 600 }}
                        >
                          {u.rotulo}
                        </Link>
                      ) : (
                        <strong>{u.rotulo}</strong>
                      )}
                    </td>
                    <td style={celda}>{u.tipo}</td>
                    <td style={{ ...celda, color: COLOR_DE_ESTADO[u.estado], fontWeight: 600 }}>{u.estado}</td>
                    <td style={celda}>{u.forma}</td>
                    <td style={celdaDerecha}>{u.venta === null ? "—" : formatM2(u.venta)}</td>
                    <td style={{ ...celdaDerecha, fontWeight: 600 }}>{u.precio === null ? "—" : formatUSD(u.precio)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <DocumentosDelInversor
        slug={obra.slug}
        inversorId={inversor.id}
        sugeridos={DOCUMENTOS_SUGERIDOS}
        documentos={(documentos ?? []).map((d) => ({
          id: d.id,
          tipo: d.tipo,
          driveFileId: d.drive_file_id,
          nombre: d.nombre,
          mimeType: d.mime_type,
        }))}
      />

      <div style={ui.toolbar}>
        <h3 style={ui.sectionTitle}>Sus cobros</h3>
      </div>

      <section style={ui.panel}>
        {(aportes ?? []).length === 0 ? (
          <p style={ui.vacio}>
            Todavía no puso nada. Los aportes se cargan en Ingresos, eligiéndolo
            a él como quien aporta.
          </p>
        ) : (
          <table style={tablaFija}>
            <colgroup>
              <col style={{ width: "140px" }} />
              <col />
              <col style={{ width: "180px" }} />
              <col style={{ width: "88px" }} />
            </colgroup>
            <thead>
              <tr>
                <th style={ui.th}>Fecha</th>
                <th style={ui.th}>Detalle</th>
                <th style={ui.thRight}>Monto</th>
                <th style={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {(aportes ?? []).map((a) => (
                <tr key={a.id}>
                  <td style={{ ...celda, ...compacta }}>{formatDate(a.fecha)}</td>
                  <td style={celda}>{a.concepto}</td>
                  {/* En la moneda en que se aportó, no valuado: es la moneda en
                      la que descuenta. */}
                  <td style={{ ...celdaDerecha, fontWeight: 600 }}>
                    {a.moneda === "USD"
                      ? formatUSD(Number(a.monto_usd ?? 0))
                      : formatMoney(Number(a.monto))}
                  </td>
                  <td style={celdaDerecha}>
                    <Link
                      href={`/obras/${obra.slug}/ingresos/${a.id}/editar`}
                      style={editarLink}
                    >
                      Editar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {(enviados ?? []).length > 0 && (
        <>
          <div style={ui.toolbar}>
            <h3 style={ui.sectionTitle}>Resúmenes enviados</h3>
          </div>
          <section style={ui.panel}>
            <table style={tablaFija}>
              <colgroup>
                <col style={{ width: "140px" }} />
                <col />
                <col style={{ width: "88px" }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={ui.th}>Fecha</th>
                  <th style={ui.th}>Hora</th>
                  <th style={ui.th}></th>
                </tr>
              </thead>
              <tbody>
                {(enviados ?? []).map((e) => (
                  <tr key={e.id}>
                    <td style={{ ...celda, ...compacta }}>{formatDate(diaEnBuenosAires(e.creado_en))}</td>
                    <td style={celda}>
                      {new Date(e.creado_en).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })}
                    </td>
                    <td style={celdaDerecha}>
                      <Link href={`/obras/${obra.slug}/inversores/${inversor.id}/resumen?registro=${e.id}`} style={editarLink}>
                        Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </AppShell>
  );
}

/** Los dos lados de una cifra: sólo el que tiene algo; sin ninguno, cero en pesos. */
function Montos({ ars, usd, color }: { ars: number; usd: number; color?: string }) {
  const s = { ...ui.statNumber, margin: 0, color };
  if (ars <= 0.005 && usd <= 0.005) return <h3 style={s}>{formatMoney(0)}</h3>;
  return (
    <>
      {usd > 0.005 && <h3 style={s}>{formatUSD(usd)}</h3>}
      {ars > 0.005 && <h3 style={s}>{formatMoney(ars)}</h3>}
    </>
  );
}

const botones = { display: "flex", gap: "10px", flexWrap: "wrap" as const };

const compacta = { whiteSpace: "nowrap" as const };

/** Las tablas de la ficha, con columnas de ancho fijo: no bailan según el contenido. */
const tablaFija = { ...ui.table, tableLayout: "fixed" as const };

const celda = { ...ui.td, verticalAlign: "middle" as const, overflowWrap: "anywhere" as const };

const celdaDerecha = { ...celda, textAlign: "right" as const, whiteSpace: "nowrap" as const };

const editarLink = {
  color: "#1C2026",
  fontSize: "14px",
  textDecoration: "underline",
};

