/**
 * Acceso al Drive de la aplicación.
 *
 * SÓLO SERVIDOR. Nunca importar esto desde un componente cliente: usa el
 * refresh token, que es una credencial.
 *
 * Se habla con la API REST de Google directamente con fetch, en vez de usar el
 * paquete `googleapis`, que pesa cientos de megas y trae todas las APIs de
 * Google cuando acá se usan cuatro endpoints.
 *
 * El permiso es `drive.file`: la app sólo ve y toca los archivos que ella misma
 * creó. Aunque el token se filtrara, el resto del Drive queda fuera de alcance.
 */

import type { Camino } from "@/lib/carpetas-drive";

const CARPETA_MIME = "application/vnd.google-apps.folder";
const RAIZ = "Gestión de desarrollo";

// El access token dura una hora. Se cachea para no pedir uno nuevo por request.
let tokenCache: { valor: string; venceEn: number } | null = null;
const carpetasCache = new Map<string, string>();

function requerir(nombre: string) {
  const valor = process.env[nombre];

  if (!valor) {
    throw new Error(
      `Falta ${nombre} en .env.local. Corré "node scripts/autorizar-drive.mjs" para generarlo.`
    );
  }

  return valor;
}

async function getAccessToken() {
  if (tokenCache && tokenCache.venceEn > Date.now() + 60_000) {
    return tokenCache.valor;
  }

  const respuesta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requerir("GOOGLE_DRIVE_CLIENT_ID"),
      client_secret: requerir("GOOGLE_DRIVE_CLIENT_SECRET"),
      refresh_token: requerir("GOOGLE_DRIVE_REFRESH_TOKEN"),
      grant_type: "refresh_token",
    }),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok || !datos.access_token) {
    throw new Error(
      `Google rechazó el refresh token (${datos.error ?? respuesta.status}). ` +
        `Si la app quedó en estado "Testing", el token vence a los 7 días: ` +
        `pasala a "In production" y volvé a autorizar.`
    );
  }

  tokenCache = {
    valor: datos.access_token,
    venceEn: Date.now() + datos.expires_in * 1000,
  };

  return tokenCache.valor;
}

async function api(ruta: string, init: RequestInit = {}) {
  const token = await getAccessToken();

  const respuesta = await fetch(`https://www.googleapis.com/drive/v3/${ruta}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text();
    throw new Error(`Drive respondió ${respuesta.status}: ${detalle.slice(0, 300)}`);
  }

  return respuesta;
}

/** Busca una carpeta por nombre dentro de otra, y la crea si no existe. */
async function asegurarCarpeta(nombre: string, padreId?: string): Promise<string> {
  const clave = `${padreId ?? "raiz"}/${nombre}`;
  const cacheada = carpetasCache.get(clave);
  if (cacheada) return cacheada;

  // Las comillas simples del nombre romperían la query de Drive.
  const nombreEscapado = nombre.replace(/'/g, "\\'");

  const filtros = [
    `name = '${nombreEscapado}'`,
    `mimeType = '${CARPETA_MIME}'`,
    "trashed = false",
    padreId ? `'${padreId}' in parents` : null,
  ].filter(Boolean);

  const busqueda = await api(
    `files?q=${encodeURIComponent(filtros.join(" and "))}&fields=files(id,name)&orderBy=createdTime&pageSize=10`
  );
  const { files } = (await busqueda.json()) as { files?: { id: string; name: string }[] };

  // El nombre se compara acá, exacto: "Portada" no es la "portada" de antes,
  // por más que a Drive le pueda dar igual la mayúscula.
  const existente = files?.find((f) => f.name === nombre);
  if (existente) {
    carpetasCache.set(clave, existente.id);
    return existente.id;
  }

  const creacion = await api("files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: nombre,
      mimeType: CARPETA_MIME,
      ...(padreId ? { parents: [padreId] } : {}),
    }),
  });

  const { id } = await creacion.json();
  carpetasCache.set(clave, id);
  return id;
}

/**
 * Devuelve la carpeta donde va un archivo, creando el árbol si hace falta:
 *
 *   Gestión de desarrollo / <obra> / <camino>
 *
 * El camino sale de `carpetaDrive` (`lib/carpetas-drive.ts`).
 */
export async function carpetaDe(obraSlug: string, camino: Camino) {
  let id = await carpetaDeObra(obraSlug);
  for (const nombre of camino) id = await asegurarCarpeta(nombre, id);
  return id;
}

/**
 * La carpeta de la obra (Gestión de desarrollo / <obra>), con las de fotos,
 * facturas, cotizaciones y demás adentro. Se crea si todavía no subió
 * nada, así el enlace nunca lleva a una carpeta que no existe.
 */
export async function carpetaDeObra(obraSlug: string) {
  const raiz = await asegurarCarpeta(RAIZ);
  return asegurarCarpeta(obraSlug, raiz);
}

/** La dirección de una carpeta en la web de Drive. */
export function enlaceDeCarpeta(carpetaId: string) {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(carpetaId)}`;
}

export type ArchivoSubido = {
  id: string;
  nombre: string;
  mimeType: string;
  tamano: number;
};

export async function subirArchivo({
  archivo,
  nombre,
  obraSlug,
  carpeta,
}: {
  archivo: File | Blob;
  nombre: string;
  obraSlug: string;
  carpeta: Camino;
}): Promise<ArchivoSubido> {
  const carpetaId = await carpetaDe(obraSlug, carpeta);
  const mimeType = archivo.type || "application/octet-stream";
  const boundary = `gd-${crypto.randomUUID()}`;

  const cuerpo = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify({ name: nombre, parents: [carpetaId] }),
    `\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    archivo,
    `\r\n--${boundary}--`,
  ]);

  const token = await getAccessToken();

  const respuesta = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: cuerpo,
    }
  );

  if (!respuesta.ok) {
    const detalle = await respuesta.text();
    throw new Error(`No se pudo subir a Drive: ${detalle.slice(0, 300)}`);
  }

  const datos = await respuesta.json();

  return {
    id: datos.id,
    nombre: datos.name,
    mimeType: datos.mimeType,
    tamano: Number(datos.size ?? 0),
  };
}

/**
 * Trae el contenido de un archivo.
 *
 * Devuelve la respuesta cruda para poder pasarle el stream al navegador sin
 * cargar el archivo entero en memoria del servidor.
 */
export async function descargarArchivo(fileId: string) {
  return api(`files/${fileId}?alt=media`);
}

export async function eliminarArchivo(fileId: string) {
  await api(`files/${fileId}`, { method: "DELETE" });
}

/**
 * Lleva un archivo ya subido a su carpeta, si no está ahí. El id no cambia, así
 * que lo que la base tiene guardado sigue apuntando al mismo archivo.
 *
 * Un archivo que ya no está en Drive (se borró a mano) vuelve como "falta" en
 * vez de cortar todo: el reordenamiento de una obra entera sigue con los demás.
 */
export async function moverArchivo(
  fileId: string,
  obraSlug: string,
  camino: Camino
): Promise<"movido" | "ya estaba" | "falta"> {
  const destino = await carpetaDe(obraSlug, camino);

  let padres: string[];
  try {
    const respuesta = await api(`files/${encodeURIComponent(fileId)}?fields=parents,trashed`);
    const datos = (await respuesta.json()) as { parents?: string[]; trashed?: boolean };
    if (datos.trashed) return "falta";
    padres = datos.parents ?? [];
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Drive respondió 404")) return "falta";
    throw e;
  }

  if (padres.length === 1 && padres[0] === destino) return "ya estaba";

  const quitar = padres.filter((p) => p !== destino).join(",");
  await api(
    `files/${encodeURIComponent(fileId)}?addParents=${destino}` +
      (quitar ? `&removeParents=${quitar}` : "") +
      "&fields=id",
    { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" }
  );
  return "movido";
}

/**
 * Las carpetas de antes del orden por rubro y por mes: `documentos`,
 * `comprobantes`, `fotos`, `plantas` y `portada`, cada una con todo junto
 * adentro. Las que quedaron vacías van a la papelera de Drive —de ahí se
 * recuperan durante 30 días—; una que todavía tenga algo se deja, para no
 * perder nada que la base no conozca.
 */
export async function retirarCarpetasViejas(obraSlug: string) {
  const obra = await carpetaDeObra(obraSlug);
  const hijas = await api(
    `files?q=${encodeURIComponent(
      `'${obra}' in parents and mimeType = '${CARPETA_MIME}' and trashed = false`
    )}&fields=files(id,name)&pageSize=100`
  );
  const { files } = (await hijas.json()) as { files?: { id: string; name: string }[] };

  const resultado: { carpeta: string; quedan: number }[] = [];
  for (const nombre of ["documentos", "comprobantes", "fotos", "plantas", "portada", "unidades"]) {
    const vieja = files?.find((f) => f.name === nombre);
    if (!vieja) continue;

    const contenido = await api(
      `files?q=${encodeURIComponent(`'${vieja.id}' in parents and trashed = false`)}&fields=files(id)&pageSize=10`
    );
    const quedan = ((await contenido.json()) as { files?: unknown[] }).files?.length ?? 0;

    if (quedan === 0) {
      await api(`files/${vieja.id}?fields=id`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trashed: true }),
      });
    }
    resultado.push({ carpeta: nombre, quedan });
  }

  return resultado;
}

/** Chequeo de configuración: confirma que las credenciales funcionan. */
export async function probarConexion() {
  const raiz = await asegurarCarpeta(RAIZ);
  return { ok: true as const, carpetaRaiz: raiz };
}
