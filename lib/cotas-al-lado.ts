/**
 * Las cotas de lo elegido a lo de al lado: de cada cara de un muro, o de cada
 * lado de una columna, a la línea paralela más cercana que tiene enfrente —la
 * cara de otro muro, el lado de otra columna, una línea auxiliar—. Pedido del
 * usuario, 16/12/2026: "guías con cotas para saber cuánto mover un muro".
 * Se ven mientras se lo arrastra, y escribiendo la medida se lo deja justo.
 */

import type { Punto } from "./planta-dibujo";

export type Lado = { a: Punto; b: Punto };

export type CotaAlLado = {
  /** El pie de la cota sobre el lado propio. */
  desde: Punto;
  /** Donde toca la línea de enfrente. */
  hasta: Punto;
  /** Hacia afuera del lado propio, de largo 1. */
  normal: Punto;
  /** La distancia, en unidades del plano. */
  largo: number;
};

/** Cuánto puede torcerse una línea y seguir siendo paralela: 1°. */
const PARALELA = Math.sin(Math.PI / 180);

/**
 * Para cada lado propio, la cota hasta la línea paralela más cercana que
 * tiene por delante y que lo enfrenta en algún tramo. `centro` es un punto
 * de adentro de la pieza: dice hacia dónde es afuera. `donde` es en qué parte
 * del tramo enfrentado va la cota (0,5 en el medio). `minimo` es lo que tiene
 * que haber entre los dos para que valga la cota: una cara al ras no es a
 * cuánto está.
 */
export function cotasAlLado(
  propios: Lado[],
  centro: Punto,
  lineas: Lado[],
  donde = 0.5,
  minimo = 0
): CotaAlLado[] {
  const cotas: CotaAlLado[] = [];
  for (const lado of propios) {
    const largo = Math.hypot(lado.b.x - lado.a.x, lado.b.y - lado.a.y);
    if (!(largo > 0)) continue;
    const d = { x: (lado.b.x - lado.a.x) / largo, y: (lado.b.y - lado.a.y) / largo };
    let n = { x: -d.y, y: d.x };
    if ((centro.x - lado.a.x) * n.x + (centro.y - lado.a.y) * n.y > 0) n = { x: -n.x, y: -n.y };

    let mejor: CotaAlLado | null = null;
    for (const l of lineas) {
      const ll = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
      if (!(ll > 0)) continue;
      const cruz = (d.x * (l.b.y - l.a.y) - d.y * (l.b.x - l.a.x)) / ll;
      if (Math.abs(cruz) > PARALELA) continue;
      const s = (l.a.x - lado.a.x) * n.x + (l.a.y - lado.a.y) * n.y;
      if (!(s > minimo) || (mejor && s >= mejor.largo)) continue;
      // Que lo enfrente: los dos tramos se pisan a lo largo.
      const t1 = (l.a.x - lado.a.x) * d.x + (l.a.y - lado.a.y) * d.y;
      const t2 = (l.b.x - lado.a.x) * d.x + (l.b.y - lado.a.y) * d.y;
      const desde = Math.max(0, Math.min(t1, t2));
      const hasta = Math.min(largo, Math.max(t1, t2));
      if (!(hasta - desde > largo * 1e-3)) continue;
      const t = desde + (hasta - desde) * donde;
      const pie = { x: lado.a.x + d.x * t, y: lado.a.y + d.y * t };
      mejor = { desde: pie, hasta: { x: pie.x + n.x * s, y: pie.y + n.y * s }, normal: n, largo: s };
    }
    if (mejor) cotas.push(mejor);
  }
  return cotas;
}
