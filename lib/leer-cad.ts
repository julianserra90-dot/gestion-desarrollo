/**
 * Abre un DWG o un DXF en el navegador con libredwg (WebAssembly) y lo aplana
 * (`aplanarCad`).
 *
 * SÓLO NAVEGADOR. La librería se importa recién acá, como pdf.js en el alta de
 * una planta: el wasm pesa casi 8 MB y viaja sólo cuando alguien elige un
 * archivo de CAD. Se queda abierta para el próximo.
 *
 * libredwg es GPL-3.0: el wasm que se le manda al navegador es el del paquete
 * tal cual, sin cambios, y su código está en github.com/mlightcad/libredwg-web.
 */

import { aplanarCad, type DibujoCad } from "@/lib/planta-dwg";

type Libreria = Awaited<ReturnType<typeof abrirLibreria>>;
let abierta: Promise<Libreria> | null = null;

async function abrirLibreria() {
  const { LibreDwg, Dwg_File_Type } = await import("@mlightcad/libredwg-web");
  return { libredwg: await LibreDwg.create(), Dwg_File_Type };
}

export function esCad(archivo: File) {
  return /\.(dwg|dxf)$/i.test(archivo.name);
}

export async function leerCad(archivo: File): Promise<DibujoCad> {
  if (!abierta) abierta = abrirLibreria();
  let libreria: Libreria;
  try {
    libreria = await abierta;
  } catch (e) {
    // Que el próximo intento la vuelva a pedir: pudo ser la red.
    abierta = null;
    throw e;
  }
  const { libredwg, Dwg_File_Type } = libreria;
  const datos = await archivo.arrayBuffer();
  const tipo = /\.dxf$/i.test(archivo.name) ? Dwg_File_Type.DXF : Dwg_File_Type.DWG;
  const dwg = libredwg.dwg_read_data(datos, tipo);
  if (!dwg) throw new Error("No se pudo leer el archivo.");
  try {
    return aplanarCad(libredwg.convert(dwg));
  } finally {
    libredwg.dwg_free(dwg);
  }
}
