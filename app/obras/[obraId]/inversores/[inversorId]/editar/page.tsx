import AppShell from "@/components/AppShell";
import InversorForm from "@/components/InversorForm";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import * as ui from "@/components/ui";
import { getCostoDelM2DeVenta } from "@/lib/beneficio-de-la-obra";
import { getInversor, getPlanDePago } from "@/lib/inversores";
import { getObraPorSlug } from "@/lib/obras";
import { getUnidadesDeLaObra, unidadesParaElegir } from "@/lib/unidades-de-la-obra";
import { actualizarInversor, eliminarInversor } from "../../actions";

/**
 * Editar una ficha: sus datos, sus unidades y su plan de pago. Lo que se lee
 * —la cuenta corriente, las unidades, los cobros— está en la ficha
 * (`../page.tsx`), que es adonde vuelve al guardar.
 */
export default async function EditarInversorPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string; inversorId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { obraId, inversorId } = await params;
  const { error } = await searchParams;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  const inversor = await getInversor(obra.id, inversorId);

  if (!inversor) {
    return <AppShell>Inversor no encontrado</AppShell>;
  }

  // Las unidades para elegir: las suyas y las libres.
  const [unidades, costoM2Venta, plan] = await Promise.all([
    getUnidadesDeLaObra(obra),
    getCostoDelM2DeVenta(obra),
    getPlanDePago(inversor.id),
  ]);
  const valorM2 = obra.valor_venta_m2_usd === null ? null : Number(obra.valor_venta_m2_usd);

  return (
    <AppShell
      sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="inversores" />}
    >
      <ObraHeader obra={obra} activeSection="inversores" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>{obra.nombre}</p>
        <h2 style={ui.pageTitle}>Editar {inversor.nombreCompleto}</h2>
      </section>

      <InversorForm
        action={actualizarInversor}
        obraId={obra.id}
        slug={obra.slug}
        error={error}
        inversor={{
          id: inversor.id,
          tipo: inversor.tipo,
          nombre: inversor.nombre,
          apellido: inversor.apellido,
          comprometido_ars: inversor.comprometidoArs,
          comprometido_usd: inversor.comprometidoUsd,
          observaciones: inversor.observaciones,
        }}
        aportado={{ ars: inversor.aportadoArs, usd: inversor.aportadoUsd }}
        unidades={unidadesParaElegir(unidades, inversor.id, valorM2, costoM2Venta)}
        plan={plan}
        textoBoton="Guardar cambios"
      />

      <section style={panelRiesgo}>
        <h3 style={ui.sectionTitle}>Dar de baja</h3>

        <p style={{ ...ui.text, marginBottom: "16px" }}>
          Se borra la ficha de la agenda. Los aportes ya cargados no se tocan:
          justamente por eso, si tiene alguno la base no deja borrarla. Primero
          hay que resolver esos ingresos.
        </p>

        <form action={eliminarInversor}>
          <input type="hidden" name="inversor_id" value={inversor.id} />
          <input type="hidden" name="slug" value={obra.slug} />
          <button type="submit" style={botonPeligro}>
            Eliminar definitivamente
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
