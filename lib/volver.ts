/**
 * Adónde vuelve un gasto después de editarlo, cuando se entró desde otra
 * pantalla que no es Gastos (hoy, la cuenta corriente de un proveedor).
 *
 * Viaja en la URL (`?volver=`) y en el formulario, así que se acepta sólo una
 * ruta de la misma obra: cualquier otra cosa —otra obra, otro sitio, `//x`—
 * se ignora y se vuelve a Gastos, como siempre.
 */
export function volverSeguro(
  valor: unknown,
  slug: string
): string | null {
  if (typeof valor !== "string") return null;
  if (!valor.startsWith(`/obras/${slug}/`)) return null;
  if (valor.includes("//") || valor.includes("\\")) return null;
  return valor;
}

/** `?volver=…` (o `&volver=…`) listo para pegar a una URL, o nada. */
export function paramVolver(volver: string | null, separador: "?" | "&" = "?") {
  return volver ? `${separador}volver=${encodeURIComponent(volver)}` : "";
}
