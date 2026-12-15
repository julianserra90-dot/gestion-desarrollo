/**
 * Las cocheras de una planta: un rectángulo de 2,5 × 5 m que se pone con un
 * clic y se numera solo (pedido del usuario, 15/12/2026: "me imagino ya un
 * rectángulo de 2,5 x 5 que se ubica en la planta baja y se va numerando
 * automáticamente").
 *
 * Cada una es una superficie de venta más, con su unidad propia —"Cochera
 * 1", "Cochera 2"…—: así sale sola en Unidades, se le asigna un comprador y
 * entra en Beneficio como cualquier departamento.
 */

import type { Punto } from "@/lib/planta-dibujo";

/** El ancho y el largo de una cochera, en metros. */
export const COCHERA = { ancho: 2.5, largo: 5 };

/** El nombre de cada superficie de cochera. */
export const NOMBRE_DE_COCHERA = "Cochera";

/** "Cochera 3" → 3. Las otras unidades, null. */
function numeroDeCochera(unidad: string): number | null {
  const m = /^cochera\s*(\d+)$/i.exec(unidad.trim());
  return m ? Number(m[1]) : null;
}

/** La que sigue a la última: tras "Cochera 1" y "Cochera 4", "Cochera 5". */
export function siguienteCochera(unidades: string[]): string {
  const usados = unidades.map(numeroDeCochera).filter((n): n is number => n !== null);
  return `${NOMBRE_DE_COCHERA} ${usados.length ? Math.max(...usados) + 1 : 1}`;
}

/**
 * El rectángulo con su centro en `centro`. Parada, el largo va de arriba a
 * abajo; acostada, de costado.
 */
export function rectanguloDeCochera(centro: Punto, mpp: number, acostada: boolean): Punto[] {
  const ancho = (acostada ? COCHERA.largo : COCHERA.ancho) / mpp;
  const alto = (acostada ? COCHERA.ancho : COCHERA.largo) / mpp;
  const x = centro.x - ancho / 2;
  const y = centro.y - alto / 2;
  return [
    { x, y },
    { x: x + ancho, y },
    { x: x + ancho, y: y + alto },
    { x, y: y + alto },
  ];
}

/**
 * La cochera bajo el puntero, pegada: si alguna de sus esquinas cae cerca de
 * un punto del dibujo —la esquina de otra cochera, de un muro—, se corre
 * entera para que coincidan. Así se arma una fila sin puntería.
 */
export function ubicarCochera(
  centro: Punto,
  mpp: number,
  acostada: boolean,
  puntos: Punto[],
  tolerancia: number
): Punto[] {
  const rect = rectanguloDeCochera(centro, mpp, acostada);
  let mejor: { dx: number; dy: number; d: number } | null = null;
  for (const esquina of rect) {
    for (const p of puntos) {
      const dx = p.x - esquina.x;
      const dy = p.y - esquina.y;
      const d = Math.hypot(dx, dy);
      if (d <= tolerancia && (!mejor || d < mejor.d)) mejor = { dx, dy, d };
    }
  }
  return mejor ? rect.map((q) => ({ x: q.x + mejor.dx, y: q.y + mejor.dy })) : rect;
}
