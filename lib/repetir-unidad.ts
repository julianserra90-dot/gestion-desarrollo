/**
 * Repetir una unidad en la misma planta: se toman todas sus superficies de
 * venta —el depto, su galería, su patio— y se ponen de nuevo donde se haga
 * clic, con el nombre de unidad que sigue. Pedido del usuario, 15/12/2026: en
 * 3 de Febrero la misma silueta se repite en las tres unidades de la planta,
 * "podría estar bueno poder copiar las siluetas para que sea más rápido".
 *
 * Sin base de datos ni React: lo usa el editor de plantas.
 */

import type { Punto } from "@/lib/planta-dibujo";
import { claveDeUnidad, type Superficie } from "@/lib/planta-superficies";
import { correr, corrimientoParaPegar, type Recta } from "@/lib/pegar-figura";

/** Lo que se lleva la copia: las superficies tal como estaban, y cómo se ponen. */
export type CopiaDeUnidad = {
  superficies: Superficie[];
  /** Cuartos de vuelta, en el sentido del reloj: 0 a 3. */
  giro: number;
  /** Espejada de izquierda a derecha, para la unidad de enfrente. */
  espejada: boolean;
};

/** Las superficies que se llevan al tocar una: las de su unidad, o ella sola si no tiene. */
export function superficiesDeSuUnidad(tocada: Superficie, todas: Superficie[]): Superficie[] {
  const clave = claveDeUnidad(tocada.unidad);
  return clave ? todas.filter((s) => claveDeUnidad(s.unidad) === clave) : [tocada];
}

/**
 * La unidad que sigue a la copiada, mirando las que ya hay en la planta:
 * "Unidad 1" → "Unidad 2" (o la siguiente a la más alta), "A" → "B",
 * "1.º A" → "1.º B". Una sin número ni letra al final sigue con " 2". Sin
 * unidad —un hall, la circulación— sigue sin unidad.
 */
export function siguienteUnidad(unidad: string, unidades: string[]): string {
  const u = unidad.trim();
  if (!u) return "";

  const letra = /^(|.*[^\p{L}])(\p{L})$/u.exec(u);
  if (letra && /[a-z]/i.test(letra[2])) {
    const base = letra[1];
    const mayuscula = letra[2] === letra[2].toUpperCase();
    const usadas = [u, ...unidades].flatMap((x) => {
      const m = /^(|.*[^\p{L}])(\p{L})$/u.exec(x.trim());
      return m && /[a-z]/i.test(m[2]) && claveDeUnidad(m[1]) === claveDeUnidad(base)
        ? [m[2].toLowerCase().charCodeAt(0)]
        : [];
    });
    const siguiente = Math.max(...usadas) + 1;
    if (siguiente <= "z".charCodeAt(0)) {
      const l = String.fromCharCode(siguiente);
      return base + (mayuscula ? l.toUpperCase() : l);
    }
  }

  const numero = /^(.*?)(\d+)$/.exec(u);
  const base = numero ? numero[1] : `${u} `;
  const usados = unidades.flatMap((x) => {
    const m = /^(.*?)(\d+)$/.exec(x.trim());
    return m && claveDeUnidad(m[1]) === claveDeUnidad(base) ? [Number(m[2])] : [];
  });
  return `${base}${Math.max(numero ? Number(numero[2]) : 1, ...usados) + 1}`;
}

/** El centro del rectángulo que encierra a todas. */
function centroDeTodas(superficies: Superficie[]): Punto {
  const xs = superficies.flatMap((s) => s.puntos.map((p) => p.x));
  const ys = superficies.flatMap((s) => s.puntos.map((p) => p.y));
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/**
 * La copia bajo el puntero, con su centro en `centro`, girada y espejada
 * como se pidió, y pegada a lo dibujado (`corrimientoParaPegar`).
 */
export function ubicarCopia(
  copia: CopiaDeUnidad,
  centro: Punto,
  puntos: Punto[],
  lineas: Recta[],
  tolerancia: number
): Superficie[] {
  if (copia.superficies.length === 0) return [];
  const c = centroDeTodas(copia.superficies);
  const giro = ((copia.giro % 4) + 4) % 4;
  const mover = (p: Punto): Punto => {
    let x = p.x - c.x;
    let y = p.y - c.y;
    if (copia.espejada) x = -x;
    for (let i = 0; i < giro; i++) [x, y] = [-y, x];
    return { x: centro.x + x, y: centro.y + y };
  };
  const puestas = copia.superficies.map((s) => ({ ...s, puntos: s.puntos.map(mover) }));
  const en = corrimientoParaPegar(
    puestas.flatMap((s) => s.puntos),
    puntos,
    lineas,
    tolerancia
  );
  return puestas.map((s) => ({ ...s, puntos: correr(s.puntos, en) }));
}
