import AppShell from "@/components/AppShell";
import GastoForm from "@/components/GastoForm";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { getCaja } from "@/lib/caja";
import { getDetalles } from "@/lib/detalles";
import { getCotizacionActual } from "@/lib/dolar";
import { getDepositos } from "@/lib/entregas";
import { getMaterialesCatalogo } from "@/lib/materiales";
import { getObraPorSlug } from "@/lib/obras";
import {
  getPresupuestosConItems,
  getPresupuestosDeObra,
} from "@/lib/presupuestos";
import { getProveedoresDeObra } from "@/lib/proveedores";
import { getRubrosDeObra } from "@/lib/rubros";
import { createClient } from "@/lib/supabase/server";
import { volverSeguro } from "@/lib/volver";
import {
  actualizarGasto,
  anularGasto,
  eliminarGasto,
  restaurarGasto,
} from "../../actions";

export default async function EditarGastoPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; gastoId: string }>;
  searchParams: Promise<{ error?: string; volver?: string }>;
}) {
  const { obraId, gastoId } = await params;
  const { error, volver: volverPedido } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  // Entrando desde la cuenta de un proveedor, guardar y cancelar vuelven ahí.
  const volver = volverSeguro(volverPedido, obra.slug);

  const supabase = await createClient();

  const { data: gasto } = await supabase
    .from("gastos")
    .select(
      "id, fecha, rubro_id, proveedor_id, presupuesto_id, certificado_id, empresa_receptora_id, tipo_gasto, es_acopio, concepto, tipo_pago, tipo_factura, numero_factura, alicuota_iva, precios_con_iva, pesos_con_dolares, empresa_factura_id, monto, caja_ars, caja_usd, cotizacion, cotizacion_manual, monto_usd, moneda, observaciones, empresa_pagadora_id, compartido, comprobante_drive_id, comprobante_nombre, estado"
    )
    .eq("id", gastoId)
    .eq("obra_id", obra.id)
    .maybeSingle();

  if (!gasto) {
    return <AppShell>Gasto no encontrado</AppShell>;
  }

  const [
    rubros,
    { data: socios },
    proveedores,
    presupuestos,
    presupuestosConItems,
    detallesPredefinidos,
  ] = await Promise.all([
    // El rubro del gasto viaja aunque esté desmarcado: si no, desaparecería
    // del desplegable y se perdería al guardar.
    getRubrosDeObra(obra.id),
    supabase
      .from("obra_socios")
      .select("empresa_id, porcentaje, empresas(nombre)")
      .eq("obra_id", obra.id),
    // El proveedor del gasto viaja aunque la obra no lo tenga marcado, por
    // la misma razón que el rubro.
    getProveedoresDeObra(obra.id, [gasto.proveedor_id]),
    getPresupuestosDeObra(obra.id),
    getPresupuestosConItems(obra.id),
    getDetalles("Gasto"),
  ]);

  // El catálogo de materiales y el detalle ya cargado de este gasto.
  const [materiales, { data: items }, { data: facturas }, depositos, { data: remitos }] = await Promise.all([
    getMaterialesCatalogo(),
    supabase
      .from("gasto_materiales")
      .select("material_id, cantidad, precio_unitario")
      .eq("gasto_id", gasto.id)
      .order("orden"),
    // Las facturas, si el gasto se facturó en varias.
    supabase
      .from("gasto_facturas")
      .select(
        "empresa_id, monto, monto_usd, numero, comprobante_drive_id, comprobante_nombre"
      )
      .eq("gasto_id", gasto.id)
      .order("orden"),
    getDepositos(),
    // Cómo está la entrega: con remitos a mano se lleva desde la ficha.
    supabase.from("acopio_retiros").select("automatico, deposito_id").eq("gasto_id", gasto.id),
  ]);
  const automatico = (remitos ?? []).find((r) => r.automatico);
  const entregaInicial = (remitos ?? []).some((r) => !r.automatico)
    ? { modo: "manual" as const, depositoId: null }
    : automatico
      ? { modo: "todo" as const, depositoId: automatico.deposito_id }
      : (items ?? []).length > 0
        ? { modo: "pendiente" as const, depositoId: null }
        : { modo: "todo" as const, depositoId: null };

  const cotizacion = await getCotizacionActual();
  const caja = await getCaja(obra.id);

  const listaSocios = (socios ?? [])
    .map((s) => ({
      empresa_id: s.empresa_id,
      nombre: s.empresas?.nombre ?? "—",
      porcentaje: Number(s.porcentaje),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));

  const anulado = gasto.estado === "Anulado";

  return (
    <AppShell
      sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="gastos" />}
    >
      <ObraHeader obra={obra} activeSection="gastos" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{obra.nombre}</p>
        <h2 style={ui.pageTitle}>Editar gasto</h2>
      </section>

      {anulado && (
        <section style={avisoAnulado}>
          <div>
            <strong>Este gasto está anulado.</strong> No cuenta en los totales
            ni en el balance entre empresas, pero queda registrado.
          </div>

          <form action={restaurarGasto}>
            <input type="hidden" name="gasto_id" value={gasto.id} />
            <input type="hidden" name="slug" value={obra.slug} />
            {volver && <input type="hidden" name="volver" value={volver} />}
            <button type="submit" style={ui.secondaryButton}>
              Reactivar
            </button>
          </form>
        </section>
      )}

      <GastoForm
        action={actualizarGasto}
        obraId={obra.id}
        slug={obra.slug}
        rubros={rubros}
        socios={listaSocios}
        proveedores={proveedores}
        saldosCaja={{ ars: caja.arsSaldo, usd: caja.usdSaldo }}
        presupuestos={presupuestos}
        presupuestosConItems={presupuestosConItems}
        error={error}
        gasto={gasto}
        cotizacion={cotizacion?.promedio ?? null}
        inicioObra={obra.fecha_inicio}
        detallesPredefinidos={detallesPredefinidos}
        materiales={materiales}
        depositos={depositos}
        entregaInicial={entregaInicial}
        itemsIniciales={(items ?? []).map((i) => ({
          materialId: i.material_id,
          cantidad: String(i.cantidad),
          precio: i.precio_unitario === null ? "" : String(i.precio_unitario),
        }))}
        facturasIniciales={(facturas ?? []).map((f) => ({
          empresaId: f.empresa_id,
          // El formulario escribe las facturas en la moneda del papel y las
          // compara contra el monto del gasto en esa misma moneda, así que acá
          // va el monto en dólares si la factura se escribió en dólares.
          // `monto` son pesos siempre; `monto_usd` sólo está cuando aplica.
          monto: Number(f.monto_usd ?? f.monto),
          numero: f.numero,
          comprobanteDriveId: f.comprobante_drive_id,
          comprobanteNombre: f.comprobante_nombre,
        }))}
        textoBoton="Guardar cambios"
        volver={volver}
      />

      <section style={panelRiesgo}>
        <h3 style={ui.sectionTitle}>Dar de baja</h3>

        <p style={{ ...ui.text, marginBottom: "16px" }}>
          <strong>Anular</strong> saca el gasto de los totales pero deja el
          registro, que es lo recomendable cuando hay plata de por medio entre
          socios. <strong>Eliminar</strong> lo borra definitivamente junto con
          su comprobante.
        </p>

        <div style={acciones}>
          {!anulado && (
            <form action={anularGasto}>
              <input type="hidden" name="gasto_id" value={gasto.id} />
              <input type="hidden" name="slug" value={obra.slug} />
            {volver && <input type="hidden" name="volver" value={volver} />}
              <button type="submit" style={ui.secondaryButton}>
                Anular gasto
              </button>
            </form>
          )}

          <form action={eliminarGasto}>
            <input type="hidden" name="gasto_id" value={gasto.id} />
            <input type="hidden" name="slug" value={obra.slug} />
            {volver && <input type="hidden" name="volver" value={volver} />}
            <button type="submit" style={botonPeligro}>
              Eliminar definitivamente
            </button>
          </form>
        </div>
      </section>
    </AppShell>
  );
}

const avisoAnulado = {
  border: "1px solid #1C2026",
  padding: "16px 20px",
  marginBottom: "24px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "16px",
  fontSize: "14px",
};

const panelRiesgo = {
  border: "1px solid #1C2026",
  padding: "24px",
  marginTop: "32px",
};

const acciones = {
  display: "flex",
  gap: "12px",
  flexWrap: "wrap" as const,
};

const botonPeligro = {
  background: "#1C2026",
  color: "#ffffff",
  border: "1px solid #1C2026",
  padding: "12px 18px",
  fontSize: "14px",
  cursor: "pointer",
  whiteSpace: "nowrap" as const,
};
