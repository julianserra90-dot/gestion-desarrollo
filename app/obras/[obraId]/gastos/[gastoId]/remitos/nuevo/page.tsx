import AppShell from "@/components/AppShell";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import RemitoForm from "@/components/RemitoForm";
import * as ui from "@/components/ui";
import { getEntregasDeCompra } from "@/lib/entregas";
import { getMaterialesCatalogo } from "@/lib/materiales";
import { getObraPorSlug } from "@/lib/obras";
import { crearRemito } from "../actions";
import { leerCompra } from "../compra";

export default async function NuevoRemitoPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; gastoId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { obraId, gastoId } = await params;
  const { error } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const [compra, materiales, entregas] = await Promise.all([
    leerCompra(obra.id, gastoId),
    getMaterialesCatalogo(),
    getEntregasDeCompra(obra.id, gastoId),
  ]);

  if (!compra) {
    return <AppShell>Compra no encontrada</AppShell>;
  }

  // Arranca con lo que falta llegar: lo más común es que el remito lo traiga.
  const pendientes = (entregas.compra?.materiales ?? []).filter((m) => m.pendiente > 0);

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="gastos" />}>
      <ObraHeader obra={obra} activeSection="gastos" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{compra.titulo}</p>
        <h2 style={ui.pageTitle}>Nuevo remito</h2>
      </section>

      <RemitoForm
        action={crearRemito}
        slug={obra.slug}
        gastoId={compra.id}
        rubroNombre={compra.rubro}
        materiales={materiales}
        depositos={entregas.depositos}
        conPrecio={compra.esAcopio}
        itemsIniciales={pendientes.map((m) => ({
          materialId: m.materialId,
          cantidad: String(m.pendiente),
          precio: "",
        }))}
        error={error}
      />
    </AppShell>
  );
}
