import AppShell from "@/components/AppShell";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import RemitoForm from "@/components/RemitoForm";
import * as ui from "@/components/ui";
import { getDepositos } from "@/lib/entregas";
import { getMaterialesCatalogo } from "@/lib/materiales";
import { getObraPorSlug } from "@/lib/obras";
import { createClient } from "@/lib/supabase/server";
import { actualizarRemito, eliminarRemito } from "../../actions";
import { leerCompra } from "../../compra";

export default async function EditarRemitoPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; gastoId: string; remitoId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { obraId, gastoId, remitoId } = await params;
  const { error } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const supabase = await createClient();
  const [compra, materiales, depositos, { data: remito }] = await Promise.all([
    leerCompra(obra.id, gastoId),
    getMaterialesCatalogo(),
    getDepositos(),
    supabase
      .from("acopio_retiros")
      .select(
        "id, fecha, numero, deposito_id, observaciones, archivo_drive_id, archivo_nombre, acopio_retiro_items(material_id, cantidad, precio_unitario, orden)"
      )
      .eq("id", remitoId)
      .eq("gasto_id", gastoId)
      .maybeSingle(),
  ]);

  if (!compra || !remito) {
    return <AppShell>Remito no encontrado</AppShell>;
  }

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="gastos" />}>
      <ObraHeader obra={obra} activeSection="gastos" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{compra.titulo}</p>
        <h2 style={ui.pageTitle}>Editar remito</h2>
      </section>

      <RemitoForm
        action={actualizarRemito}
        slug={obra.slug}
        gastoId={compra.id}
        rubroNombre={compra.rubro}
        materiales={materiales}
        depositos={depositos}
        conPrecio={compra.esAcopio}
        remito={{
          id: remito.id,
          fecha: remito.fecha,
          numero: remito.numero,
          depositoId: remito.deposito_id,
          observaciones: remito.observaciones,
          archivo: remito.archivo_drive_id
            ? { id: remito.archivo_drive_id, nombre: remito.archivo_nombre }
            : null,
        }}
        itemsIniciales={[...remito.acopio_retiro_items]
          .sort((a, b) => a.orden - b.orden)
          .map((i) => ({
            materialId: i.material_id,
            cantidad: String(i.cantidad),
            // Sólo el precio propio: el que hereda del acopio no se copia,
            // para que siga al acopio si aquél cambia.
            precio: i.precio_unitario === null ? "" : String(i.precio_unitario),
          }))}
        error={error}
        textoBoton="Guardar cambios"
      />

      <section style={panelRiesgo}>
        <h3 style={ui.sectionTitle}>Dar de baja</h3>
        <form action={eliminarRemito}>
          <input type="hidden" name="slug" value={obra.slug} />
          <input type="hidden" name="gasto_id" value={compra.id} />
          <input type="hidden" name="remito_id" value={remito.id} />
          <button type="submit" style={botonPeligro}>
            Eliminar remito
          </button>
        </form>
      </section>
    </AppShell>
  );
}

const panelRiesgo = {
  border: "1px solid #1C2026",
  padding: "24px",
  marginTop: "32px",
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
