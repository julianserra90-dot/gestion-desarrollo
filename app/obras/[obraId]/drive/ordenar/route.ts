import { moverArchivo, retirarCarpetasViejas } from "@/lib/drive";
import { getObraPorSlug } from "@/lib/obras";
import { ubicacionesDeObra } from "@/lib/orden-drive";
import { createClient } from "@/lib/supabase/server";

/**
 * Ordena en Drive todo lo que la obra ya tiene subido: cada archivo a la
 * carpeta que le toca por rubro o por mes (`lib/carpetas-drive.ts`).
 *
 * Nació para lo subido antes de que hubiera ese orden, cuando todo caía en
 * cinco carpetas sueltas (documentos, comprobantes, fotos, plantas, portada),
 * pero se puede volver a correr cuando haga falta —por ejemplo, después de
 * cambiarle el nombre a un rubro—: lo que ya está en su lugar no se toca.
 *
 *   GET   qué iría a cada carpeta, sin mover nada
 *   POST  lo mueve, y manda a la papelera las carpetas viejas que quedaron vacías
 *
 * Sólo admin: mueve archivos de la obra entera.
 */

async function preparar(obraId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: new Response("No autenticado", { status: 401 }) };

  const { data: perfil } = await supabase.from("perfiles").select("rol").eq("id", user.id).maybeSingle();
  if (perfil?.rol !== "admin") return { error: new Response("Sólo admin", { status: 403 }) };

  const obra = await getObraPorSlug(obraId);
  if (!obra) return { error: new Response("Obra no encontrada", { status: 404 }) };

  return { obra, ubicaciones: await ubicacionesDeObra(supabase, obra.id) };
}

export async function GET(_request: Request, { params }: { params: Promise<{ obraId: string }> }) {
  const r = await preparar((await params).obraId);
  if ("error" in r) return r.error;

  const porCarpeta: Record<string, number> = {};
  for (const u of r.ubicaciones) {
    const clave = u.camino.join(" / ");
    porCarpeta[clave] = (porCarpeta[clave] ?? 0) + 1;
  }

  return Response.json({
    obra: r.obra.slug,
    archivos: r.ubicaciones.length,
    porCarpeta: Object.fromEntries(Object.entries(porCarpeta).sort(([a], [b]) => a.localeCompare(b, "es"))),
  });
}

export async function POST(_request: Request, { params }: { params: Promise<{ obraId: string }> }) {
  const r = await preparar((await params).obraId);
  if ("error" in r) return r.error;

  const cuenta = { movido: 0, "ya estaba": 0, falta: 0 };
  const faltan: string[] = [];
  const errores: string[] = [];

  // De a uno: en paralelo, dos archivos del mismo mes crearían la carpeta del
  // mes dos veces.
  for (const u of r.ubicaciones) {
    try {
      const resultado = await moverArchivo(u.id, r.obra.slug, u.camino);
      cuenta[resultado]++;
      if (resultado === "falta") faltan.push(`${u.que} (${u.id})`);
    } catch (e) {
      errores.push(`${u.que} (${u.id}): ${e instanceof Error ? e.message : "error"}`);
    }
  }

  // Si algo no se pudo mover, las carpetas viejas no se tocan: pueden tenerlo.
  const carpetasViejas = errores.length === 0 ? await retirarCarpetasViejas(r.obra.slug) : [];

  return Response.json({ obra: r.obra.slug, ...cuenta, faltan, errores, carpetasViejas });
}
