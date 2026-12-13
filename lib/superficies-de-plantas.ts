// SÓLO SERVIDOR.
import { metrosPorPixel } from "@/lib/planta-dibujo";
import {
  medirSuperficies,
  porcentajesDeLaObra,
  sumarMedidas,
  type MedidasDeSuperficies,
  type PorcentajesDeVenta,
} from "@/lib/planta-superficies";
import { getPlantas } from "@/lib/plantas";
import { createClient } from "@/lib/supabase/server";

/** Lo que dan las superficies marcadas en una planta, ya por sus pisos iguales. */
export type SuperficiesDePlanta = {
  id: string;
  nombre: string;
  repeticiones: number;
  medidas: MedidasDeSuperficies;
};

/**
 * Las superficies de venta de cada planta de la obra y el total. Una planta
 * sin escala no mide: queda afuera, aunque tenga contornos.
 */
export async function medirSuperficiesDeLaObra(obraId: string, porcentajes: PorcentajesDeVenta) {
  const plantas = await getPlantas(obraId);
  const porPlanta: SuperficiesDePlanta[] = plantas.flatMap((p) => {
    const mpp = metrosPorPixel(p.escala);
    if (mpp === null || p.dibujo.superficies.length === 0) return [];
    return [
      {
        id: p.id,
        nombre: p.nombre,
        repeticiones: p.repeticiones,
        medidas: medirSuperficies(p.dibujo.superficies, mpp, porcentajes, p.repeticiones),
      },
    ];
  });
  return { porPlanta, total: sumarMedidas(porPlanta.map((p) => p.medidas)) };
}

/**
 * Rehace los m² de venta y de obra que salen de las plantas y los guarda en
 * la obra. Se llama después de todo lo que los cambia: guardar una planta
 * (sus contornos, sus pisos iguales), la definición de pisos, borrar una
 * planta y los porcentajes de la obra.
 *
 * Sin ninguna superficie marcada quedan en null: vuelven a valer las que se
 * cargaron a mano, que nunca se pisan.
 */
export async function recalcularSuperficiesDeLasPlantas(obraId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: obra, error: alLeer } = await supabase
    .from("obras")
    .select("venta_pct_cubierta, venta_pct_semicubierta, venta_pct_descubierta")
    .eq("id", obraId)
    .maybeSingle();
  if (alLeer) return { error: alLeer.message };
  if (!obra) return { error: "Obra no encontrada." };

  const { porPlanta, total } = await medirSuperficiesDeLaObra(obraId, porcentajesDeLaObra(obra));
  const hay = porPlanta.length > 0;
  const redondo = (n: number) => Math.round(n * 100) / 100;

  const { error } = await supabase
    .from("obras")
    .update({
      sup_venta_plantas_m2: hay ? redondo(total.venta) : null,
      sup_construccion_plantas_m2: hay ? redondo(total.obra) : null,
    })
    .eq("id", obraId);
  return error ? { error: error.message } : {};
}
