// SÓLO SERVIDOR.
import { avanceGeneral, getAvancePorRubro } from "@/lib/avances";
import { calcularBeneficio, costoDeObraReal, ventaDeUnidades } from "@/lib/beneficio";
import { getCotizacionActual } from "@/lib/dolar";
import { getLote } from "@/lib/lote";
import type { getObraPorSlug } from "@/lib/obras";
import { porcentajesDeLaObra } from "@/lib/planta-superficies";
import { medirSuperficiesDeLaObra } from "@/lib/superficies-de-plantas";
import { superficieDelLote } from "@/lib/superficies";
import { getTotalesUsd } from "@/lib/totales-usd";
import { getUnidadesDeLaObra } from "@/lib/unidades-de-la-obra";
import { precioDeUnidad } from "@/lib/unidades-funcionales";

type Obra = NonNullable<Awaited<ReturnType<typeof getObraPorSlug>>>;

const positivo = (v: number | string | null | undefined) => {
  const n = Number(v ?? 0);
  return n > 0 ? n : null;
};
const redondo = (n: number) => Math.round(n * 100) / 100;

/**
 * Las superficies de la obra y lo que cuesta el terreno, como los usa la
 * cuenta del plan. Las superficies: del plano si está todo el edificio
 * marcado; si no, las cargadas a mano, y si tampoco hay, lo que haya del
 * plano (avisando).
 */
async function getSuperficiesYTerreno(obra: Obra) {
  const [lote, medidas] = await Promise.all([
    getLote(obra.id, obra.lote_valor_usd, superficieDelLote(obra), obra.lote_vendedor, obra.lote_detalle),
    medirSuperficiesDeLaObra(obra.id, porcentajesDeLaObra(obra)),
  ]);

  const planoCompleto = medidas.porPlanta.length > 0 && medidas.faltan.length === 0;
  const delPlano = medidas.porPlanta.length > 0;
  const supVenta = planoCompleto
    ? positivo(redondo(medidas.total.venta))
    : positivo(obra.sup_venta_m2) ?? (delPlano ? positivo(redondo(medidas.total.venta)) : null);
  const supConstruccion = planoCompleto
    ? positivo(redondo(medidas.total.obra))
    : positivo(obra.sup_construccion_m2) ?? (delPlano ? positivo(redondo(medidas.total.obra)) : null);
  const origenSuperficies: "plano" | "a mano" | "plano a medias" = planoCompleto
    ? "plano"
    : positivo(obra.sup_venta_m2) || positivo(obra.sup_construccion_m2)
      ? "a mano"
      : "plano a medias";

  // El terreno entra por lo pactado —no por lo que se lleva pagado—, más los
  // gastos de la operación: la escribanía también se paga.
  const costoTerrenoUsd = (lote.valorUsd ?? lote.pagadoCompraUsd) + lote.asociadosUsd;

  // Lo que cuesta cada m² de venta: el terreno y la construcción estimada
  // repartidos entre los m² que se venden. Con eso se valúa una unidad al
  // costo (pedido del usuario, 15/12/2026).
  const objetivo = positivo(obra.valor_m2_usd);
  const costoM2VentaUsd =
    supVenta && supConstruccion && objetivo ? (costoTerrenoUsd + objetivo * supConstruccion) / supVenta : null;

  return { lote, medidas, supVenta, supConstruccion, origenSuperficies, costoTerrenoUsd, costoM2VentaUsd };
}

/** Lo que cuesta cada m² de venta de la obra, para las unidades al costo. Null si falta algún dato. */
export async function getCostoDelM2DeVenta(obra: Obra) {
  return (await getSuperficiesYTerreno(obra)).costoM2VentaUsd;
}

/**
 * Todo lo que necesita Beneficio, junto (pedido del usuario, 14/12/2026: "es
 * fundamental que todo funcione como una unidad"). Cada número viene de su
 * pantalla: las superficies, del plano; el terreno, de Lote; la venta, de
 * Unidades y de las fichas de sus compradores; el costo real, de Gastos y del
 * avance. El plan, de lo cargado en la obra.
 */
export async function getBeneficioDeLaObra(obra: Obra) {
  const [
    { lote, medidas, supVenta, supConstruccion, origenSuperficies, costoTerrenoUsd, costoM2VentaUsd },
    totales,
    rubros,
    unidades,
    cotizacion,
  ] = await Promise.all([
    getSuperficiesYTerreno(obra),
    getTotalesUsd(obra.id),
    getAvancePorRubro(obra.id),
    getUnidadesDeLaObra(obra),
    getCotizacionActual(),
  ]);

  const valorM2 = positivo(obra.valor_venta_m2_usd);
  const plan = calcularBeneficio({
    valorVentaM2Usd: valorM2,
    supVentaM2: supVenta,
    objetivoM2Usd: positivo(obra.valor_m2_usd),
    supConstruccionM2: supConstruccion,
    costoTerrenoUsd,
  });

  const venta =
    unidades.enElPlano.length === 0
      ? null
      : ventaDeUnidades(
          unidades.enElPlano.map((f) => ({
            estado: f.datos.estado,
            compradorId: f.datos.compradorId,
            precio: precioDeUnidad(f.datos, f.delPlano?.medida ?? null, valorM2, costoM2VentaUsd),
          })),
          unidades.compradores.map((c) => ({
            id: c.id,
            comprometidoUsd: c.comprometidoUsd,
            comprometidoArs: c.comprometidoArs,
            aportadoUsd: c.aportadoUsd,
            aportadoArs: c.aportadoArs,
          })),
          cotizacion?.promedio ?? null
        );

  // Con plantas sin marcar, sus unidades no existen todavía: los m² que
  // faltan para llegar a la superficie de venta entran al valor del plan, y
  // la pantalla lo dice. Así la venta de hoy no se cae a la mitad.
  const m2DeUnidades = unidades.enElPlano.reduce((t, f) => t + (f.delPlano?.medida.venta ?? 0), 0);
  const sinMarcar =
    venta && medidas.faltan.length > 0 && supVenta && valorM2 && supVenta > m2DeUnidades
      ? { m2: redondo(supVenta - m2DeUnidades), usd: (supVenta - m2DeUnidades) * valorM2 }
      : null;

  const costo = costoDeObraReal(totales.gastadoUsd, totales.aprobadoUsd, avanceGeneral(rubros), plan?.costoObraUsd ?? null);

  // La cuenta de hoy: cada pata con lo real si lo hay, y si no, con el plan.
  const ventaHoy = venta ? venta.totalUsd + (sinMarcar?.usd ?? 0) : plan?.ventaUsd ?? null;
  const costoObraHoy = costo.proyectadoUsd ?? plan?.costoObraUsd ?? null;
  const hoy =
    ventaHoy !== null && ventaHoy > 0 && costoObraHoy !== null
      ? {
          ventaUsd: ventaHoy,
          costoObraUsd: costoObraHoy,
          costoTerrenoUsd,
          costoTotalUsd: costoObraHoy + costoTerrenoUsd,
          beneficioUsd: ventaHoy - costoObraHoy - costoTerrenoUsd,
          margen: Math.round(((ventaHoy - costoObraHoy - costoTerrenoUsd) / ventaHoy) * 100),
          ventaDesdeUnidades: venta !== null,
          costoProyectado: costo.proyectadoUsd !== null,
        }
      : null;

  return {
    superficies: { venta: supVenta, construccion: supConstruccion, origen: origenSuperficies, faltan: medidas.faltan },
    lote,
    costoTerrenoUsd,
    valorM2,
    plan,
    venta,
    sinMarcar,
    costo,
    dolarHoy: cotizacion?.promedio ?? null,
    sinCotizar: totales.sinCotizar,
    hoy,
  };
}
