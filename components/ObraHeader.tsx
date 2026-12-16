import Link from "next/link";
import Logo from "@/components/Logo";
import Volver from "@/components/Volver";

type Obra = {
  /** Identificador que va en la URL. */
  slug: string;
  nombre: string;
  ubicacion: string | null;
  estado: string;
};

export type Solapa = { key: string; label: string; path: string };

/**
 * Las secciones de una obra, en dos niveles y dos grupos: la plata y la obra.
 *
 * Diez solapas en una fila obligaban a leerlas todas para encontrar una, y
 * ponían Dólares al mismo nivel que Rubros, que no se parecen en nada. Partido
 * en dos, la pregunta que se hace primero —¿vengo a mirar plata o a mirar cómo
 * va la obra?— se contesta antes de buscar.
 *
 * Cada grupo entra por su resumen: Economía por el balance entre socias, Obra
 * por el estado general —avance contra calendario—. Las dos portadas contestan
 * "¿cómo venimos?" antes de que haya que abrir nada.
 */
export const SECCIONES: (Solapa & { hijas?: Solapa[] })[] = [
  {
    key: "economia",
    label: "Economía",
    path: "",
    hijas: [
      { key: "economia", label: "Balance", path: "" },
      { key: "gastos", label: "Gastos", path: "/gastos" },
      { key: "ingresos", label: "Ingresos", path: "/ingresos" },
      // Al lado de Ingresos porque es su otra mitad: Ingresos dice qué entró,
      // Inversores dice cuánto falta que entre.
      { key: "inversores", label: "Inversores y compradores", path: "/inversores" },
      // Lo que se vende: cada unidad sale del plano, y su comprador es una
      // ficha de Inversores.
      { key: "unidades", label: "Unidades", path: "/unidades" },
      { key: "flujo", label: "Flujo", path: "/flujo" },
      { key: "lote", label: "Lote", path: "/lote" },
      { key: "dolares", label: "Dólares", path: "/dolares" },
      // Última porque es la conclusión: si el negocio cierra. Las de antes son
      // la plata que se mueve; ésta, lo que queda al final.
      { key: "beneficio", label: "Beneficio", path: "/beneficio" },
    ],
  },
  {
    key: "obra",
    label: "Obra",
    path: "/estado",
    hijas: [
      { key: "estado", label: "Estado", path: "/estado" },
      { key: "presupuestos", label: "Presupuestos", path: "/presupuestos" },
      { key: "avances", label: "Avances", path: "/avances" },
      { key: "fotos", label: "Fotos", path: "/fotos" },
      // Todo lo que se fue cargando —documentos, planos, facturas, fotos—.
      // Entra por su primera solapa, "Documentos y versiones"; la segunda,
      // "Carpetas", lo muestra ordenado como un Drive. La clave sigue siendo
      // "documentos": las fichas de un documento cuelgan de acá.
      { key: "documentos", label: "Archivo", path: "/documentos" },
      // Al lado del Archivo pero no adentro: allá el plano se guarda, acá se
      // calca para medirlo y se levanta en 3D.
      { key: "plantas", label: "Plantas y 3D", path: "/plantas" },
      { key: "rubros", label: "Rubros y Tareas", path: "/rubros" },
      // Qué material entró a la obra. Va en Obra y no en Economía: la plata de
      // esas compras ya está en Gastos; acá interesan las cantidades.
      { key: "materiales", label: "Materiales", path: "/materiales" },
      // Cuánto se le pagó a cada gremio y cuánto le resta. Estaba adentro de
      // Presupuestos; es lo que se mira todas las semanas, va a la vista.
      { key: "gremios", label: "Gremios", path: "/presupuestos/gremios" },
    ],
  },
];

export default function ObraHeader({
  obra,
  activeSection,
  ocultarNav = false,
}: {
  obra: Obra;
  activeSection: string;
  /** Prototipo: en la pantalla que ya tiene la barra lateral, las dos filas
   *  de pestañas de acá abajo quedarían dobladas con la navegación. */
  ocultarNav?: boolean;
}) {
  const href = (path: string) => `/obras/${obra.slug}${path}`;

  // La sección de arriba que corresponde: la propia, o la madre de la activa.
  const seccion = SECCIONES.find(
    (s) => s.key === activeSection || s.hijas?.some((h) => h.key === activeSection)
  );

  return (
    <>
      {/* El "← Volver" sale solo en toda pantalla que esté adentro de una
          solapa (fichas, formularios, detalles): sin él, salir de cualquiera
          era volver a entrar por el menú. */}
      <Volver />

      {/* Sólo la identidad de la obra. "Editar obra" y "Volver a obras"
          viven en la barra lateral, que está en todas las pantallas: acá se
          repetían en cada una. Sin la ubicación, el nombre y el logo nada
          más (pedido del usuario, 15/12/2026): más alto para lo de abajo. */}
      <header style={header}>
        <div>
          <p style={eyebrow}>{obra.estado}</p>
          <h2 style={title}>{obra.nombre}</h2>
        </div>

        <Logo acompana />
      </header>

      {!ocultarNav && (
        <>
          <nav style={tabsContainer}>
            {SECCIONES.map((s) => (
              <Link
                key={s.key}
                href={href(s.path)}
                style={seccion?.key === s.key ? tabActive : tabItem}
              >
                {s.label}
              </Link>
            ))}
          </nav>

          {seccion?.hijas && (
            <nav style={subTabsContainer}>
              {seccion.hijas.map((h) => (
                <Link
                  key={h.key}
                  href={href(h.path)}
                  style={activeSection === h.key ? subTabActive : subTabItem}
                >
                  {h.label}
                </Link>
              ))}
            </nav>
          )}
        </>
      )}
    </>
  );
}

const header = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  borderBottom: "1px solid #E3E6EA",
  paddingBottom: "16px",
  marginBottom: "20px",
};

const eyebrow = {
  fontSize: "12px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.1em",
  color: "#5B6470",
  margin: 0,
};

const title = {
  fontSize: "36px",
  fontWeight: 500,
  letterSpacing: "-0.01em",
  margin: "6px 0 0",
};

const tabsContainer = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: "8px",
  marginBottom: "32px",
};

// Pastilla en vez de recuadro: la que está activa se nota como un botón
// tocable, no como una celda seleccionada.
const tabItem = {
  color: "#1C2026",
  textDecoration: "none",
  border: "1px solid #E3E6EA",
  borderRadius: "999px",
  padding: "10px 16px",
  fontSize: "14px",
  background: "#ffffff",
};

const tabActive = {
  ...tabItem,
  color: "#ffffff",
  border: "1px solid #1C2026",
  background: "#1C2026",
};

// El segundo nivel no repite las cajas del primero: si las dos filas se ven
// igual, no se entiende cuál cuelga de cuál.
const subTabsContainer = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: "20px",
  marginTop: "-16px",
  marginBottom: "32px",
  paddingBottom: "12px",
  borderBottom: "1px solid #E3E6EA",
};

const subTabItem = {
  color: "#5B6470",
  textDecoration: "none",
  fontSize: "14px",
  paddingBottom: "4px",
  borderBottom: "2px solid transparent",
};

const subTabActive = {
  ...subTabItem,
  color: "#1C2026",
  borderBottom: "2px solid #1C2026",
};
