import { ANCHO_SIDEBAR_CERRADO } from "@/lib/layout";

export default function AppShell({
  children,
  sidebar,
  pantallaCompleta = false,
}: {
  children: React.ReactNode;
  /** La franja lateral fija (`ObraSidebar`). Al ser `position: fixed` no
   *  empuja el contenido sola — el padding de acá abajo es lo que le deja
   *  el lugar, siempre del ancho cerrado: abrirse es una superposición. */
  sidebar?: React.ReactNode;
  /**
   * Para una pantalla que es una mesa de trabajo y no una página que se lee
   * —el editor de plantas—: usa todo el ancho de la ventana y casi no deja
   * margen, así lo que hay adentro puede medir justo el alto de la ventana y
   * no hace falta correr la página para verlo entero.
   */
  pantallaCompleta?: boolean;
}) {
  // Toda la app va sobre el gris de la mesa técnica (lib/mesa-tecnica.ts),
  // con los paneles en blanco encima. El 2D y el 3D van de borde a borde,
  // como un programa de dibujo: sus barras son el marco.
  const borde = pantallaCompleta ? 0 : 40;
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#F3F4F6",
        color: "#1C2026",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      {sidebar}

      <section
        className={pantallaCompleta ? "marco-de-pantalla marco-completo" : "marco-de-pantalla"}
        style={{
          // Sin tope de ancho, en todas (pedido del usuario, 15/12/2026: "si
          // toma todo el borde, que lo tome en toda la app"). Antes sólo el
          // cómputo lo sacaba, y cada pantalla arrancaba en otro lugar.
          maxWidth: "none",
          margin: "0 auto",
          padding: `${borde}px ${borde}px ${pantallaCompleta ? borde : 80}px ${
            (sidebar ? ANCHO_SIDEBAR_CERRADO : 0) + borde
          }px`,
        }}
      >
        {children}
      </section>
    </main>
  );
}
