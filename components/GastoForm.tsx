"use client";

import Link from "next/link";
import { useState } from "react";
import BotonConfirmar from "@/components/BotonConfirmar";
import DetallePredefinido from "@/components/DetallePredefinido";
import InputMonto, { formatearMonto } from "@/components/InputMonto";
import LugarDeEntrega from "@/components/LugarDeEntrega";
import ItemsDeMaterial, {
  type ItemCargado,
  type MaterialOpcion,
} from "@/components/ItemsDeMaterial";
import * as ui from "@/components/ui";
import { tildado, valorDe, type CamposBorrador } from "@/lib/borradores";
import { loPedidoALaCuenta } from "@/lib/repetir-gasto";
import { formatDate, formatMoney, formatPorcentaje, formatUSD } from "@/lib/format";
import { GASTO_COMPARTIDO, repartirPago } from "@/lib/reparto";
import { semanaDeObra } from "@/lib/semanas";

type Socio = { empresa_id: string; nombre: string; porcentaje: number };
type Rubro = {
  id: string;
  nombre: string;
  /** Si la obra lo usa. Los que no, se ofrecen aparte y se activan al guardar. */
  activo: boolean;
  usaMateriales: boolean;
  usaManoObra: boolean;
  usaCombinado: boolean;
};
export type Proveedor = { id: string; nombre: string; tipo: string };

const TIPOS_GASTO = [
  "Materiales",
  "Mano de obra",
  "Mano de obra y materiales",
  "Administrativo",
  "Ajuste de saldo",
];
const AJUSTE = "Ajuste de saldo";
const COMBINADO = "Mano de obra y materiales";

/**
 * Cada tipo de gasto se le paga a una categoría de proveedor distinta:
 * materiales a un proveedor, mano de obra —sola o junto con los materiales—
 * a un contratista, y lo administrativo —impuestos, honorarios, gastos
 * municipales— a la categoría "Varios".
 */
const TIPO_PROVEEDOR: Record<string, string> = {
  Materiales: "Proveedor",
  "Mano de obra": "Contratista",
  [COMBINADO]: "Contratista",
  Administrativo: "Varios",
};

/** A qué casilla del rubro corresponde cada tipo cotizable, para saber si se ofrece. */
const FLAG_DEL_TIPO: Record<string, keyof Rubro> = {
  Materiales: "usaMateriales",
  "Mano de obra": "usaManoObra",
  [COMBINADO]: "usaCombinado",
};

/** Cómo se rotula el desplegable de proveedor según la categoría. */
const PROVEEDOR_LABEL: Record<string, { label: string; placeholder: string }> = {
  Proveedor: { label: "Proveedor", placeholder: "Ej: Corralón Central" },
  Contratista: { label: "Contratista", placeholder: "Ej: Yesería Martínez" },
  Varios: { label: "Varios", placeholder: "Ej: ABL, honorarios agrimensor" },
};

const NUEVO = "__nuevo__";

/**
 * El comprobante define si hay IVA que recuperar. Sólo la factura A lo
 * discrimina; B y C lo tienen adentro o no lo tienen, pero no dan crédito. Sin
 * factura es el efectivo de siempre.
 */
const COMPROBANTES = [
  { valor: "A", label: "Factura A", tipoPago: "Facturado" },
  { valor: "B", label: "Factura B", tipoPago: "Facturado" },
  { valor: "C", label: "Factura C", tipoPago: "Facturado" },
  { valor: "sin", label: "Sin factura (efectivo)", tipoPago: "Efectivo" },
];

const ALICUOTAS = ["21", "10.5"];

export type GastoExistente = {
  id: string;
  fecha: string;
  rubro_id: string | null;
  proveedor_id: string | null;
  presupuesto_id: string | null;
  /** El certificado de obra que paga, si paga uno. */
  certificado_id?: string | null;
  empresa_receptora_id: string | null;
  tipo_gasto: string;
  /** Se pagó hoy y el material entra a la obra después, en retiros. */
  es_acopio: boolean;
  concepto: string | null;
  tipo_pago: string;
  tipo_factura: string | null;
  numero_factura: string | null;
  alicuota_iva: number | null;
  precios_con_iva: boolean;
  /** Se cargó en pesos y los dólares de la cuenta salieron al cambio. */
  pesos_con_dolares: boolean;
  empresa_factura_id: string | null;
  monto: number;
  caja_ars: number;
  caja_usd: number;
  cotizacion: number | null;
  cotizacion_manual: boolean;
  moneda: string;
  monto_usd: number | null;
  observaciones: string | null;
  empresa_pagadora_id: string | null;
  compartido: boolean;
  estado: string;
  comprobante_drive_id: string | null;
  comprobante_nombre: string | null;
};

/**
 * Un borrador que se retoma. No es editar —el gasto todavía no existe—, así
 * que `gasto` sigue vacío y el formulario crea; sólo arranca con lo que tenía.
 */
export type BorradorGasto = {
  id: string;
  campos: CamposBorrador;
  comprobanteDriveId: string | null;
  comprobanteNombre: string | null;
};

/** Una de las facturas de un gasto facturado en varias, al editar. */
export type FacturaCargada = {
  empresaId: string;
  monto: number;
  numero: string | null;
  comprobanteDriveId: string | null;
  comprobanteNombre: string | null;
};

/** Los dos lados de la cuenta de la obra. */
export type SaldosCaja = { ars: number; usd: number };

/** Lo cotizado y lo ya gastado de cada rubro, para avisar si se pasa. */
export type PresupuestoRubro = {
  rubro_id: string;
  tipo: string;
  cotizado: number;
  gastado: number;
  proveedor: string | null;
};

/**
 * Un presupuesto con items cargados, para traerlos a la compra.
 *
 * Es otra cosa que `PresupuestoRubro`, que viene sumado por rubro para avisar
 * si el gasto se pasa: acá hace falta cada presupuesto suelto, porque de uno
 * puntual es de donde se copian los items.
 */
export type PresupuestoConItems = {
  id: string;
  numero: string | null;
  fecha: string;
  monto: number;
  proveedor_id: string;
  items: ItemCargado[];
  /** Lo ya cargado contra este presupuesto, en esta obra. */
  gastos: { id: string; fecha: string; monto: number; tieneItems: boolean }[];
};

/**
 * Lo que ya se cargó contra un presupuesto, sin contar el gasto que se está
 * editando: lo suyo no es "otra factura".
 */
function otrasFacturas(p: PresupuestoConItems, gastoId?: string) {
  return p.gastos.filter((g) => g.id !== gastoId);
}

/**
 * "N° 4636 · 10/02/2026 · $ 9.209.280,90 — ya cargado $ 4.604.640,45".
 *
 * Lo ya cargado va en la etiqueta y no sólo al elegirlo: un proveedor puede
 * partir un presupuesto en dos facturas —una por socia, para repartir el
 * crédito fiscal— y hay que ver desde la lista cuál es el que va por la mitad.
 */
function etiquetaPresupuesto(p: PresupuestoConItems, gastoId?: string) {
  const numero = p.numero ? `N° ${p.numero}` : "Sin número";
  const base = `${numero} · ${formatDate(p.fecha)} · ${formatMoney(p.monto)}`;

  const ya = otrasFacturas(p, gastoId).reduce((acc, g) => acc + g.monto, 0);

  return ya > 0 ? `${base} — ya cargado ${formatMoney(ya)}` : base;
}

export default function GastoForm({
  action,
  obraId,
  slug,
  rubros,
  socios,
  proveedores,
  saldosCaja,
  presupuestos = [],
  presupuestosConItems = [],
  error,
  empresaFija,
  gasto,
  cotizacion,
  inicioObra,
  materiales = [],
  itemsIniciales = [],
  detallesPredefinidos = [],
  facturasIniciales = [],
  textoBoton = "Guardar gasto",
  borrador,
  camposIniciales,
  accionBorrador,
  accionDescartar,
  volver,
  certificado,
  depositos = [],
  entregaInicial,
}: {
  action: (formData: FormData) => void;
  obraId: string;
  slug: string;
  rubros: Rubro[];
  socios: Socio[];
  proveedores: Proveedor[];
  /** Lo que hay hoy en la cuenta de la obra, de cada lado. */
  saldosCaja: SaldosCaja;
  /** Cotizado y gastado por rubro, para avisar si el gasto se pasa. */
  presupuestos?: PresupuestoRubro[];
  /** Los presupuestos con items, para traerlos en vez de recargarlos. */
  presupuestosConItems?: PresupuestoConItems[];
  error?: string;
  /** Si el usuario pertenece a una empresa, el gasto va siempre a su nombre. */
  empresaFija?: string;
  /** Si viene, el formulario edita ese gasto en vez de crear uno nuevo. */
  gasto?: GastoExistente;
  /** Dólar blue de hoy, sólo para la vista previa de la conversión. */
  cotizacion?: number | null;
  /** Arranque de la obra: con eso la fecha elegida dice en qué semana cae. */
  inicioObra?: string | null;
  /** El catálogo de materiales, para el detalle de un gasto de materiales. */
  materiales?: MaterialOpcion[];
  /** El detalle ya cargado, al editar. */
  itemsIniciales?: ItemCargado[];
  /** El catálogo de detalles, para elegir uno en vez de escribirlo. */
  detallesPredefinidos?: string[];
  /** Al editar: las facturas del gasto, si se facturó en más de una. */
  facturasIniciales?: FacturaCargada[];
  textoBoton?: string;
  /** El borrador que se retoma, si se entró por uno. */
  borrador?: BorradorGasto;
  /**
   * Valores con los que arrancar, sin que haya un borrador ni un gasto que
   * editar: hoy, repetir un gasto. Se leen igual que los de un borrador, que
   * es lo que hace que el formulario no tenga que distinguirlos.
   */
  camposIniciales?: CamposBorrador;
  /** Guarda el formulario como está, sin validar nada, para terminarlo después. */
  accionBorrador?: (formData: FormData) => void;
  /** Tira el borrador que se retoma. */
  accionDescartar?: (formData: FormData) => void;
  /**
   * Adónde ir al guardar o cancelar, si no es Gastos: se entró a editar desde
   * la cuenta corriente de un proveedor y se vuelve ahí.
   */
  volver?: string | null;
  /**
   * El certificado de obra que paga este gasto, al entrar por "Pagar" desde
   * él: el gasto queda vinculado y el certificado descuenta lo pagado.
   */
  certificado?: { id: string; numero: number; falta: number } | null;
  /** Dónde se puede entregar una compra además de la obra. */
  depositos?: { id: string; nombre: string }[];
  /**
   * Al editar, cómo está la entrega: "manual" si ya tiene remitos cargados a
   * mano, y entonces el formulario no la ofrece (se maneja desde la ficha).
   */
  entregaInicial?: { modo: "todo" | "pendiente" | "manual"; depositoId: string | null };
}) {
  // Lo que tenía el borrador —o lo que se le precargó—, campo por campo. Al
  // editar un gasto no hay nada de eso: los valores salen de `gasto`.
  const b = gasto ? null : (borrador?.campos ?? camposIniciales ?? null);
  const delBorrador = (clave: string) => valorDe(b, clave);

  // Al editar se muestra el número tal como se cargó: si el gasto se ingresó en
  // dólares, se ve en dólares, no su equivalente en pesos.
  const [monto, setMonto] = useState(
    gasto
      ? String(gasto.moneda === "USD" ? (gasto.monto_usd ?? "") : gasto.monto)
      : (delBorrador("monto") ?? "")
  );
  const [moneda, setMoneda] = useState(gasto?.moneda ?? delBorrador("moneda") ?? "ARS");
  const [fecha, setFecha] = useState(gasto?.fecha ?? delBorrador("fecha") ?? "");
  // Al editar: efectivo -> "sin"; facturado sin tipo cargado (gastos viejos)
  // arranca en A, el caso más común, pero no se guarda hasta que se confirme.
  const [comprobante, setComprobante] = useState(
    gasto
      ? gasto.tipo_pago === "Efectivo"
        ? "sin"
        : (gasto.tipo_factura ?? "A")
      : b
        ? (delBorrador("tipo_factura") ?? "sin")
        : "A"
  );
  const [alicuota, setAlicuota] = useState(
    gasto?.alicuota_iva ? String(gasto.alicuota_iva) : (delBorrador("alicuota_iva") ?? "21")
  );
  // Cómo vienen los precios del detalle de materiales. En una factura A lo
  // normal es que vengan netos, así que arranca destildado; guardado, se
  // respeta lo que se marcó.
  const [preciosConIva, setPreciosConIva] = useState(
    gasto ? gasto.precios_con_iva : tildado(b, "precios_con_iva")
  );
  // Lo que suma el detalle, para compararlo con la factura.
  const [sumaItems, setSumaItems] = useState(0);
  // El titular de la factura arranca vacío y sigue a la pagadora hasta que se
  // elija uno a mano. Así "arranca en la que pagó" sin quedar pegado si después
  // cambia quién pagó.
  const [empresaFactura, setEmpresaFactura] = useState(
    gasto?.empresa_factura_id ?? delBorrador("empresa_factura_id") ?? ""
  );
  // "Entre las socias" ocupa el lugar de una empresa en el desplegable: es otra
  // respuesta a la misma pregunta de quién puso la plata.
  const [pagadora, setPagadora] = useState(
    gasto?.compartido
      ? GASTO_COMPARTIDO
      : (gasto?.empresa_pagadora_id ?? delBorrador("empresa_pagadora_id") ?? empresaFija ?? "")
  );
  const [reemplazar, setReemplazar] = useState(false);
  // El comprobante que ya está en Drive: el del gasto que se edita, o el que
  // se adjuntó al guardar el borrador. Al terminar el borrador pasa al gasto.
  const comprobanteGuardado = gasto?.comprobante_drive_id
    ? { driveId: gasto.comprobante_drive_id, nombre: gasto.comprobante_nombre }
    : !gasto && borrador?.comprobanteDriveId
      ? { driveId: borrador.comprobanteDriveId, nombre: borrador.comprobanteNombre }
      : null;
  const [tipoGasto, setTipoGasto] = useState(
    gasto?.tipo_gasto ?? delBorrador("tipo_gasto") ?? "Materiales"
  );
  // Un acopio se paga hoy y el material entra a la obra después, en retiros
  // con fecha: el detalle de acá es lo que quedó acopiado, no tiene que cerrar
  // con la factura.
  const [esAcopio, setEsAcopio] = useState(gasto?.es_acopio ?? tildado(b, "es_acopio"));
  // Qué llegó de la compra: lo de todos los días es que entra todo junto.
  const [entrega, setEntrega] = useState<string>(
    entregaInicial?.modo ?? delBorrador("entrega") ?? "todo"
  );

  // Facturado en más de una factura: una a nombre de cada socia, por el monto
  // que diga cada papel. El gasto sigue siendo uno; se parte el comprobante.
  const [facturasMultiples, setFacturasMultiples] = useState(
    facturasIniciales.length > 0 || tildado(b, "facturas_multiples")
  );
  const [montoPorFactura, setMontoPorFactura] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        facturasIniciales.map((f) => [f.empresaId, String(f.monto)])
      )
  );
  const [proveedorId, setProveedorId] = useState(
    gasto?.proveedor_id ?? delBorrador("proveedor_id") ?? ""
  );

  // De qué presupuesto se trajeron los items. Al editar arranca en el que
  // quedó guardado, pero **no** se vuelven a traer: los items del gasto son
  // copia propia y ya llegan en `itemsIniciales`.
  const [presupuestoElegido, setPresupuestoElegido] = useState(
    gasto?.presupuesto_id ?? delBorrador("presupuesto_id") ?? ""
  );
  const [itemsTraidos, setItemsTraidos] = useState<ItemCargado[] | null>(null);

  // Remontar el detalle es la forma de pisarlo: la lista de filas es estado
  // suyo, y cambiarle las `iniciales` sola no lo movería.
  const [vuelta, setVuelta] = useState(0);

  const [receptora, setReceptora] = useState(
    gasto?.empresa_receptora_id ?? delBorrador("empresa_receptora_id") ?? ""
  );
  const [rubroId, setRubroId] = useState(gasto?.rubro_id ?? delBorrador("rubro_id") ?? "");
  // Al editar se reconstruye lo que se había pedido: lo que salió de la cuenta
  // más lo que tuvo que poner una empresa, que siempre fue un faltante en
  // pesos. La cuenta vive en `lib/repetir-gasto.ts`, porque repetir un gasto
  // necesita exactamente la misma y no puede salir distinta.
  const pedidoALaCuenta = gasto ? loPedidoALaCuenta(gasto) : null;
  const [usarCaja, setUsarCaja] = useState(
    pedidoALaCuenta ? pedidoALaCuenta.usaLaCuenta : tildado(b, "usar_caja")
  );
  const [cajaArs, setCajaArs] = useState(
    pedidoALaCuenta ? pedidoALaCuenta.ars : (delBorrador("caja_ars") ?? "")
  );
  const [cajaUsd, setCajaUsd] = useState(
    pedidoALaCuenta ? pedidoALaCuenta.usd : (delBorrador("caja_usd") ?? "")
  );
  // El gasto es en pesos pero en la cuenta hay dólares: se carga el monto en
  // pesos y los dólares que salen se calculan al cambio, en vez de hacer la
  // división a mano.
  // Al editar vuelve el modo guardado, con los pesos del papel (el monto): sin
  // él, el gasto se rearmaba como dólares a mano, el cambio se redondeaba a dos
  // decimales y aparecía un faltante de centavos. En el borrador el modo se
  // reconoce porque vino su campo, aunque vacío.
  const [pesosConDolares, setPesosConDolares] = useState(
    gasto ? gasto.pesos_con_dolares : b !== null && "caja_pesos_en_dolares" in b
  );
  const [pesosEnDolares, setPesosEnDolares] = useState(
    pedidoALaCuenta
      ? (pedidoALaCuenta.pesosEnDolares ?? "")
      : (delBorrador("caja_pesos_en_dolares") ?? "")
  );
  const [cotizManual, setCotizManual] = useState(
    gasto?.cotizacion_manual ?? tildado(b, "cotizacion_manual")
  );
  // A dos decimales, que es lo que el campo muestra y manda: en pesos con
  // dólares la cotización guardada es la implícita (1.443,0005) y, sin
  // redondear acá, la vista previa calculaba con un cambio y se guardaba otro.
  const [cotizValor, setCotizValor] = useState(
    gasto?.cotizacion_manual
      ? gasto.cotizacion
        ? String(Math.round(Number(gasto.cotizacion) * 100) / 100)
        : ""
      : (delBorrador("cotizacion_valor") ?? "")
  );

  // La semana sale de la fecha y no se carga: todos los gastos quedan
  // identificados igual, sin depender de que alguien se acuerde de marcarla.
  const semanaObra = semanaDeObra(fecha, inicioObra);

  // Un ajuste de saldo no compra nada: es plata que pasa de una socia a otra.
  const esAjuste = tipoGasto === AJUSTE;
  const pagaCaja = usarCaja && !esAjuste;
  // Lo pusieron todas juntas: no hay una socia que lo haya adelantado.
  const esCompartido = pagadora === GASTO_COMPARTIDO;

  // La cotización cargada a mano manda sobre todo el gasto, no sólo sobre los
  // dólares que salen de la cuenta: si conseguiste otro cambio, ese es el valor
  // real de lo que pagaste.
  const cotizIngresada = Number(cotizValor) || 0;
  const cotizEfectiva =
    cotizManual && cotizIngresada > 0 ? cotizIngresada : (cotizacion ?? null);

  // Al editar, lo que este gasto ya tenía tomado de la cuenta sigue disponible
  // para él. Si está anulado no tomó nada: el saldo ya lo contempla.
  const tomadoAntes = gasto && gasto.estado !== "Anulado";
  const dispArs = saldosCaja.ars + (tomadoAntes ? Number(gasto.caja_ars) : 0);
  const dispUsd = saldosCaja.usd + (tomadoAntes ? Number(gasto.caja_usd) : 0);

  // Lo que se carga es cuánto se quiere pagar con la cuenta, y eso define el
  // gasto. Si el saldo no llega, la cuenta pone lo que tiene y la diferencia
  // queda a cargo de una socia: se calcula sola, no se tipea.
  // Pesos pagados con dólares: los dólares salen de dividir por el cambio, al
  // centavo, y el cambio efectivo se recalcula desde ahí para que el gasto
  // quede exactamente en los pesos cargados (el papel dice pesos).
  const modoPesosConDolares = pagaCaja && pesosConDolares;
  const pesosPedidos = modoPesosConDolares ? Number(pesosEnDolares) || 0 : 0;
  const usdParaPesos =
    pesosPedidos > 0 && cotizEfectiva
      ? Math.round((pesosPedidos / cotizEfectiva) * 100) / 100
      : 0;

  // El cambio con que se valúan los dólares del gasto: el efectivo, o el
  // implícito cuando se cargaron pesos (así el resumen muestra los pesos
  // exactos y no 9.992,85 por el redondeo al centavo de los dólares).
  const cambioDelGasto =
    modoPesosConDolares && usdParaPesos > 0 ? pesosPedidos / usdParaPesos : cotizEfectiva;

  const pedidoArs = pagaCaja && !modoPesosConDolares ? Number(cajaArs) || 0 : 0;
  const pedidoUsd = pagaCaja
    ? modoPesosConDolares
      ? usdParaPesos
      : Number(cajaUsd) || 0
    : 0;

  const pago = repartirPago({
    pedidoArs,
    pedidoUsd,
    disponibleArs: dispArs,
    disponibleUsd: dispUsd,
    cotizacion:
      modoPesosConDolares && usdParaPesos > 0
        ? pesosPedidos / usdParaPesos
        : cotizEfectiva,
  });

  // Sin la cuenta, el monto se carga a mano como siempre.
  const ingresado = Number(monto) || 0;
  const totalSinCaja =
    moneda === "USD" ? (cotizEfectiva ? ingresado * cotizEfectiva : 0) : ingresado;

  const total = pagaCaja ? pago.total : totalSinCaja;
  const deCaja = pagaCaja ? pago.cubierto : 0;
  const deEmpresa = pagaCaja ? pago.deEmpresa : totalSinCaja;

  // La empresa sólo hace falta si hay algo que ella tenga que poner.
  const pideEmpresa = !pagaCaja || deEmpresa > 0.01;
  const noAlcanza = pagaCaja && deEmpresa > 0.01;
  const faltaCotizacion = pedidoUsd > 0 && !cotizEfectiva;

  // Cuánto de lo pedido no había en cada lado, para explicar el faltante.
  const faltanArs = Math.max(pedidoArs - Math.max(dispArs, 0), 0);
  const faltanUsd = Math.max(pedidoUsd - Math.max(dispUsd, 0), 0);

  // El IVA que se recupera: sólo la factura A lo discrimina. El monto es el
  // total con IVA adentro, así que el neto se saca hacia atrás y el IVA es la
  // diferencia. Un ajuste de saldo no compra nada, así que nunca lleva IVA.
  const esFacturaA = comprobante === "A" && !esAjuste;
  const alic = Number(alicuota) || 21;
  const iva = esFacturaA ? Math.round((total - total / (1 + alic / 100)) * 100) / 100 : 0;
  const neto = total - iva;

  // El detalle de materiales contra la factura, en la moneda en que se cargó
  // la factura (los precios de los items se escriben en esa misma moneda).
  // El descuento no se escribe: es lo que el detalle suma de más sobre lo
  // abonado, llevado a la base de los precios (sin el IVA si son netos, porque
  // la factura descuenta antes del IVA). Así siempre cierra, y el porcentaje
  // sale solo: el corralón que descuenta 42 % y redondea el total da 42,01 %.
  // Un porcentaje que no está en la factura es la señal de un precio mal
  // escrito. Si el detalle suma menos que lo abonado no hay descuento posible:
  // falta un material, o hay un flete que no es item, y eso sí se avisa.
  const factorIvaDetalle = esFacturaA && !preciosConIva ? 1 + alic / 100 : 1;
  const montoFactura = pagaCaja ? total : ingresado;
  const montoDescuento =
    montoFactura > 0
      ? Math.max(0, Math.round((sumaItems - montoFactura / factorIvaDetalle) * 100) / 100)
      : 0;
  const porcentajeDescuento = sumaItems > 0 ? (montoDescuento / sumaItems) * 100 : 0;
  const detalleConIva = (sumaItems - montoDescuento) * factorIvaDetalle;
  const faltaEnDetalle = montoFactura > 0 ? montoFactura - detalleConIva : 0;
  const detalleCorto = faltaEnDetalle > 0.01;
  const formatoFactura = !pagaCaja && moneda === "USD" ? formatUSD : formatMoney;

  // Varias facturas: sólo entre las socias y con factura. La casilla puede
  // quedar marcada de antes; lo que manda es si aplica ahora.
  // Vale entre las socias y también pagando con la cuenta: la plata de la
  // cuenta es de todas, así que la factura puede venir partida igual.
  const facturasPosibles = (esCompartido || pagaCaja) && comprobante !== "sin" && !esAjuste;
  const facturasActivas = facturasMultiples && facturasPosibles;
  const sumaFacturas = socios.reduce(
    (acc, s) => acc + (Number(montoPorFactura[s.empresa_id]) || 0),
    0
  );
  // Contra el monto del gasto en la moneda en que se cargó: las facturas se
  // escriben en esa misma moneda.
  const montoFacturaGasto = pagaCaja ? total : ingresado;
  const cierranFacturas = Math.abs(sumaFacturas - montoFacturaGasto) < 0.01;

  // El crédito fiscal es de la empresa de la factura. Mientras no se elija una,
  // sigue a la que pagó (o a la del usuario si tiene empresa fija). Un gasto
  // entre todas no tiene a quién seguir: la factura está a nombre de una sola,
  // y hay que decir cuál.
  const titularEfectivo =
    empresaFactura || (esCompartido ? "" : pagadora || empresaFija || "");
  const nombreTitular = socios.find((s) => s.empresa_id === titularEfectivo)?.nombre;

  function cambiarUsarCaja(activo: boolean) {
    setUsarCaja(activo);
    // Los campos del modo anterior dejan de valer: el monto se carga de una
    // forma o de la otra, nunca de las dos.
    setMonto("");
    setMoneda("ARS");
    setCajaArs("");
    setCajaUsd("");
  }

  // El desplegable muestra proveedores, contratistas o varios según el tipo.
  const tipoProveedor = TIPO_PROVEEDOR[tipoGasto] ?? "Proveedor";
  const rotuloProveedor = PROVEEDOR_LABEL[tipoProveedor] ?? PROVEEDOR_LABEL.Proveedor;
  const disponibles = proveedores.filter((p) => p.tipo === tipoProveedor);
  const agregandoNuevo = proveedorId === NUEVO;

  const otrasSocias = socios.filter((s) => s.empresa_id !== pagadora);

  function cambiarTipoGasto(nuevoTipo: string) {
    setTipoGasto(nuevoTipo);
    // Los campos del tipo anterior dejan de valer.
    setProveedorId("");
    setReceptora("");
    // Un ajuste va de una socia puntual a otra: "entre las socias" deja de
    // tener sentido y hay que volver a elegir quién transfiere.
    if (nuevoTipo === AJUSTE && pagadora === GASTO_COMPARTIDO) setPagadora("");
  }

  /**
   * Cambiar de rubro puede dejar el tipo elegido sin sentido: si se pasa a un
   * rubro que sólo se compra, "mano de obra" no corresponde. Se acomoda solo
   * al primero que el rubro nuevo sí admite.
   */
  function cambiarRubro(nuevoRubro: string) {
    setRubroId(nuevoRubro);

    const r = rubros.find((x) => x.id === nuevoRubro);
    if (!r || esAjuste) return;

    const flag = FLAG_DEL_TIPO[tipoGasto];
    if (flag && !r[flag]) {
      const otro = Object.keys(FLAG_DEL_TIPO).find((t) => r[FLAG_DEL_TIPO[t]]);
      if (otro) cambiarTipoGasto(otro);
    }
  }

  // El desplegable de tipo ofrece sólo lo que el rubro admite. Sin rubro
  // elegido se ofrecen los tres: todavía no hay con qué decidir.
  const rubroElegido = rubros.find((r) => r.id === rubroId);

  // Los que la obra usa, y aparte los que no. El rubro del gasto que se está
  // editando va con los usados aunque esté desmarcado: ahí ya está elegido, y
  // mostrarlo bajo "Agregar a esta obra" diría que falta hacer algo.
  const rubrosUsados = rubros.filter(
    (r) => r.activo || r.id === (gasto?.rubro_id ?? "")
  );
  const rubrosSinUsar = rubros.filter(
    (r) => !r.activo && r.id !== (gasto?.rubro_id ?? "")
  );

  // Sólo si se eligió uno de los sin usar. Editar un gasto viejo cuyo rubro se
  // desmarcó después no lo reactiva solo: eso sería deshacer una decisión que
  // alguien tomó en la solapa Rubros, sin pedirlo.
  const activarRubro = Boolean(
    rubroElegido && !rubroElegido.activo && rubroId !== (gasto?.rubro_id ?? "")
  );
  const tiposDisponibles = TIPOS_GASTO.filter((t) => {
    // Ajuste y Administrativo no dependen del rubro: un impuesto o un honorario
    // no se cotiza, va en cualquier rubro.
    const flag = FLAG_DEL_TIPO[t];
    if (!flag || !rubroElegido) return true;
    return rubroElegido[flag];
  });

  // Sólo los tres tipos que de verdad se cotizan, para el aviso de más abajo:
  // Ajuste y Administrativo siempre están, así que no cuentan como "la única
  // opción" de nada.
  const cotizablesDelRubro = tiposDisponibles.filter((t) => FLAG_DEL_TIPO[t]);

  const reparto = socios.map((socio) => {
    const leCorresponde = (total * socio.porcentaje) / 100;
    const esPagadora = socio.empresa_id === pagadora;

    return {
      ...socio,
      leCorresponde,
      // La que paga adelanta el total: su efecto neto es lo que puso de más.
      efecto: esPagadora ? total - leCorresponde : -leCorresponde,
      esPagadora,
    };
  });

  const nombrePagadora = socios.find((s) => s.empresa_id === pagadora)?.nombre;

  // Un gasto entre todas se divide por igual, sin mirar el porcentaje. Si las
  // participaciones son parejas los saldos quedan quietos; si no, la diferencia
  // contra lo que le toca a cada una se ve en el balance.
  const porSocia = socios.length > 0 ? deEmpresa / socios.length : 0;
  const repartoParejo =
    socios.length > 0 &&
    socios.every((s) => s.porcentaje === socios[0].porcentaje);

  // Si el rubro tiene una cotización aprobada, se avisa cuando este gasto hace
  // que se pase. Es un aviso, no un freno: puede haber una compra de urgencia
  // que nadie cotizó y hay que poder cargarla igual.
  const presupuesto = presupuestos.find(
    (p) => p.rubro_id === rubroId && p.tipo === tipoGasto
  );

  // Los presupuestos con items de este proveedor. Se filtra por proveedor y no
  // por rubro porque la compra puede ir a otro rubro que la cotización, y lo
  // que importa es que sea el mismo papel.
  const conItems =
    tipoGasto === "Materiales" && proveedorId && proveedorId !== NUEVO
      ? presupuestosConItems.filter((p) => p.proveedor_id === proveedorId)
      : [];

  const elegido = conItems.find((p) => p.id === presupuestoElegido);
  const otras = elegido ? otrasFacturas(elegido, gasto?.id) : [];

  // Si los materiales ya se detallaron en otra factura del mismo presupuesto,
  // traerlos otra vez los contaría dos veces en Materiales. El material entró
  // una sola vez: partir la factura entre las socias es un acto fiscal, no una
  // segunda entrega.
  const conDetalle = otras.find((g) => g.tieneItems);

  const yaCargado = otras.reduce((acc, g) => acc + g.monto, 0);
  const restaDelPresupuesto = (elegido?.monto ?? 0) - yaCargado;

  /**
   * Elige de qué presupuesto salió la compra, y trae sus items si corresponde.
   *
   * No se elige solo aunque haya uno: un corralón puede tener varios abiertos
   * en la misma obra, y traer el equivocado en silencio es peor que un click
   * de más. Volver a "sin presupuesto" deja la lista como llegó al abrir el
   * formulario —al editar, lo que ya estaba cargado—, no la vacía.
   */
  function traerDePresupuesto(id: string) {
    setPresupuestoElegido(id);

    const p = conItems.find((x) => x.id === id);
    const yaDetallado = p
      ? otrasFacturas(p, gasto?.id).some((g) => g.tieneItems)
      : false;

    setItemsTraidos(p && !yaDetallado ? p.items : null);
    setVuelta((n) => n + 1);
  }

  /** El escape: si de verdad es una segunda entrega, se traen igual. */
  function traerIgual() {
    setItemsTraidos(elegido?.items ?? null);
    setVuelta((n) => n + 1);
  }

  // Al editar, lo que este gasto ya aportaba al acumulado no se cuenta dos veces.
  const gastadoAntes =
    presupuesto && gasto && gasto.rubro_id === rubroId && gasto.tipo_gasto === tipoGasto
      ? Number(gasto.monto)
      : 0;

  const acumulado = (presupuesto?.gastado ?? 0) - gastadoAntes + total;
  const cotizado = presupuesto?.cotizado ?? 0;
  const sePasa = !esAjuste && cotizado > 0 && acumulado > cotizado + 0.01;

  return (
    <form action={action} style={layout}>
      <input type="hidden" name="obra_id" value={obraId} />
      <input type="hidden" name="slug" value={slug} />
      {gasto && <input type="hidden" name="gasto_id" value={gasto.id} />}
      {volver && <input type="hidden" name="volver" value={volver} />}
      {/* Al editar, el vínculo se conserva aunque no se entre por el
          certificado: si no viajara, guardar el gasto lo soltaría. */}
      {(certificado?.id ?? gasto?.certificado_id) && (
        <input type="hidden" name="certificado_id" value={certificado?.id ?? gasto?.certificado_id ?? ""} />
      )}
      {!gasto && borrador && (
        <input type="hidden" name="borrador_id" value={borrador.id} />
      )}

      <div>
        {error && <p style={errorBox}>{error}</p>}
        {certificado && (
          <p style={avisoCertificado}>
            Paga el <strong>Certificado N.° {certificado.numero}</strong>. Falta
            pagar {formatMoney(certificado.falta)} de este rubro; podés pagar
            una parte y el resto después.
          </p>
        )}

        <div style={ui.panel}>
          <div style={grid}>
            <label style={field}>
              <span style={labelCampo}>Fecha</span>
              <input
                type="date"
                name="fecha"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
                style={ui.input}
              />
              {/* La semana sale de la fecha: es como se nombra el pago de un
                  contratista ("semana 11") y así no hay que contarla a mano.
                  Antes del arranque no hay semana que valga: eso es un acopio
                  o un anticipo, y conviene saberlo al cargarlo. */}
              {semanaObra !== null ? (
                <span style={ayudaCampo}>Semana {semanaObra} de obra.</span>
              ) : (
                fecha &&
                inicioObra && (
                  <span style={ayudaCampo}>
                    Anterior al arranque de la obra: acopio o anticipo.
                  </span>
                )
              )}
            </label>

            <div style={{ ...fieldAncho, display: esAjuste ? "none" : "grid" }}>
              <span style={labelCampo}>Dinero en cuenta</span>

              <label style={checkboxFila}>
                <input
                  type="checkbox"
                  name="usar_caja"
                  checked={usarCaja}
                  onChange={(e) => cambiarUsarCaja(e.target.checked)}
                />
                <span>Pagar con el dinero en cuenta de la obra</span>
              </label>

              {!pagaCaja ? (
                <span style={ayudaCampo}>
                  {dispArs > 0 || dispUsd > 0
                    ? `Hay ${formatMoney(dispArs)} y ${formatUSD(dispUsd)} en la cuenta.`
                    : "Esta obra no tiene plata en cuenta todavía."}
                </span>
              ) : (
                <>
                  <span style={ayudaCampo}>
                    Eso es el gasto: no hace falta repetir el monto abajo.
                  </span>

                  {/* El gasto es en pesos y en la cuenta hay dólares: se
                      carga el monto en pesos y los dólares que salen se
                      calculan al cambio, en vez de dividir a mano. */}
                  <label style={checkboxFila}>
                    <input
                      type="checkbox"
                      checked={pesosConDolares}
                      onChange={(e) => setPesosConDolares(e.target.checked)}
                    />
                    <span>El gasto es en pesos: descontar dólares al cambio</span>
                  </label>

                  {modoPesosConDolares ? (
                    <label style={field}>
                      <span style={labelCampo}>Pesos del gasto</span>
                      <InputMonto
                        name="caja_pesos_en_dolares"
                        value={pesosEnDolares}
                        onChange={setPesosEnDolares}
                        required
                        style={ui.input}
                      />
                      <span style={ayudaCampo}>
                        {usdParaPesos > 0 && cotizEfectiva
                          ? `Se descuentan ${formatUSD(usdParaPesos)} de la cuenta al cambio de ${formatMoney(cotizEfectiva)}. Disponible: ${formatUSD(Math.max(dispUsd, 0))}.`
                          : `Disponible: ${formatUSD(Math.max(dispUsd, 0))}.`}
                      </span>
                    </label>
                  ) : (
                  <div style={grid}>
                    <label style={field}>
                      <span style={labelCampo}>Pesos de la cuenta</span>
                      <InputMonto
                        name="caja_ars"
                        value={cajaArs}
                        onChange={setCajaArs}
                        style={ui.input}
                      />
                      <span style={ayudaCampo}>
                        Disponible: {formatMoney(Math.max(dispArs, 0))}
                      </span>
                    </label>

                    <label style={field}>
                      <span style={labelCampo}>Dólares de la cuenta</span>
                      <InputMonto
                        name="caja_usd"
                        value={cajaUsd}
                        onChange={setCajaUsd}
                        style={ui.input}
                      />
                      <span style={ayudaCampo}>
                        Disponible: {formatUSD(Math.max(dispUsd, 0))}
                        {pedidoUsd > 0 &&
                          cotizEfectiva &&
                          ` · rinden ${formatMoney(pedidoUsd * (cambioDelGasto ?? 0))}`}
                      </span>
                    </label>
                  </div>
                  )}

                  {/* La cotización sólo hace falta si hay dólares de por medio:
                      es lo que define cuántos pesos son. */}
                  {pedidoUsd > 0 && (
                    <div style={{ ...field, marginTop: "4px" }}>
                      <label style={checkboxFila}>
                        <input
                          type="checkbox"
                          name="cotizacion_manual"
                          checked={cotizManual}
                          onChange={(e) => setCotizManual(e.target.checked)}
                        />
                        <span>Cotización personalizada</span>
                      </label>

                      {cotizManual ? (
                        <>
                          <InputMonto
                            name="cotizacion_valor"
                            placeholder={
                              cotizacion ? formatearMonto(Math.round(cotizacion)) : "0"
                            }
                            value={cotizValor}
                            onChange={setCotizValor}
                            required
                            style={ui.input}
                          />
                          <span style={ayudaCampo}>
                            Pesos por dólar. Manda sobre todo el gasto: a este
                            cambio se valúan los dólares que salen de la cuenta.
                          </span>
                        </>
                      ) : (
                        <span style={faltaCotizacion ? ayudaError : ayudaCampo}>
                          {faltaCotizacion
                            ? "No se pudo traer el dólar blue: cargá la cotización a mano."
                            : `Se usa el dólar blue de la fecha del gasto${cotizacion ? ` (hoy ≈ ${formatMoney(cotizacion)})` : ""}. Tildá si conseguiste otro cambio.`}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Si el saldo no llega, la cuenta pone lo que tiene y el
                      resto lo cubre una socia. El monto sale solo. */}
                  {noAlcanza && (
                    <div style={avisoFaltante}>
                      <p style={{ margin: "0 0 10px", lineHeight: 1.5 }}>
                        <strong>El dinero en cuenta no alcanza.</strong> Falta
                        {faltanArs > 0 && ` ${formatMoney(faltanArs)}`}
                        {faltanArs > 0 && faltanUsd > 0 && " y"}
                        {faltanUsd > 0 && ` ${formatUSD(faltanUsd)}`}: la cuenta
                        pone {formatMoney(deCaja)} y una empresa tiene que
                        aportar <strong>{formatMoney(deEmpresa)}</strong>.
                      </p>

                      {empresaFija ? (
                        <>
                          <input
                            type="hidden"
                            name="empresa_pagadora_id"
                            value={esCompartido ? GASTO_COMPARTIDO : empresaFija}
                          />
                          <div style={campoFijo}>
                            {esCompartido
                              ? "Entre las socias (partes iguales)"
                              : (socios.find((s) => s.empresa_id === empresaFija)
                                  ?.nombre ?? "Tu empresa")}
                          </div>
                        </>
                      ) : (
                        <select
                          name="empresa_pagadora_id"
                          value={pagadora}
                          onChange={(e) => setPagadora(e.target.value)}
                          required
                          style={ui.input}
                        >
                          <option value="">Elegí qué empresa lo aporta</option>
                          {socios.map((socio) => (
                            <option key={socio.empresa_id} value={socio.empresa_id}>
                              {socio.nombre}
                            </option>
                          ))}
                          <option value={GASTO_COMPARTIDO}>
                            Entre las socias (partes iguales)
                          </option>
                        </select>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Pagando con la cuenta, la empresa se pide sólo si hay faltante,
                y ahí arriba junto a la advertencia. */}
            <label
              style={{ ...field, display: pideEmpresa && !noAlcanza ? "grid" : "none" }}
            >
              <span style={labelCampo}>
                {esAjuste ? "Empresa que transfiere" : "Empresa que pagó"}
              </span>

              {!pideEmpresa ? (
                // La cuenta cubre el gasto entero: no hay socia que lo adelante.
                <div style={campoFijo}>Lo cubre el dinero en cuenta</div>
              ) : empresaFija ? (
                <>
                  {/* Un gasto que pusieron todas se conserva al editarlo: si el
                      campo fijo lo pisara con la empresa del usuario, dejaría de
                      ser compartido sin que nadie lo haya pedido. */}
                  <input
                    type="hidden"
                    name="empresa_pagadora_id"
                    value={esCompartido ? GASTO_COMPARTIDO : empresaFija}
                  />
                  <div style={campoFijo}>
                    {esCompartido
                      ? "Entre las socias (partes iguales)"
                      : (socios.find((s) => s.empresa_id === empresaFija)
                          ?.nombre ?? "Tu empresa")}
                  </div>
                  {!esCompartido && (
                    <span style={ayudaCampo}>
                      Los gastos que cargás quedan a nombre de tu empresa.
                    </span>
                  )}
                </>
              ) : (
                <select
                  name="empresa_pagadora_id"
                  value={pagadora}
                  onChange={(e) => setPagadora(e.target.value)}
                  required
                  style={ui.input}
                >
                  <option value="">Seleccionar empresa</option>
                  {socios.map((socio) => (
                    <option key={socio.empresa_id} value={socio.empresa_id}>
                      {socio.nombre}
                    </option>
                  ))}
                  {/* Un ajuste de saldo va de una socia puntual a otra: ahí no
                      hay nada que poner entre todas. */}
                  {!esAjuste && (
                    <option value={GASTO_COMPARTIDO}>
                      Entre las socias (partes iguales)
                    </option>
                  )}
                </select>
              )}
            </label>

            {/* Con la cuenta cubriendo todo no hay empresa pagadora, pero el
                campo tiene que decirlo en algún lado. */}
            {pagaCaja && !pideEmpresa && (
              <label style={field}>
                <span style={labelCampo}>Empresa que pagó</span>
                <div style={campoFijo}>Lo cubre el dinero en cuenta</div>
              </label>
            )}

            <label style={{ ...field, display: esAjuste ? "none" : "grid" }}>
              <span style={labelCampo}>Rubro</span>
              <select
                name="rubro_id"
                value={rubroId}
                onChange={(e) => cambiarRubro(e.target.value)}
                disabled={esAjuste}
                style={ui.input}
              >
                <option value="">Sin rubro</option>
                {rubrosUsados.map((rubro) => (
                  <option key={rubro.id} value={rubro.id}>
                    {rubro.nombre}
                  </option>
                ))}

                {/* Los que la obra no marcó, en un grupo aparte: elegir uno lo
                    activa al guardar. Antes había que salir a la solapa Rubros
                    y volver, y el gasto a medio cargar se perdía. El grupo los
                    separa para que quede claro que el desplegable de arriba es
                    lo que la obra usa hoy. */}
                {rubrosSinUsar.length > 0 && (
                  <optgroup label="Agregar a esta obra">
                    {rubrosSinUsar.map((rubro) => (
                      <option key={rubro.id} value={rubro.id}>
                        {rubro.nombre}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {activarRubro && (
                <span style={ayudaCampo}>
                  {rubroElegido?.nombre} se va a sumar a los rubros de la obra
                  al guardar.
                </span>
              )}
            </label>

            {/* Que el rubro elegido no esté marcado se resuelve en el server
                action, no acá: si el gasto no se guarda, la obra no cambia. */}
            {activarRubro && <input type="hidden" name="activar_rubro" value="1" />}

            <label style={field}>
              <span style={labelCampo}>Tipo de gasto</span>
              <select
                name="tipo_gasto"
                value={tipoGasto}
                onChange={(e) => cambiarTipoGasto(e.target.value)}
                style={ui.input}
              >
                {tiposDisponibles.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>

              {/* Sólo cuando el rubro deja una única forma de cotizarlo: con
                  dos o las tres disponibles no hay nada que explicar. */}
              {rubroElegido && cotizablesDelRubro.length === 1 && (
                <span style={ayudaCampo}>
                  En {rubroElegido.nombre} sólo se carga{" "}
                  {cotizablesDelRubro[0].toLowerCase()}. Cambialo en la solapa
                  Rubros si hace falta.
                </span>
              )}
            </label>

            {esAjuste && (
              <label style={field}>
                <span style={labelCampo}>Empresa que recibe</span>
                <select
                  name="empresa_receptora_id"
                  value={receptora}
                  onChange={(e) => setReceptora(e.target.value)}
                  required
                  style={ui.input}
                >
                  <option value="">Seleccionar empresa</option>
                  {otrasSocias.map((socio) => (
                    <option key={socio.empresa_id} value={socio.empresa_id}>
                      {socio.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div style={{ ...field, display: esAjuste ? "none" : "grid" }}>
              <span style={labelCampo}>{rotuloProveedor.label}</span>

              <select
                name="proveedor_id"
                value={proveedorId}
                onChange={(e) => setProveedorId(e.target.value)}
                disabled={esAjuste}
                style={ui.input}
              >
                <option value="">Sin especificar</option>
                {disponibles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
                <option value={NUEVO}>+ Agregar nuevo</option>
              </select>

              {agregandoNuevo && (
                <input
                  type="text"
                  name="proveedor_nuevo"
                  defaultValue={delBorrador("proveedor_nuevo") ?? ""}
                  placeholder={rotuloProveedor.placeholder}
                  required
                  autoFocus
                  style={{ ...ui.input, marginTop: "8px" }}
                />
              )}
            </div>

            <div style={fieldAncho}>
              {esAjuste ? (
                // Todos los ajustes se llaman igual: así son fáciles de
                // identificar y filtrar en el listado.
                <>
                  <span style={labelCampo}>Detalle</span>
                  <input type="hidden" name="concepto" value={AJUSTE} />
                  <div style={campoFijo}>{AJUSTE}</div>
                </>
              ) : (
                // Opcional: con la fecha, el rubro, el destino y el monto el
                // gasto ya está identificado. El texto queda para lo que haga
                // falta aclarar, o se elige del catálogo para escribirlo igual.
                <DetallePredefinido
                  catalogo={detallesPredefinidos}
                  defaultValue={gasto?.concepto ?? delBorrador("concepto") ?? ""}
                  placeholder="Opcional: qué se compró o para qué"
                />
              )}
            </div>

            <label style={{ ...field, display: esAjuste ? "none" : "grid" }}>
              <span style={labelCampo}>Comprobante</span>

              {/* Se manda el tipo de factura; la empresa deriva de acá si el
                  gasto es facturado o efectivo. */}
              <input
                type="hidden"
                name="tipo_factura"
                value={comprobante === "sin" ? "" : comprobante}
              />

              <select
                value={comprobante}
                onChange={(e) => setComprobante(e.target.value)}
                style={ui.input}
              >
                {COMPROBANTES.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.label}
                  </option>
                ))}
              </select>

              <span style={ayudaCampo}>
                {comprobante === "A"
                  ? "Discrimina IVA: da crédito fiscal."
                  : comprobante === "sin"
                    ? "Sin factura."
                    : "Con factura, pero no da crédito fiscal."}
              </span>
            </label>

            {/* Una compra entre las socias que el proveedor facturó partida:
                una factura a nombre de cada una, por lo que diga cada papel,
                para que cada una compute su crédito fiscal. El gasto sigue
                siendo uno solo —un monto, un reparto, un detalle de materiales
                que cierra contra el total—; lo que se parte es el comprobante. */}
            {facturasPosibles && (
              <div style={fieldAncho}>
                <label style={casillaIva}>
                  <input
                    type="checkbox"
                    name="facturas_multiples"
                    checked={facturasMultiples}
                    onChange={(e) => setFacturasMultiples(e.target.checked)}
                  />
                  Se facturó en más de una factura, una por socia
                </label>

                {facturasMultiples && (
                  <div style={bloqueFacturas}>
                    <input type="hidden" name="facturas_cantidad" value={socios.length} />
                    {socios.map((socio, i) => {
                      const inicial = facturasIniciales.find(
                        (f) => f.empresaId === socio.empresa_id
                      );
                      return (
                        <div key={socio.empresa_id} style={filaFactura}>
                          <input
                            type="hidden"
                            name={`factura_empresa_${i + 1}`}
                            value={socio.empresa_id}
                          />
                          <div style={tituloFactura}>
                            Factura a nombre de <strong>{socio.nombre}</strong>
                          </div>
                          <div style={camposFactura}>
                            <label style={field}>
                              <span style={labelCampo}>Monto</span>
                              <InputMonto
                                name={`factura_monto_${i + 1}`}
                                value={montoPorFactura[socio.empresa_id] ?? ""}
                                onChange={(limpio) =>
                                  setMontoPorFactura((prev) => ({
                                    ...prev,
                                    [socio.empresa_id]: limpio,
                                  }))
                                }
                                style={ui.input}
                              />
                            </label>
                            <label style={field}>
                              <span style={labelCampo}>
                                Nº de factura <span style={opcional}>opcional</span>
                              </span>
                              <input
                                type="text"
                                name={`factura_numero_${i + 1}`}
                                defaultValue={inicial?.numero ?? ""}
                                placeholder="Ej: 0001-00001234"
                                style={ui.input}
                              />
                            </label>
                            <div style={field}>
                              <span style={labelCampo}>Archivo</span>
                              {inicial?.comprobanteDriveId ? (
                                <div style={comprobanteActual}>
                                  <span style={{ flex: 1 }}>
                                    {inicial.comprobanteNombre ?? "Cargado"}
                                  </span>
                                  <a
                                    href={`/ver/${inicial.comprobanteDriveId}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={enlaceChico}
                                  >
                                    Ver
                                  </a>
                                  <label style={quitarLabel}>
                                    <input
                                      type="checkbox"
                                      name={`factura_quitar_${i + 1}`}
                                    />
                                    Quitar
                                  </label>
                                </div>
                              ) : null}
                              <input
                                type="file"
                                name={`factura_archivo_${i + 1}`}
                                style={ui.input}
                              />
                              {inicial?.comprobanteDriveId && (
                                <span style={ayudaCampo}>
                                  Subir otro reemplaza al cargado.
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Las facturas tienen que sumar el gasto: es un solo
                        comprobante partido, no dos compras. */}
                    <div style={filaCierre}>
                      <span>Suman las facturas</span>
                      <strong style={{ color: cierranFacturas ? ui.VERDE : ui.ROJO }}>
                        {formatoFactura(sumaFacturas)}
                        {!cierranFacturas &&
                          ` · faltan ${formatoFactura(Math.abs(montoFacturaGasto - sumaFacturas))} para ${formatoFactura(montoFacturaGasto)}`}
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* El número impreso en el papel: para buscarlo después y para
                saber de qué comprobante salió cada material. Texto, no número:
                el formato lleva punto de venta y guion. También sin factura:
                lo pagado en efectivo puede venir con un presupuesto o un
                remito numerado, y es el papel que identifica la compra. */}
            {!facturasActivas && !esAjuste && (
              <label style={field}>
                <span style={labelCampo}>
                  {comprobante === "sin" ? "Nº de comprobante" : "Nº de factura"}{" "}
                  <span style={opcional}>opcional</span>
                </span>
                <input
                  type="text"
                  name="numero_factura"
                  defaultValue={gasto?.numero_factura ?? delBorrador("numero_factura") ?? ""}
                  placeholder={
                    comprobante === "sin" ? "Ej: presupuesto 0452" : "Ej: 0001-00001234"
                  }
                  style={ui.input}
                />
              </label>
            )}

            {esFacturaA && (
              <label style={field}>
                <span style={labelCampo}>Alícuota de IVA</span>
                <select
                  name="alicuota_iva"
                  value={alicuota}
                  onChange={(e) => setAlicuota(e.target.value)}
                  style={ui.input}
                >
                  {ALICUOTAS.map((a) => (
                    <option key={a} value={a}>
                      {a.replace(".", ",")}%
                    </option>
                  ))}
                </select>
                <span style={ayudaCampo}>
                  {total > 0
                    ? `De ${formatMoney(total)}, el IVA es ${formatMoney(iva)}.`
                    : "Sobre el neto, no sobre el total."}
                </span>
              </label>
            )}

            {!facturasActivas && esFacturaA && (
              <label style={field}>
                <span style={labelCampo}>Empresa de la factura</span>

                {empresaFija ? (
                  <>
                    <input
                      type="hidden"
                      name="empresa_factura_id"
                      value={empresaFija}
                    />
                    <div style={campoFijo}>
                      {socios.find((s) => s.empresa_id === empresaFija)?.nombre ??
                        "Tu empresa"}
                    </div>
                  </>
                ) : (
                  <select
                    name="empresa_factura_id"
                    value={titularEfectivo}
                    onChange={(e) => setEmpresaFactura(e.target.value)}
                    required
                    style={ui.input}
                  >
                    <option value="">Seleccionar empresa</option>
                    {socios.map((socio) => (
                      <option key={socio.empresa_id} value={socio.empresa_id}>
                        {socio.nombre}
                      </option>
                    ))}
                  </select>
                )}

                <span style={ayudaCampo}>
                  Esa empresa computa el crédito fiscal.
                </span>
              </label>
            )}

            {/* Pagando con la cuenta el monto ya quedó definido arriba: lo que
                sale de cada lado ES el gasto. Pedirlo de nuevo sería cargar el
                mismo número dos veces. */}
            {!pagaCaja && (
              <>
                <label style={field}>
                  <span style={labelCampo}>Monto</span>
                  <InputMonto
                    name="monto"
                    value={monto}
                    onChange={setMonto}
                    required
                    style={ui.input}
                  />
                </label>

                <label style={field}>
                  <span style={labelCampo}>Moneda</span>
                  <select
                    name="moneda"
                    value={moneda}
                    onChange={(e) => setMoneda(e.target.value)}
                    style={ui.input}
                  >
                    <option value="ARS">ARS</option>
                    <option value="USD">USD</option>
                  </select>
                  {moneda === "USD" && (
                    <span style={ayudaCampo}>
                      Se guarda también en pesos, a la cotización de abajo.
                    </span>
                  )}
                </label>
              </>
            )}

            {/* Pagando con la cuenta la cotización ya se pidió arriba, junto a
                los dólares que se sacan. */}
            {!pagaCaja && (
              <div style={{ ...fieldAncho, display: esAjuste ? "none" : "grid" }}>
                <span style={labelCampo}>Cotización</span>

                <label style={checkboxFila}>
                  <input
                    type="checkbox"
                    name="cotizacion_manual"
                    checked={cotizManual}
                    onChange={(e) => setCotizManual(e.target.checked)}
                  />
                  <span>Cotización personalizada</span>
                </label>

                {cotizManual ? (
                  <>
                    <InputMonto
                      name="cotizacion_valor"
                      placeholder={cotizacion ? formatearMonto(Math.round(cotizacion)) : "0"}
                      value={cotizValor}
                      onChange={setCotizValor}
                      required
                      style={ui.input}
                    />
                    <span style={ayudaCampo}>
                      Pesos por dólar. Manda sobre todo el gasto: define su
                      equivalente en dólares.
                    </span>
                  </>
                ) : (
                  <span style={ayudaCampo}>
                    {cotizacion
                      ? `Se usa el dólar blue de la fecha del gasto (hoy ≈ ${formatMoney(cotizacion)}). Tildá si conseguiste otro cambio.`
                      : "Se usa el dólar blue de la fecha del gasto."}
                  </span>
                )}
              </div>
            )}

            {/* Sólo en una compra de materiales: la mano de obra no se
                desglosa en items, y un ajuste de saldo no compra nada. Va
                después del monto porque primero se dice cuánto salió la
                factura y recién después qué tenía adentro. */}
            {/* "Detallar materiales de compra" y no "Detalle": el campo de
                arriba también se llama Detalle —el texto libre del gasto, que
                es opcional— y dos cosas con el mismo nombre en la misma
                pantalla se confunden. Esto es otra cosa: el control de qué
                material entró a la obra. */}
            {/* El estado de la compra: si ya se entregó y dónde. Va aparte del
                detalle (pedido del usuario, 16/12/2026: "Entrega / En" no se
                entendía). Con remitos cargados a mano no se ofrece: se sigue
                desde la ficha. */}
            {tipoGasto === "Materiales" && (
              <div style={fieldAncho}>
                {!esAcopio && entrega !== "manual" && (
                  <div style={filaEntrega}>
                    <label style={campoEntrega}>
                      <span style={labelCampo}>Estado de la compra</span>
                      <select
                        name="entrega"
                        value={entrega}
                        onChange={(e) => setEntrega(e.target.value)}
                        style={ui.input}
                      >
                        <option value="todo">Entregado</option>
                        <option value="parte">Entrega parcial</option>
                        <option value="pendiente">Pendiente de entrega</option>
                      </select>
                    </label>
                    {entrega === "todo" && (
                      <LugarDeEntrega
                        name="entrega_deposito_id"
                        depositos={depositos}
                        inicial={entregaInicial?.depositoId ?? delBorrador("entrega_deposito_id") ?? ""}
                      />
                    )}
                  </div>
                )}
                {!esAcopio && entrega === "manual" && (
                  <>
                    <span style={labelCampo}>Estado de la compra</span>
                    <span style={ayudaCampo}>Según sus remitos.</span>
                    <input type="hidden" name="entrega" value="manual" />
                  </>
                )}

                {/* Se paga hoy y el material entra a la obra después. El
                    detalle de acá es lo que quedó acopiado, si se sabe; lo
                    que entra se registra remito por remito desde la ficha. */}
                <label style={casillaIva}>
                  <input
                    type="checkbox"
                    name="es_acopio"
                    checked={esAcopio}
                    onChange={(e) => setEsAcopio(e.target.checked)}
                  />
                  Es un acopio: el material entra a la obra después
                </label>
                {esAcopio && (
                  <span style={ayudaCampo}>
                    Cargá abajo lo que se sabe que quedó acopiado, o nada. Lo
                    que va entrando se registra con fecha desde la ficha del
                    gasto, y eso es lo que suma en Materiales.
                  </span>
                )}
              </div>
            )}

            {tipoGasto === "Materiales" && (
              <div style={fieldAncho}>
                <span style={labelCampo}>Detallar materiales de compra</span>


                {/* Si el proveedor ya cotizó con los items cargados, la compra
                    los trae hechos: es el mismo papel en dos momentos y
                    recargarlo a mano era el trabajo que sobraba. */}
                {conItems.length > 0 && (
                  <label style={traerDe}>
                    <span style={labelCampo}>Presupuesto del proveedor</span>
                    <select
                      value={presupuestoElegido}
                      onChange={(e) => traerDePresupuesto(e.target.value)}
                      style={ui.input}
                    >
                      <option value="">Sin presupuesto (cargar a mano)</option>
                      {conItems.map((p) => (
                        <option key={p.id} value={p.id}>
                          {etiquetaPresupuesto(p, gasto?.id)}
                        </option>
                      ))}
                    </select>

                    {/* El proveedor puede partir un presupuesto en dos
                        facturas, una por socia, para repartir el crédito
                        fiscal. La segunda queda enganchada al mismo papel pero
                        sin repetir los materiales. */}
                    {conDetalle ? (
                      <span style={avisoDetalle}>
                        Los materiales de este presupuesto ya están detallados
                        en otra factura ({formatDate(conDetalle.fecha)}), así
                        que no se traen de nuevo: el material entró una sola
                        vez y contarlo dos veces inflaría Materiales.{" "}
                        <button
                          type="button"
                          onClick={traerIgual}
                          style={botonEnlace}
                        >
                          Traerlos igual
                        </button>
                      </span>
                    ) : (
                      <span style={ayudaCampo}>
                        Reemplaza los items cargados. Después sacá con la ✕ los
                        que al final no vinieron, y corregí las cantidades que
                        cambiaron.
                      </span>
                    )}

                    {otras.length > 0 && (
                      <span style={ayudaCampo}>
                        Ya hay {formatMoney(yaCargado)} cargados contra este
                        presupuesto en{" "}
                        {otras.length === 1
                          ? "otra factura"
                          : `otras ${otras.length} facturas`}
                        {restaDelPresupuesto > 0.01 &&
                          `, y quedan ${formatMoney(restaDelPresupuesto)}`}
                        .
                      </span>
                    )}
                  </label>
                )}

                {/* De qué papel salió la compra. Es sólo la procedencia: los
                    items van igual como copia propia del gasto. */}
                {presupuestoElegido !== "" && (
                  <input
                    type="hidden"
                    name="presupuesto_id"
                    value={presupuestoElegido}
                  />
                )}

                {/* El `key` fuerza el remonte al traer otro presupuesto: las
                    filas son estado del componente y `iniciales` sola no las
                    movería. */}
                {/* Sólo la factura A discrimina IVA, así que sólo ahí los
                    precios pueden venir netos. En el resto el precio es el
                    final y no hay nada que preguntar. */}
                {esFacturaA && (
                  <label style={casillaIva}>
                    <input
                      type="checkbox"
                      name="precios_con_iva"
                      checked={preciosConIva}
                      onChange={(e) => setPreciosConIva(e.target.checked)}
                    />
                    Los precios incluyen IVA
                  </label>
                )}

                <ItemsDeMaterial
                  key={vuelta}
                  materiales={materiales}
                  rubroNombre={rubros.find((r) => r.id === rubroId)?.nombre ?? ""}
                  iniciales={itemsTraidos ?? itemsIniciales}
                  onTotal={setSumaItems}
                />

                {/* El detalle contra lo pagado, en el orden en que se lee la
                    factura: lo que suman los renglones, el descuento, y lo
                    que se abonó —el monto de arriba, que no se vuelve a
                    escribir—. El descuento se calcula solo, así que no hay
                    diferencia que mostrar salvo que el detalle sume menos. */}
                {sumaItems > 0 && (
                  <div style={cierreDetalle}>
                    <div style={filaCierre}>
                      <span>Total del detalle</span>
                      <span>{formatoFactura(sumaItems)}</span>
                    </div>
                    <div style={filaCierre}>
                      <span>Descuento aplicado</span>
                      <span>
                        {montoDescuento > 0
                          ? `${formatPorcentaje(porcentajeDescuento)} · − ${formatoFactura(montoDescuento)}`
                          : "Sin descuento"}
                        {/* Viaja el monto: con él cada material cuesta lo que
                            se pagó, y el porcentaje sale de ahí. */}
                        <input
                          type="hidden"
                          name="descuento_detalle"
                          value={montoDescuento > 0 ? String(montoDescuento) : ""}
                        />
                      </span>
                    </div>
                    {esFacturaA && !preciosConIva && (
                      <div style={filaCierre}>
                        <span>IVA {alicuota.replace(".", ",")}%</span>
                        <span>
                          {formatoFactura(detalleConIva - (sumaItems - montoDescuento))}
                        </span>
                      </div>
                    )}
                    <div style={filaCierre}>
                      <span>Total abonado</span>
                      <strong>{montoFactura > 0 ? formatoFactura(montoFactura) : "—"}</strong>
                    </div>
                    {detalleCorto && (
                      <div style={filaCierre}>
                        <span>Falta en el detalle</span>
                        <strong style={{ color: esAcopio ? undefined : ui.ROJO }}>
                          {formatoFactura(faltaEnDetalle)}
                        </strong>
                      </div>
                    )}
                    {/* En un acopio no tiene por qué cerrar: lo detallado es lo
                        que se sabe que quedó acopiado, no toda la factura. */}
                    {detalleCorto && esAcopio && (
                      <span style={ayudaCampo}>
                        Es un acopio: lo detallado puede ser sólo una parte de
                        la factura.
                      </span>
                    )}
                    {detalleCorto && !esAcopio && (
                      <span style={avisoDetalle}>
                        El detalle suma menos que lo abonado. Revisá si falta un
                        material o un precio, o si la factura tiene un flete que
                        no está en el detalle.
                        {!pagaCaja && (
                          <>
                            {" "}
                            <button
                              type="button"
                              onClick={() =>
                                setMonto(String(Math.round(sumaItems * factorIvaDetalle * 100) / 100))
                              }
                              style={botonEnlace}
                            >
                              Usar el total del detalle como monto
                            </button>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Con varias facturas, cada una lleva su archivo arriba. */}
            {!facturasActivas && (
            <div style={fieldAncho}>
              <span style={labelCampo}>Comprobante / factura</span>

              {comprobanteGuardado && !reemplazar ? (
                <div style={comprobanteActual}>
                  <span style={{ flex: 1 }}>
                    {comprobanteGuardado.nombre ?? "Comprobante cargado"}
                  </span>

                  <a
                    href={`/ver/${comprobanteGuardado.driveId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={enlaceChico}
                  >
                    Ver
                  </a>

                  <button
                    type="button"
                    onClick={() => setReemplazar(true)}
                    style={ui.secondaryButton}
                  >
                    Reemplazar
                  </button>

                  <label style={quitarLabel}>
                    <input type="checkbox" name="quitar_comprobante" />
                    Quitar
                  </label>
                </div>
              ) : (
                <>
                  <input type="file" name="comprobante" style={ui.input} />
                  {/* Sólo el aviso: que se pueda adjuntar un archivo lo dice el
                      campo, pero que pise al que ya estaba, no. */}
                  {comprobanteGuardado && (
                    <span style={ayudaCampo}>
                      Al guardar reemplaza el comprobante anterior.
                    </span>
                  )}
                </>
              )}
            </div>
            )}

            <label style={fieldAncho}>
              <span style={labelCampo}>Observaciones</span>
              <textarea
                name="observaciones"
                defaultValue={gasto?.observaciones ?? delBorrador("observaciones") ?? ""}
                placeholder="Opcional"
                style={textarea}
              />
            </label>
          </div>
        </div>

        <div style={acciones}>
          {/* Tirar el borrador que se retoma. A la izquierda y en rojo, lejos
              de Guardar: es lo único de la fila que no se puede deshacer. */}
          {!gasto && borrador && accionDescartar && (
            <span style={{ marginRight: "auto" }}>
              <BotonConfirmar
                mensaje="¿Descartar este borrador? Se pierde lo cargado y el comprobante adjunto."
                formAction={accionDescartar}
                style={botonDescartar}
              >
                Descartar borrador
              </BotonConfirmar>
            </span>
          )}

          <Link href={volver ?? `/obras/${slug}/gastos`} style={ui.secondaryButton}>
            Cancelar
          </Link>

          {/* Sin validar: la idea es guardar algo que todavía no está
              completo. Sólo al crear; un gasto que ya existe no vuelve a ser
              borrador. */}
          {!gasto && accionBorrador && (
            <button
              type="submit"
              formAction={accionBorrador}
              formNoValidate
              style={ui.secondaryButton}
            >
              Guardar borrador
            </button>
          )}

          <button type="submit" style={ui.button}>
            {textoBoton}
          </button>
        </div>
      </div>

      <aside style={resumen}>
        <p style={ui.eyebrow}>Cálculo automático</p>
        <h3 style={tituloResumen}>
          {esAjuste ? "Movimiento entre socias" : "Reparto entre socias"}
        </h3>

        {esAjuste ? (
          <>
            <div style={filaTotal}>
              <span>Monto a transferir</span>
              <strong>{formatMoney(total)}</strong>
            </div>

            <div style={caja}>
              <p style={tituloCaja}>Efecto en los saldos</p>

              {!pagadora || !receptora || total <= 0 ? (
                <p style={{ margin: 0, fontSize: "14px" }}>
                  Elegí quién transfiere, quién recibe y el monto.
                </p>
              ) : (
                <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6 }}>
                  <strong>{nombrePagadora}</strong> le transfiere{" "}
                  <strong>{formatMoney(total)}</strong> a{" "}
                  <strong>
                    {socios.find((s) => s.empresa_id === receptora)?.nombre}
                  </strong>
                  . La deuda entre ambas baja en ese monto.
                </p>
              )}
            </div>

            <p style={{ ...ui.note, marginTop: "20px", marginBottom: 0 }}>
              Un ajuste de saldo <strong>no es un gasto de la obra</strong>: no
              suma al total gastado. Sólo mueve plata de una socia a la otra
              para emparejar lo que cada una puso.
            </p>
          </>
        ) : (
          <>
        <div style={filaDesglose}>
          <span>Comprobante</span>
          <span>
            {COMPROBANTES.find((c) => c.valor === comprobante)?.label ?? "—"}
          </span>
        </div>

        {/* Con la cuenta el total se arma sumando; sin ella, es el monto que se
            cargó a mano. */}
        {pagaCaja ? (
          <>
            {pedidoUsd > 0 && (
              <div style={filaDesglose}>
                <span>{formatUSD(pedidoUsd)} de la cuenta</span>
                <span>
                  {cotizEfectiva
                    ? formatMoney(pedidoUsd * (cambioDelGasto ?? 0))
                    : "falta cotización"}
                </span>
              </div>
            )}
            {pedidoArs > 0 && (
              <div style={filaDesglose}>
                <span>Pesos de la cuenta</span>
                <span>{formatMoney(pedidoArs)}</span>
              </div>
            )}
            {deEmpresa > 0 && (
              <div style={filaDesglose}>
                <span>
                  {esCompartido
                    ? "Lo ponen las socias"
                    : `Lo pone ${nombrePagadora ?? "una socia"}`}
                </span>
                <span>{formatMoney(deEmpresa)}</span>
              </div>
            )}
          </>
        ) : (
          moneda === "USD" && (
            <div style={filaDesglose}>
              <span>Cargado en dólares</span>
              <span>US$ {ingresado.toLocaleString("es-AR")}</span>
            </div>
          )
        )}

        <div style={filaTotal}>
          <span>
            {!pagaCaja && moneda === "USD" ? "Equivale a" : "Monto total"}
          </span>
          <strong>{formatMoney(total)}</strong>
        </div>

        {/* La factura A discrimina IVA: se muestra el neto y cuánto de crédito
            fiscal deja este gasto. */}
        {esFacturaA && total > 0 && (
          <div style={{ marginTop: "6px" }}>
            <div style={filaDesglose}>
              <span>Neto</span>
              <span>{formatMoney(neto)}</span>
            </div>
            <div style={filaDesglose}>
              <span>IVA {alicuota.replace(".", ",")}%</span>
              <span>{formatMoney(iva)}</span>
            </div>
            <div style={filaDesglose}>
              <span>Crédito fiscal de</span>
              <span>{nombreTitular ?? "—"}</span>
            </div>
          </div>
        )}

        {pagaCaja && total > 0 && (
          <div style={{ marginTop: "6px" }}>
            <div style={filaDesglose}>
              <span>Sale de la cuenta</span>
              <span>{formatMoney(deCaja)}</span>
            </div>
            <div style={filaDesglose}>
              <span>Queda en cuenta</span>
              {/* Lo que sale de verdad, no lo pedido: si no alcanzaba, la
                  cuenta se vacía y el resto lo puso una socia. */}
              <span>
                {formatMoney(Math.max(dispArs, 0) - pago.ars)} y{" "}
                {formatUSD(Math.max(dispUsd, 0) - pago.usd)}
              </span>
            </div>
          </div>
        )}


        <table style={{ ...ui.table, marginTop: "16px" }}>
          <thead>
            <tr>
              <th style={thChico}>Empresa</th>
              <th style={{ ...thChico, textAlign: "right" }}>Le toca</th>
            </tr>
          </thead>
          <tbody>
            {reparto.map((socio) => (
              <tr key={socio.empresa_id}>
                <td style={tdChico}>
                  {socio.nombre}{" "}
                  <span style={{ color: "#8B939E" }}>{socio.porcentaje}%</span>
                </td>
                <td style={{ ...tdChico, textAlign: "right" }}>
                  {formatMoney(socio.leCorresponde)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={caja}>
          <p style={tituloCaja}>Efecto en los saldos</p>

          {total <= 0 || (!pagadora && deEmpresa > 0.01) ? (
            <p style={{ margin: 0, fontSize: "14px" }}>
              Elegí la empresa que pagó y cargá el monto para ver la
              compensación.
            </p>
          ) : deEmpresa <= 0.01 ? (
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6 }}>
              Lo paga entero el dinero en cuenta, así que{" "}
              <strong>no cambia lo que puso ninguna socia</strong>. El gasto sí
              se reparte entre todas según su participación.
            </p>
          ) : esCompartido ? (
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6 }}>
              Lo ponen todas en partes iguales:{" "}
              <strong>{formatMoney(porSocia)}</strong> cada una.
              {deCaja > 0 &&
                ` Los otros ${formatMoney(deCaja)} salen del dinero en cuenta y no se le suman a ninguna.`}
              {repartoParejo
                ? " Como participan por partes iguales, los saldos entre ellas no se mueven."
                : " Como las participaciones no son iguales, la diferencia contra lo que le toca a cada una queda en su saldo."}
            </p>
          ) : deCaja > 0 ? (
            // Con la caja de por medio no se puede decir "A le debe X a B": la
            // pagadora sólo adelantó su parte, no el gasto entero.
            <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6 }}>
              <strong>{nombrePagadora}</strong> adelanta{" "}
              <strong>{formatMoney(deEmpresa)}</strong> de su bolsillo. Los
              otros {formatMoney(deCaja)} salen del dinero en cuenta y no se le
              suman a ninguna socia. A cada una le toca lo que dice el cuadro
              de arriba.
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "14px", lineHeight: 1.7 }}>
              {reparto
                .filter((s) => !s.esPagadora)
                .map((socio) => (
                  <li key={socio.empresa_id}>
                    {socio.nombre} le debe{" "}
                    <strong>{formatMoney(socio.leCorresponde)}</strong> a{" "}
                    {nombrePagadora}.
                  </li>
                ))}
            </ul>
          )}
        </div>

        {cotizado > 0 && (
          <div style={sePasa ? cajaExcedido : caja}>
            <p style={tituloCaja}>Contra lo cotizado</p>

            <div style={filaDesglose}>
              <span>Cotizado y aprobado</span>
              <span>{formatMoney(cotizado)}</span>
            </div>
            <div style={filaDesglose}>
              <span>Gastado con este</span>
              <span>{formatMoney(acumulado)}</span>
            </div>

            {sePasa ? (
              <p style={{ margin: "12px 0 0", fontSize: "14px", lineHeight: 1.6 }}>
                Este gasto deja el rubro{" "}
                <strong>{formatMoney(acumulado - cotizado)}</strong> por encima
                de lo cotizado
                {presupuesto?.proveedor ? ` por ${presupuesto.proveedor}` : ""}.
                Se puede guardar igual: revisá si corresponde.
              </p>
            ) : (
              <p style={{ margin: "12px 0 0", fontSize: "14px", lineHeight: 1.6 }}>
                Queda {formatMoney(cotizado - acumulado)} de margen
                {presupuesto?.proveedor
                  ? ` sobre lo que cotizó ${presupuesto.proveedor}`
                  : ""}
                .
              </p>
            )}
          </div>
        )}
          </>
        )}
      </aside>
    </form>
  );
}

const layout = {
  display: "grid",
  gridTemplateColumns: "1fr 360px",
  gap: "24px",
  alignItems: "start",
};

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "20px",
};


// `alignContent: start` mantiene los campos alineados: sin eso, una celda con
// ayuda debajo estira a su vecina y el input de al lado queda flotando a media
// altura en vez de arrancar en la misma línea.
const field = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};

const fieldAncho = {
  ...field,
  gridColumn: "1 / -1",
};

// Va pegado arriba del detalle, separado de él: es de dónde sale la lista, no
// una fila más de la lista.
const traerDe = {
  ...field,
  marginBottom: "12px",
};

// Ámbar, como todo lo que avisa sin frenar en esta app: no es un error, es que
// el detalle ya está en otro lado.
const avisoDetalle = {
  fontSize: "13px",
  color: "#92400e",
  lineHeight: 1.5,
};

const opcional = {
  color: "#8B939E",
  marginLeft: "6px",
};

// Una tarjeta por factura, con sus tres campos en fila.
const bloqueFacturas = {
  display: "grid",
  gap: "14px",
  marginTop: "12px",
};

const filaFactura = {
  border: "1px solid #E3E6EA",
  borderRadius: "6px",
  padding: "14px",
  display: "grid",
  gap: "10px",
};

const tituloFactura = {
  fontSize: "13px",
  color: "#4A525D",
};

const camposFactura = {
  display: "grid",
  gridTemplateColumns: "repeat(3, 1fr)",
  gap: "14px",
};

const casillaIva = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  color: "#4A525D",
  cursor: "pointer",
};

// El cierre del detalle contra la factura: un bloque chico de filas, como el
// resumen de la derecha, para que se lea como cuenta y no como aviso.
const cierreDetalle = {
  display: "grid",
  gap: "6px",
  borderTop: "1px solid #E3E6EA",
  paddingTop: "12px",
  fontSize: "13px",
  color: "#4A525D",
};

const filaCierre = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
};


const botonEnlace = {
  background: "none",
  border: "none",
  padding: 0,
  font: "inherit",
  color: "#92400e",
  textDecoration: "underline",
  cursor: "pointer",
};

const labelCampo = {
  fontSize: "13px",
  color: "#4A525D",
};

const ayudaCampo = {
  fontSize: "13px",
  color: "#8B939E",
};


const textarea = {
  ...ui.input,
  minHeight: "90px",
  resize: "vertical" as const,
};

const acciones = {
  display: "flex",
  justifyContent: "flex-end",
  alignItems: "center",
  gap: "12px",
  marginTop: "24px",
};

const botonDescartar = {
  ...ui.secondaryButton,
  color: ui.ROJO,
};

const resumen = {
  border: "1px solid #E3E6EA",
  padding: "24px",
  position: "sticky" as const,
  top: "24px",
};

const tituloResumen = {
  fontSize: "20px",
  fontWeight: 400,
  margin: "12px 0 20px",
};

const filaDesglose = {
  display: "flex",
  justifyContent: "space-between",
  fontSize: "14px",
  color: "#5B6470",
  paddingTop: "8px",
};

const filaTotal = {
  display: "flex",
  justifyContent: "space-between",
  borderTop: "1px solid #E3E6EA",
  paddingTop: "14px",
  marginTop: "10px",
};

const comprobanteActual = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  border: "1px solid #D9DDE3",
  padding: "10px 12px",
  fontSize: "14px",
  flexWrap: "wrap" as const,
};

const enlaceChico = {
  color: "#1C2026",
  fontSize: "14px",
};

const quitarLabel = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "14px",
  color: "#4A525D",
  cursor: "pointer",
};

const ayudaError = {
  fontSize: "13px",
  color: "#b91c1c",
};

// El faltante se avisa en rojo porque cambia quién pone la plata: no es un
// detalle de formato, es una empresa que queda comprometida.
const avisoFaltante = {
  border: "1px solid #b91c1c",
  color: "#b91c1c",
  padding: "14px",
  marginTop: "8px",
  fontSize: "14px",
  display: "grid",
  gap: "4px",
};

const checkboxFila = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  border: "1px solid #D9DDE3",
  background: "#ffffff",
  padding: "12px",
  fontSize: "14px",
  cursor: "pointer",
};

const campoFijo = {
  border: "1px solid #E3E6EA",
  background: "#F7F8F9",
  padding: "12px",
  fontSize: "14px",
  color: "#1C2026",
};

const caja = {
  border: "1px solid #1C2026",
  padding: "16px",
  marginTop: "20px",
};

// Pasarse del presupuesto no impide guardar, pero tiene que saltar a la vista.
const cajaExcedido = {
  border: "1px solid #b91c1c",
  color: "#b91c1c",
  padding: "16px",
  marginTop: "20px",
};

const tituloCaja = {
  fontSize: "12px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  color: "#4A525D",
  margin: "0 0 10px",
};

const thChico = {
  textAlign: "left" as const,
  fontSize: "11px",
  color: "#1C2026",
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
  borderBottom: "1px solid #E3E6EA",
  padding: "8px 0",
};

const tdChico = {
  borderBottom: "1px solid #EDEFF2",
  padding: "10px 0",
  fontSize: "14px",
  color: "#2E343C",
};

const errorBox = {
  border: "1px solid #1C2026",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};

const avisoCertificado = {
  border: "1px solid #D9DDE3",
  background: "#F7F8F9",
  padding: "12px 14px",
  fontSize: "14px",
  lineHeight: 1.5,
  margin: "0 0 16px",
};

// La entrega de la compra: dos campos lado a lado, del ancho de media fila.
const filaEntrega = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "20px",
};

const campoEntrega = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};
