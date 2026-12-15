/**
 * Pegar una figura entera a lo dibujado mientras se la lleva: una superficie
 * de venta arrastrada, la copia de una unidad, una cochera. Sin React.
 */

import type { Punto } from "@/lib/planta-dibujo";

/** Una línea del dibujo: la cara de un muro, una línea guía. */
export type Recta = { a: Punto; b: Punto };

/**
 * Cuánto correr una figura entera —una superficie, una unidad, una cochera—
 * para que se pegue a lo dibujado. Primero, esquina con esquina: si alguna de
 * las suyas cae cerca de un punto del dibujo, va justo ahí. Si no, de a un
 * eje, contra las líneas derechas: un lado que pasa cerca de una línea guía
 * vertical se corre de costado hasta ella, y uno cerca de una horizontal, de
 * arriba abajo (pedido del usuario, 15/12/2026: "las siluetas deberían
 * detectar las líneas guía también").
 */
export function corrimientoParaPegar(
  esquinas: Punto[],
  puntos: Punto[],
  lineas: Recta[],
  tolerancia: number
): Punto {
  let mejor: { dx: number; dy: number; d: number } | null = null;
  for (const esquina of esquinas) {
    for (const p of puntos) {
      const dx = p.x - esquina.x;
      const dy = p.y - esquina.y;
      const d = Math.hypot(dx, dy);
      if (d <= tolerancia && (!mejor || d < mejor.d)) mejor = { dx, dy, d };
    }
  }
  if (mejor) return { x: mejor.dx, y: mejor.dy };

  let enX: { d: number; corre: number } | null = null;
  let enY: { d: number; corre: number } | null = null;
  for (const { a, b } of lineas) {
    const vertical = Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) > 1e-6;
    const horizontal = Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.x - b.x) > 1e-6;
    if (!vertical && !horizontal) continue;
    // Sólo a lo largo de la línea: la cara de un muro corto no atrae a una
    // esquina que queda lejos de sus puntas.
    const [desde, hasta] = vertical
      ? [Math.min(a.y, b.y) - tolerancia, Math.max(a.y, b.y) + tolerancia]
      : [Math.min(a.x, b.x) - tolerancia, Math.max(a.x, b.x) + tolerancia];
    for (const esquina of esquinas) {
      const largo = vertical ? esquina.y : esquina.x;
      if (largo < desde || largo > hasta) continue;
      const corre = vertical ? a.x - esquina.x : a.y - esquina.y;
      const d = Math.abs(corre);
      if (d > tolerancia) continue;
      if (vertical && (!enX || d < enX.d)) enX = { d, corre };
      if (horizontal && (!enY || d < enY.d)) enY = { d, corre };
    }
  }
  return { x: enX?.corre ?? 0, y: enY?.corre ?? 0 };
}

/** Los puntos corridos. */
export function correr(puntos: Punto[], en: Punto): Punto[] {
  return puntos.map((p) => ({ x: p.x + en.x, y: p.y + en.y }));
}
