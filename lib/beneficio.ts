/**
 * El beneficio estimado de un desarrollo: lo que se espera vender contra lo
 * que se espera gastar.
 *
 * Sin base de datos: son cuentas sobre números que ya vienen calculados.
 *
 * Todo en dólares, como el resto del negocio inmobiliario. El costo son las
 * dos patas que se pagan de verdad: la obra —el objetivo por m² llevado a toda
 * la superficie de construcción— y el terreno. La venta sale del valor por m²
 * **vendible**, que es lo que se cobra.
 *
 * El costo de obra se mide contra el **objetivo**, no contra lo cotizado ni lo
 * gastado, y es a propósito: es el número con el que se decidió arrancar, está
 * completo desde el día uno y no se mueve. Lo aprobado hoy cubre sólo la mano
 * de obra —casi ningún material se cotiza— y lo gastado sube mientras la obra
 * avanza; con cualquiera de los dos el beneficio saldría inflado.
 */

export type Beneficio = {
  /** Lo que se espera cobrar: valor por m² vendible por la superficie de venta. */
  ventaUsd: number;
  /** El objetivo por m² llevado a toda la superficie de construcción. */
  costoObraUsd: number;
  /** El terreno: lo pactado más los gastos de la operación. */
  costoTerrenoUsd: number;
  costoTotalUsd: number;
  /** Venta menos costo. Negativo es que el negocio no cierra. */
  beneficioUsd: number;
  /**
   * Cuánto de la venta queda como beneficio, en porcentaje. Sobre la venta y
   * no sobre el costo porque así se habla de un desarrollo: "deja un 30%" es
   * del precio de venta.
   */
  margen: number;
};

export function calcularBeneficio({
  valorVentaM2Usd,
  supVentaM2,
  objetivoM2Usd,
  supConstruccionM2,
  costoTerrenoUsd,
}: {
  valorVentaM2Usd: number | null;
  supVentaM2: number | null;
  objetivoM2Usd: number | null;
  supConstruccionM2: number | null;
  costoTerrenoUsd: number;
}): Beneficio | null {
  // Con cualquiera de las cuatro patas en falta el número no se puede armar, y
  // media cuenta es peor que ninguna: la pantalla dice qué hay que cargar.
  if (
    !valorVentaM2Usd ||
    !supVentaM2 ||
    !objetivoM2Usd ||
    !supConstruccionM2 ||
    valorVentaM2Usd <= 0 ||
    supVentaM2 <= 0 ||
    objetivoM2Usd <= 0 ||
    supConstruccionM2 <= 0
  ) {
    return null;
  }

  const ventaUsd = valorVentaM2Usd * supVentaM2;
  const costoObraUsd = objetivoM2Usd * supConstruccionM2;
  const costoTotalUsd = costoObraUsd + costoTerrenoUsd;
  const beneficioUsd = ventaUsd - costoTotalUsd;

  return {
    ventaUsd,
    costoObraUsd,
    costoTerrenoUsd,
    costoTotalUsd,
    beneficioUsd,
    margen: Math.round((beneficioUsd / ventaUsd) * 100),
  };
}

// ---- Con lo que va pasando --------------------------------------------------
// Pedido del usuario (14/12/2026): "es fundamental que todo funcione como una
// unidad". Además del plan, la cuenta con lo que ya se sabe: la venta sale de
// las unidades y de lo pactado en las fichas de sus compradores, y el costo de
// obra, de lo gastado llevado al 100 % según el avance.

/** Lo mínimo de una unidad para la cuenta. */
export type UnidadParaVenta = {
  estado: string;
  compradorId: string | null;
  /** Su precio de lista: el cargado, o sus m² por el valor del m². */
  precio: number | null;
};

/** Lo mínimo de una ficha para la cuenta. */
export type FichaParaVenta = {
  id: string;
  comprometidoUsd: number;
  comprometidoArs: number;
  aportadoUsd: number;
  aportadoArs: number;
};

export type VentaDeUnidades = {
  /** Lo pactado en dólares con quienes ya tienen unidad. */
  vendidoUsd: number;
  /** Lo pactado en pesos con ellos, a valores de la firma. */
  vendidoArs: number;
  /** Esos pesos al dólar de hoy. Null sin cotización. */
  vendidoArsEnUsd: number | null;
  /** Las que no tienen dueño, a su precio de lista. */
  porVenderUsd: number;
  /** Venta total en dólares: lo pactado más lo que falta vender. */
  totalUsd: number;
  cobradoUsd: number;
  cobradoArs: number;
  conDueno: number;
  libres: number;
  noALaVenta: number;
  /** Libres sin precio: ni cargado ni valor del m² en la obra. */
  sinPrecio: number;
};

/**
 * La venta según las unidades. Una unidad con dueño vale lo que firmó su
 * ficha (si firmó por algo; si no, su precio de lista), y cada ficha se
 * cuenta una vez aunque tenga varias unidades. Las libres, a lista; las que
 * no se venden, nada. Los pesos pactados se pasan al dólar de hoy sólo para
 * sumar: en la ficha siguen siendo pesos.
 */
export function ventaDeUnidades(
  unidades: UnidadParaVenta[],
  fichas: FichaParaVenta[],
  dolarHoy: number | null
): VentaDeUnidades {
  const conDueno = unidades.filter((u) => u.compradorId !== null);
  const libres = unidades.filter((u) => u.compradorId === null && u.estado !== "No a la venta");
  const ids = [...new Set(conDueno.map((u) => u.compradorId as string))];

  let vendidoUsd = 0;
  let vendidoArs = 0;
  let cobradoUsd = 0;
  let cobradoArs = 0;
  for (const id of ids) {
    const ficha = fichas.find((f) => f.id === id);
    const suyas = conDueno.filter((u) => u.compradorId === id);
    if (ficha && (ficha.comprometidoUsd > 0 || ficha.comprometidoArs > 0)) {
      vendidoUsd += ficha.comprometidoUsd;
      vendidoArs += ficha.comprometidoArs;
    } else {
      vendidoUsd += suyas.reduce((t, u) => t + (u.precio ?? 0), 0);
    }
    cobradoUsd += ficha?.aportadoUsd ?? 0;
    cobradoArs += ficha?.aportadoArs ?? 0;
  }

  const vendidoArsEnUsd = vendidoArs === 0 ? 0 : dolarHoy ? vendidoArs / dolarHoy : null;
  const porVenderUsd = libres.reduce((t, u) => t + (u.precio ?? 0), 0);

  return {
    vendidoUsd,
    vendidoArs,
    vendidoArsEnUsd,
    porVenderUsd,
    totalUsd: vendidoUsd + (vendidoArsEnUsd ?? 0) + porVenderUsd,
    cobradoUsd,
    cobradoArs,
    conDueno: conDueno.length,
    libres: libres.length,
    noALaVenta: unidades.filter((u) => u.compradorId === null && u.estado === "No a la venta").length,
    sinPrecio: libres.filter((u) => u.precio === null).length,
  };
}

export type CostoDeObraReal = {
  /** Lo que va a salir la obra si sigue a este ritmo. Null sin avance. */
  proyectadoUsd: number | null;
  gastadoUsd: number;
  aprobadoUsd: number | null;
  avance: number;
};

/**
 * Lo que sale la obra con lo que va pasando: lo gastado más lo que falta
 * construir al valor del plan. Sin avance queda en null: la cuenta usa el plan
 * y lo dice.
 *
 * Antes era lo gastado llevado al 100 % según el avance (lo gastado ÷ avance),
 * y al arrancar disparaba: con 3 % de avance, US$ 76.564 gastados daban una
 * obra de US$ 2,5 millones (pedido del usuario, 15/12/2026: "hay algo que ver
 * que no está bien"). Al principio se compra y se paga por adelantado, así que
 * lo gastado va muy por delante del avance. Sumar lo que falta al valor del
 * plan cuenta lo que ya se gastó de más sin multiplicarlo. Sin plan no hay con
 * qué valuar lo que falta, y queda la regla de tres.
 */
export function costoDeObraReal(
  gastadoUsd: number,
  aprobadoUsd: number | null,
  avance: number,
  planUsd: number | null = null
): CostoDeObraReal {
  return {
    proyectadoUsd: avance > 0 && gastadoUsd > 0 ? proyectarCosto(gastadoUsd, avance, planUsd) : null,
    gastadoUsd,
    aprobadoUsd,
    avance,
  };
}


/**
 * Lo que va a salir en total: lo gastado más lo que falta del plan. Lo usan el
 * Beneficio y el m² proyectado de Estado, para que digan lo mismo.
 */
export function proyectarCosto(gastadoUsd: number, avance: number, planUsd: number | null): number {
  const hecho = Math.min(Math.max(avance, 0), 100) / 100;
  if (planUsd && planUsd > 0) return gastadoUsd + planUsd * (1 - hecho);
  return hecho > 0 ? gastadoUsd / hecho : gastadoUsd;
}