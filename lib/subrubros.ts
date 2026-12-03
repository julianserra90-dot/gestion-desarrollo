/**
 * El orden de una lista de tareas por subrubro: el catálogo del cómputo, la
 * configuración de un rubro, el selector y la planilla.
 *
 * La lista viene en el orden en que se cargaron las tareas, y una que se
 * agrega después a un subrubro viejo quedaba al final, debajo del título del
 * último: "Encofrado visto" aparecía bajo "Metálica". Acá cada tarea vuelve
 * a su grupo.
 */

type ConSubrubro = { subrubro: string | null };

/** El título de las tareas sin subrubro, en un rubro que tiene subrubros. */
export const OTRAS = "Otras";

/**
 * Las tareas agrupadas por subrubro. Los grupos van en el orden en que
 * aparece su primera tarea, y dentro de cada uno se respeta el de la lista.
 * Las que no tienen subrubro van al final.
 */
export function porSubrubro<T extends ConSubrubro>(lista: readonly T[]): T[] {
  const grupos = new Map<string, number>();
  for (const t of lista) if (t.subrubro && !grupos.has(t.subrubro)) grupos.set(t.subrubro, grupos.size);
  const grupo = (t: T) => (t.subrubro ? grupos.get(t.subrubro)! : grupos.size);
  return lista
    .map((t, i) => ({ t, i }))
    .sort((a, b) => grupo(a.t) - grupo(b.t) || a.i - b.i)
    .map(({ t }) => t);
}

/**
 * El título que va arriba de la tarea `i` de una lista ya ordenada con
 * `porSubrubro`, o null si sigue en el grupo de la anterior. Las sin
 * subrubro sólo llevan título ("Otras") cuando vienen después de otras que
 * sí tienen: en un rubro sin subrubros no hace falta ninguno.
 */
export function tituloDeSubrubro<T extends ConSubrubro>(lista: readonly T[], i: number): string | null {
  const actual = lista[i]?.subrubro ?? null;
  if (i === 0) return actual;
  const anterior = lista[i - 1].subrubro ?? null;
  if (actual === anterior) return null;
  return actual ?? OTRAS;
}
