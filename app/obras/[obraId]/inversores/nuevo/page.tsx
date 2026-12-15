import AppShell from "@/components/AppShell";
import InversorForm from "@/components/InversorForm";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { planDePagoDisponible } from "@/lib/inversores";
import { getObraPorSlug } from "@/lib/obras";
import { getUnidadesDeLaObra, unidadesParaElegir } from "@/lib/unidades-de-la-obra";
import { crearInversor } from "../actions";

export default async function NuevoInversorPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { obraId } = await params;
  const { error } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const unidades = unidadesParaElegir(
    await getUnidadesDeLaObra(obra),
    null,
    obra.valor_venta_m2_usd === null ? null : Number(obra.valor_venta_m2_usd)
  );

  return (
    <AppShell
      sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="inversores" />}
    >
      <ObraHeader obra={obra} activeSection="inversores" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{obra.nombre}</p>
        <h2 style={ui.pageTitle}>Nuevo inversor o comprador</h2>
      </section>

      <InversorForm
        action={crearInversor}
        obraId={obra.id}
        slug={obra.slug}
        error={error}
        aportado={{ ars: 0, usd: 0 }}
        unidades={unidades}
        plan={{ tramos: [], disponible: await planDePagoDisponible() }}
      />
    </AppShell>
  );
}
