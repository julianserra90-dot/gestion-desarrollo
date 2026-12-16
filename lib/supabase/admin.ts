import { createClient as crearCliente } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Cliente de Supabase con la clave de servicio: el único que puede invitar
 * usuarios y leer sus emails.
 *
 * Esa clave **saltea el RLS entero**, así que este cliente no se usa para leer
 * ni escribir datos de la app —para eso está el de `server.ts`, que va con la
 * sesión de quien pide y respeta las policies—. Sólo para `auth.admin`, y
 * siempre después de comprobar que quien lo pide es administrador.
 *
 * La variable no lleva `NEXT_PUBLIC_` a propósito: así Next no la mete nunca
 * en lo que se manda al navegador. Si falta, devuelve null en vez de tirar: la
 * pantalla de Usuarios sigue andando y explica qué falta configurar.
 */
export function crearClienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !clave) return null;

  return crearCliente<Database>(url, clave, {
    // Es un cliente de servidor, sin persona detrás: no guarda ni refresca
    // sesión, que además se mezclaría entre pedidos.
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
