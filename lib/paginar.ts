/**
 * Supabase devuelve como mucho 1.000 filas por consulta (el `max-rows` de
 * PostgREST) y **corta callado**: no hay error, sólo faltan las de más. Una
 * obra grande pasa ese número en la medición del cómputo —cientos de
 * renglones por tarea— y lo que se cortaba se veía como si no existiera.
 *
 * Esto trae una consulta entera de a páginas. `pedir` arma la consulta de
 * nuevo para cada página con su `.range(desde, hasta)`, y tiene que llevar un
 * orden **único** (terminar en el id): con uno que repite valores, dos páginas
 * pueden traer la misma fila y saltearse otra.
 *
 * Sin Supabase adentro: sirve igual en el servidor que en una prueba.
 */
export const FILAS_POR_PAGINA = 1000;

type Respuesta<T> = { data: T[] | null; error: { message: string } | null };

export async function todasLasFilas<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<Respuesta<T>>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += FILAS_POR_PAGINA) {
    const { data, error } = await pedir(desde, desde + FILAS_POR_PAGINA - 1);
    if (error) return { data: filas, error };
    const pagina = data ?? [];
    filas.push(...pagina);
    // Una página que no vino llena es la última.
    if (pagina.length < FILAS_POR_PAGINA) return { data: filas, error: null };
  }
}
