/**
 * Las superficies de una obra: construcción y venta.
 *
 * Sin base de datos: lo usan el servidor y los formularios por igual.
 *
 * Son dos números distintos y no se derivan uno del otro. La de construcción es
 * lo que se levanta (con los muros); la de venta es la neta, vendible de las
 * unidades. Un depto vende 35 m² y se construye 36. Con estas dos —más la
 * superficie del lote— salen la incidencia y los valores por m².
 *
 * Cada una sale de las plantas si todas las del edificio tienen superficies
 * marcadas (`lib/planta-superficies.ts`), y si no, de lo cargado a mano en la
 * obra. Las de las plantas mandan: la de a mano queda guardada, sin pisarse, y
 * vuelve si falta marcar alguna planta o se borra todo lo marcado.
 */

/** Los campos de superficie tal como vienen de la obra. */
export type CamposSuperficie = {
  sup_construccion_m2: number | null;
  sup_venta_m2: number | null;
  sup_construccion_plantas_m2?: number | null;
  sup_venta_plantas_m2?: number | null;
};

/** Si las superficies de la obra salen de las plantas y no de lo cargado a mano. */
export function superficiesDesdePlantas(o: CamposSuperficie): boolean {
  return (
    (o.sup_venta_plantas_m2 !== null && o.sup_venta_plantas_m2 !== undefined) ||
    (o.sup_construccion_plantas_m2 !== null && o.sup_construccion_plantas_m2 !== undefined)
  );
}

const positivo = (v: number | null | undefined): number | null => {
  const n = Number(v ?? 0);
  return n > 0 ? n : null;
};

/** Lo que se construye. Null si no se cargó. Cada una por su lado: el
 *  edificio puede estar marcado sólo con construcción y la venta seguir a mano. */
export function superficieConstruccion(o: CamposSuperficie): number | null {
  return o.sup_construccion_plantas_m2 !== null && o.sup_construccion_plantas_m2 !== undefined
    ? positivo(o.sup_construccion_plantas_m2)
    : positivo(o.sup_construccion_m2);
}

/** La neta vendible. Null si no se cargó. */
export function superficieVenta(o: CamposSuperficie): number | null {
  return o.sup_venta_plantas_m2 !== null && o.sup_venta_plantas_m2 !== undefined
    ? positivo(o.sup_venta_plantas_m2)
    : positivo(o.sup_venta_m2);
}

/**
 * La del terreno: la dibujada en una planta, si hay, o la cargada a mano en
 * Lote, que queda guardada y vuelve si se borra el contorno.
 */
export function superficieDelLote(o: {
  lote_superficie_m2: number | null;
  sup_lote_plantas_m2?: number | null;
}): number | null {
  return positivo(o.sup_lote_plantas_m2) ?? positivo(o.lote_superficie_m2);
}
