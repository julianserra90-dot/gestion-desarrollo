// SÓLO SERVIDOR.
import { metrosPorPixel } from "@/lib/planta-dibujo";
import {
  TIPOS_DE_SUPERFICIE,
  medirSuperficies,
  porcentajesDeLaObra,
  sumarMedidas,
  type MedidasDeSuperficies,
  type PorcentajesDeVenta,
} from "@/lib/planta-superficies";
import { getPisos, getPlantas } from "@/lib/plantas";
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
  const [plantas, pisos] = await Promise.all([getPlantas(obraId), getPisos(obraId)]);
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
  // Las plantas que son el edificio: las que usa algún piso, o todas si los
  // pisos no se definieron (menos una que sólo tiene el lote: es la
  // implantación, no un piso). Las que de éstas no miden venta ni obra,
  // faltan marcar.
  const conPisos = new Set(pisos.map((p) => p.plantaId).filter(Boolean));
  const soloLote = (p: (typeof plantas)[number]) =>
    p.dibujo.superficies.length > 0 && p.dibujo.superficies.every((s) => s.clase === "lote");
  const delEdificio =
    conPisos.size > 0 ? plantas.filter((p) => conPisos.has(p.id)) : plantas.filter((p) => !soloLote(p));
  const faltan = delEdificio
    .filter((p) => !porPlanta.some((m) => m.id === p.id && m.medidas.obraDesde !== null))
    .map((p) => ({ id: p.id, nombre: p.nombre }));
  return { porPlanta, total: sumarMedidas(porPlanta.map((p) => p.medidas)), faltan };
}

/**
 * Rehace los m² de venta, de obra y del lote que salen de las plantas y los guarda en
 * la obra. Se llama después de todo lo que los cambia: guardar una planta
 * (sus contornos, sus pisos iguales), la definición de pisos, borrar una
 * planta y los porcentajes de la obra.
 *
 * Sin superficies marcadas, o con alguna planta del edificio sin marcar,
 * quedan en null: vuelven a valer las cargadas a mano, que nunca se pisan.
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

  const { porPlanta, total, faltan } = await medirSuperficiesDeLaObra(obraId, porcentajesDeLaObra(obra));
  // Sólo con el edificio entero marcado (pedido del usuario, 14/12/2026: con
  // la planta tipo marcada y la baja no, la obra pasaba a medir la mitad y el
  // beneficio daba negativo). Hasta entonces valen las cargadas a mano.
  const hay = porPlanta.some((m) => m.medidas.obraDesde !== null) && faltan.length === 0;
  // La venta, sólo si hay alguna de venta: con el edificio marcado nada más
  // que con construcción, la de venta sigue siendo la de a mano.
  const hayVenta =
    hay && porPlanta.some((m) => TIPOS_DE_SUPERFICIE.some(({ valor }) => m.medidas.porTipo[valor].area > 0));
  const redondo = (n: number) => Math.round(n * 100) / 100;

  const { error } = await supabase
    .from("obras")
    .update({
      sup_venta_plantas_m2: hayVenta ? redondo(total.venta) : null,
      sup_construccion_plantas_m2: hay ? redondo(total.obra) : null,
      // El lote no depende de que esté todo el edificio: es un contorno solo.
      sup_lote_plantas_m2: total.lote > 0 ? redondo(total.lote) : null,
    })
    .eq("id", obraId);
  return error ? { error: error.message } : {};
}
