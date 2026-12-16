/**
 * En qué carpeta de Drive va cada archivo de una obra.
 *
 * Es el mismo orden que el Archivo de la app (`lib/archivo.ts`), para que un
 * archivo se encuentre en el mismo lugar se lo busque acá o en Drive:
 *
 *   <obra> / Proyecto · Obra / <rubro>          documentos
 *          / Administrativa · Lote / <título>   documentos
 *          / Lote / Pagos                       comprobantes de pagos del lote
 *          / Planos                             el plano de cada planta
 *          / Fotos / 2026-12 Diciembre
 *          / Facturas / 2026-12 Diciembre       comprobantes de gastos
 *          / Cobros / 2026-12 Diciembre         comprobantes de ingresos
 *          / Remitos / 2026-12 Diciembre        remitos de compras y traslados
 *          / Cotizaciones / <rubro>             la de cada presupuesto
 *          / Portada
 *          / Unidades                           la imagen de cada unidad
 *          / Inversores y compradores / <nombre>  boleto, factura, escritura
 *
 * Una diferencia con el Archivo, a propósito: los meses van como
 * "2026-12 Diciembre" y no "diciembre de 2026", porque Drive ordena por nombre
 * y así quedan en orden de fecha.
 *
 * Módulo puro: lo usan las server actions al subir y el reordenamiento
 * (`lib/orden-drive.ts`) para saber dónde debería estar lo ya subido.
 */

import type { Ambito } from "@/lib/ambitos";
import { nombreMes } from "@/lib/meses";

/** El camino dentro de la carpeta de la obra: ["Facturas", "2026-12 Diciembre"]. */
export type Camino = string[];

/** "2026-12-03" → "2026-12 Diciembre". */
function mes(fecha: string): string {
  const clave = fecha.slice(0, 7);
  const nombre = nombreMes(clave).split(" ")[0];
  return `${clave} ${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`;
}

/**
 * Un borrador de gasto todavía puede no tener fecha. Su comprobante va al mes
 * en que se cargó, y al terminar el gasto se muda al mes del gasto.
 */
function hoy(): string {
  return new Date().toISOString().slice(0, 10);
}

export const carpetaDrive = {
  // Igual que `carpetaDelDocumento`: el rubro, o el título si no lleva rubro.
  documento: (ambito: Ambito, rubro: string | null, titulo: string | null): Camino => [
    ambito,
    rubro ?? titulo ?? "Sin clasificar",
  ],
  plano: (): Camino => ["Planos"],
  foto: (fecha: string): Camino => ["Fotos", mes(fecha)],
  factura: (fecha: string | null): Camino => ["Facturas", mes(fecha || hoy())],
  cobro: (fecha: string): Camino => ["Cobros", mes(fecha)],
  // La foto del remito de una compra, o de un traslado del depósito a la obra.
  remito: (fecha: string): Camino => ["Remitos", mes(fecha)],
  cotizacion: (rubro: string | null): Camino => ["Cotizaciones", rubro ?? "Sin rubro"],
  pagoDelLote: (): Camino => ["Lote", "Pagos"],
  portada: (): Camino => ["Portada"],
  unidad: (): Camino => ["Unidades"],
  // El boleto, la factura o la escritura de un inversor o comprador.
  inversor: (nombre: string): Camino => ["Inversores y compradores", nombre.trim() || "Sin nombre"],
};
