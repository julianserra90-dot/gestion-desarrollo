import Link from "next/link";
import AppSidebar from "@/components/AppSidebar";
import Logo from "@/components/Logo";
import { formatDate } from "@/lib/format";
import { ANCHO_SIDEBAR_CERRADO } from "@/lib/layout";
import { createClient } from "@/lib/supabase/server";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ archivadas?: string }>;
}) {
  const { archivadas } = await searchParams;
  const viendoArchivadas = archivadas === "1";

  const supabase = await createClient();

  const consultaObras = supabase
    .from("obras")
    .select(
      "id, slug, nombre, ubicacion, domicilio, unidades_funcionales, pisos, estado, fecha_inicio, fecha_fin_estimada, imagen_drive_id"
    )
    .order("nombre");

  const [{ data: obras, error }, { data: resumenes }, { count: cantArchivadas }] =
    await Promise.all([
      viendoArchivadas
        ? consultaObras.not("archivada_en", "is", null)
        : consultaObras.is("archivada_en", null),
      supabase.from("obra_resumen").select("obra_id, avance_fisico"),
      supabase
        .from("obras")
        .select("*", { count: "exact", head: true })
        .not("archivada_en", "is", null),
    ]);

  if (error) {
    return (
      <main style={page}>
        <p style={eyebrow}>Error</p>
        <h1 style={title}>No se pudieron cargar las obras</h1>
        <p style={subtitle}>{error.message}</p>
      </main>
    );
  }

  const resumenPorObra = new Map(
    (resumenes ?? []).map((item) => [item.obra_id, item])
  );

  return (
    <main style={page} className="marco-de-pantalla">
      <AppSidebar activo="obras" />

      <header style={header}>
        {/* El logo hace de título: las tarjetas de abajo ya dicen que esto es
            el listado de obras. Lo archivado sí se anuncia, porque si no la
            pantalla se ve igual que la principal con menos obras. */}
        <div>
          <h1 style={marca}>
            <Logo acompana />
          </h1>

          {viendoArchivadas && (
            <>
              <h2 style={title}>Obras archivadas</h2>
              <p style={subtitle}>
                Estas obras no aparecen en el listado principal. Entrá a una
                para desarchivarla.
              </p>
            </>
          )}
        </div>

        <div style={headerActions}>
          {viendoArchivadas ? (
            <Link href="/" style={buttonLink}>
              Ver obras activas
            </Link>
          ) : (
            <Link href="/prefactibilidades" style={buttonLinkSecundario}>
              Estudio prefactibilidad
            </Link>
          )}
          {!viendoArchivadas && (
            <Link href="/obras/nueva" style={buttonLink}>
              Nueva obra
            </Link>
          )}
        </div>
      </header>

      {obras?.length === 0 && (
        <p style={subtitle}>
          {viendoArchivadas
            ? "No hay obras archivadas."
            : "Todavía no hay obras cargadas."}
        </p>
      )}

      <section style={obraGrid}>
        {obras?.map((obra) => {
          const resumen = resumenPorObra.get(obra.id);
          const avance = resumen?.avance_fisico ?? 0;

          // Sólo lo que está cargado: una fila con "—" ocupa el mismo lugar
          // que un dato y no dice nada. En el listado importa qué obra es,
          // no cuánto se gastó.
          const detalles = [
            obra.unidades_funcionales
              ? {
                  etiqueta:
                    obra.unidades_funcionales === 1
                      ? "Unidad funcional"
                      : "Unidades funcionales",
                  valor: String(obra.unidades_funcionales),
                }
              : null,
            obra.pisos !== null
              ? {
                  etiqueta: "Pisos",
                  valor: obra.pisos === 0 ? "Sólo PB" : `PB + ${obra.pisos}`,
                }
              : null,
            obra.fecha_inicio
              ? { etiqueta: "Inicio", valor: formatDate(obra.fecha_inicio) }
              : null,
            obra.fecha_fin_estimada
              ? {
                  etiqueta: "Fin estimado",
                  valor: formatDate(obra.fecha_fin_estimada),
                }
              : null,
          ].filter((d): d is { etiqueta: string; valor: string } => Boolean(d));

          return (
            <Link key={obra.id} href={`/obras/${obra.slug}`} style={obraCard}>
              {/* La misma caja apaisada, tenga o no imagen cargada: así las
                  tarjetas quedan de la misma altura entre sí y no saltan
                  cuando se le agrega una imagen a una obra que no tenía. */}
              {obra.imagen_drive_id ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/archivos/${obra.imagen_drive_id}`}
                  alt=""
                  loading="lazy"
                  style={obraImagen}
                />
              ) : (
                <div style={obraImagen} />
              )}

              <div style={obraContenido}>
                <div>
                  <p style={eyebrow}>{obra.estado}</p>
                  <h2 style={obraTitle}>{obra.nombre}</h2>
                  {obra.domicilio && (
                    <p style={obraAddress}>{obra.domicilio}</p>
                  )}
                  <p style={obraLocation}>{obra.ubicacion}</p>
                </div>

                <div style={progressBlock}>
                  <div style={progressTop}>
                    <span>Avance</span>
                    <strong>{avance}%</strong>
                  </div>

                  <div style={progressBackground}>
                    <div
                      style={{
                        ...progressFill,
                        width: `${avance}%`,
                      }}
                    />
                  </div>
                </div>

                <div style={meta}>
                  {detalles.map((d) => (
                    <div key={d.etiqueta} style={metaRow}>
                      <span>{d.etiqueta}</span>
                      <strong>{d.valor}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </Link>
          );
        })}
      </section>

      {!viendoArchivadas && (cantArchivadas ?? 0) > 0 && (
        <p style={footerNota}>
          <Link href="/?archivadas=1" style={footerLink}>
            Ver {cantArchivadas} obra{cantArchivadas === 1 ? "" : "s"} archivada
            {cantArchivadas === 1 ? "" : "s"}
          </Link>
        </p>
      )}
    </main>
  );
}

const page = {
  minHeight: "100vh",
  background: "#ffffff",
  color: "#111111",
  fontFamily: "Arial, Helvetica, sans-serif",
  padding: `56px 56px 56px ${ANCHO_SIDEBAR_CERRADO + 56}px`,
};

const header = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  borderBottom: "1px solid #eeeeee",
  paddingBottom: "32px",
  marginBottom: "40px",
};

const headerActions = {
  display: "flex",
  gap: "12px",
  alignItems: "center",
};

const eyebrow = {
  fontSize: "12px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.1em",
  color: "#777777",
  margin: 0,
};

const marca = {
  margin: 0,
  display: "flex",
};

const title = {
  fontSize: "42px",
  fontWeight: 500,
  letterSpacing: "-0.01em",
  margin: "10px 0",
};

const subtitle = {
  color: "#666666",
  margin: 0,
  fontSize: "16px",
};

// El estudio de un terreno no es una obra: va al lado de "Nueva obra" porque
// es lo otro que se empieza desde acá, pero en blanco, que es la acción
// secundaria.
const buttonLinkSecundario = {
  background: "#ffffff",
  color: "#111111",
  border: "1px solid #dcdcdc",
  borderRadius: "10px",
  padding: "12px 20px",
  fontSize: "14px",
  textDecoration: "none",
};

const buttonLink = {
  background: "#111111",
  color: "#ffffff",
  border: "1px solid #111111",
  borderRadius: "10px",
  padding: "12px 20px",
  fontSize: "14px",
  textDecoration: "none",
};

const footerNota = {
  marginTop: "40px",
  paddingTop: "24px",
  borderTop: "1px solid #eeeeee",
};

const footerLink = {
  color: "#666666",
  fontSize: "14px",
};

// Tarjetas de ancho fijo centradas en la pantalla, no una grilla que arranca
// pegada a la izquierda: con tres obras, la grilla dejaba dos tercios de la
// pantalla vacíos a la derecha. Con flex y ancho fijo cada fila se centra
// sola, sea cual sea la cantidad de obras. El ancho máximo del contenedor es
// el de seis tarjetas más sus separaciones: entran como mucho seis por fila y
// en pantallas más anchas el bloque entero queda centrado.
const SEPARACION = 24;
const MAX_POR_FILA = 4;
// Abajo de esto la tarjeta se amontona: el nombre de la obra se parte y la
// fila de fechas no entra en un renglón.
const ANCHO_MINIMO = 280;

// El `calc` descuenta las separaciones del 25%: sin eso, cuatro columnas de
// 25% más tres huecos pasan del 100% y entran tres. El `max` con el ancho
// mínimo es lo que hace que la grilla baje sola a tres, dos o una columna
// cuando la pantalla se angosta, sin media queries.
const COLUMNA = `max(calc(${100 / MAX_POR_FILA}% - ${
  (SEPARACION * (MAX_POR_FILA - 1)) / MAX_POR_FILA
}px), ${ANCHO_MINIMO}px)`;

const obraGrid = {
  display: "grid",
  gridTemplateColumns: `repeat(auto-fit, minmax(${COLUMNA}, 1fr))`,
  gap: `${SEPARACION}px`,
};

const obraCard = {
  border: "1px solid rgba(17, 17, 17, 0.06)",
  borderRadius: "18px",
  textDecoration: "none",
  color: "#111111",
  display: "flex",
  flexDirection: "column" as const,
  background: "#ffffff",
  boxShadow:
    "0 1px 2px rgba(17, 17, 17, 0.04), 0 12px 28px -14px rgba(17, 17, 17, 0.16)",
  overflow: "hidden" as const,
};

// `contain` y no `cover`: la foto de una obra es un render o una fachada, y
// recortarle los bordes para llenar la caja le come justo el edificio. Entra
// entera y, si su proporción no es la de la caja, queda fondo a los costados.
// La caja va en 16:9, que es con lo que vienen los renders que se suben: así
// entran justas y no sobra fondo. El alto fijo —la proporción, no el tamaño—
// es lo que mantiene las tarjetas parejas entre sí.
const obraImagen = {
  width: "100%",
  aspectRatio: "16 / 9",
  objectFit: "contain" as const,
  display: "block",
  background: "#f4f4f4",
};

const obraContenido = {
  padding: "16px 20px",
  display: "flex",
  flexDirection: "column" as const,
  justifyContent: "space-between",
  flex: 1,
};

// Tres escalones de jerarquía: el nombre manda, el domicilio identifica, la
// localidad es el pie. Cada uno más chico y más claro que el anterior, para
// que el ojo los lea en ese orden sin pensarlo. Con la imagen arriba, la
// tarjeta entera ya ocupa bastante: el título achicado deja ver todo sin
// scroll.
const obraTitle = {
  fontSize: "20px",
  fontWeight: 400,
  margin: "8px 0 4px",
  lineHeight: 1.15,
};

const obraAddress = {
  color: "#333333",
  margin: 0,
  fontSize: "16px",
};

const obraLocation = {
  color: "#999999",
  margin: "3px 0 0",
  fontSize: "13px",
};

const progressBlock = {
  marginTop: "14px",
};

const progressTop = {
  display: "flex",
  justifyContent: "space-between",
  color: "#555555",
  fontSize: "14px",
  marginBottom: "10px",
};

const progressBackground = {
  height: "8px",
  borderRadius: "999px",
  background: "#eeeeee",
};

const progressFill = {
  height: "8px",
  borderRadius: "999px",
  background: "#111111",
};

const meta = {
  marginTop: "14px",
};

const metaRow = {
  display: "flex",
  justifyContent: "space-between",
  borderTop: "1px solid #eeeeee",
  paddingTop: "6px",
  marginTop: "6px",
  color: "#444444",
  fontSize: "14px",
};
