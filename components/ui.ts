/**
 * Estilos compartidos por las pantallas.
 *
 * Antes cada página repetía estos mismos objetos al final del archivo, lo que
 * hacía que un cambio de diseño hubiera que aplicarlo en siete lugares.
 *
 * Esquinas redondeadas y sombra suave en vez del recuadro plano de antes: las
 * tarjetas se leen como algo que flota sobre la página, no como una celda de
 * planilla. `SOMBRA`/`BORDE`/`RADIO` son los mismos tres valores en todos los
 * bloques, para que se sientan del mismo juego.
 */

import { MESA } from "@/lib/mesa-tecnica";

// La identidad de la mesa técnica (lib/mesa-tecnica.ts) en toda la app
// (pedido del usuario, 15/12/2026): paneles blancos de borde fino y esquinas
// chicas sobre el gris de la página, sin sombra que flote. Sólo aspecto.
export const SOMBRA = "0 1px 2px rgba(28, 32, 38, 0.05)";
export const BORDE = `1px solid ${MESA.linea}`;
export const RADIO = "8px";

export const eyebrow = {
  fontSize: "12px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.1em",
  color: MESA.tinta2,
  margin: 0,
};

export const pageTitle = {
  fontSize: "36px",
  fontWeight: 500,
  letterSpacing: "-0.01em",
  margin: "8px 0",
};

export const subtitle = {
  color: MESA.tinta2,
  margin: 0,
};

export const sectionHeader = {
  marginBottom: "28px",
};

// Las tarjetas de arriba de cada pantalla; si la ventana no da, bajan de a
// fila en vez de desbordar con scroll horizontal.
export const statsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
  gap: "20px",
};

export const statCard = {
  border: BORDE,
  borderRadius: RADIO,
  padding: "26px 28px",
  background: "#ffffff",
  boxShadow: SOMBRA,
};

export const label = {
  fontSize: "12px",
  color: MESA.tinta2,
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
  fontWeight: 600,
  margin: 0,
};

// Más pesado y con el interletrado ajustado, no más grande: con varias
// tarjetas por fila un monto largo ("$ 54.111.427,50") ya va justo, y
// agrandar el número lo hace saltar de línea o salirse de la tarjeta.
// `overflowWrap` queda como red de seguridad para el monto más largo que
// todavía no apareció.
export const statNumber = {
  fontSize: "20px",
  fontWeight: 600,
  letterSpacing: "-0.01em",
  margin: "12px 0 0",
  overflowWrap: "break-word" as const,
};

export const panel = {
  border: BORDE,
  borderRadius: RADIO,
  padding: "26px 28px",
  background: "#ffffff",
  boxShadow: SOMBRA,
};

export const panelConMargen = {
  ...panel,
  marginTop: "32px",
};

export const sectionTitle = {
  fontSize: "17px",
  fontWeight: 600,
  letterSpacing: "-0.01em",
  marginTop: 0,
};

export const text = {
  color: MESA.tinta3,
};

export const note = {
  color: MESA.tinta2,
  fontSize: "14px",
  lineHeight: 1.5,
};

export const row = {
  display: "flex",
  justifyContent: "space-between",
  borderTop: `1px solid ${MESA.lineaSuave}`,
  paddingTop: "12px",
  marginTop: "12px",
};

export const table = {
  width: "100%",
  borderCollapse: "collapse" as const,
};

// Negro y no gris: el rótulo de una columna manda sobre lo que tiene debajo, y
// en gris claro la fila de títulos se leía como un renglón más de datos —o se
// perdía del todo—. Lo que separa el título del dato ahora es el color; el
// tamaño chico y las mayúsculas siguen ordenando la jerarquía al revés que un
// título grande, que le robaría la atención a los montos.
export const th = {
  textAlign: "left" as const,
  fontSize: "11px",
  color: MESA.tinta,
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  fontWeight: 600,
  borderBottom: `1px solid ${MESA.linea}`,
  padding: "12px",
};

export const thRight = {
  ...th,
  textAlign: "right" as const,
};

/**
 * El triángulo que abre el filtro de una columna, en el negro del rótulo: en
 * gris claro no se veía que la columna se podía filtrar.
 *
 * Como el color ya no puede decir si la columna está filtrando, lo dice la
 * forma: relleno cuando hay filtro puesto, contorno cuando no. Lo usan las dos
 * tablas con filtro —`ColumnaFiltrable` y la de Gastos— para que el símbolo se
 * lea igual en las dos.
 */
export const botonFiltro = {
  background: "none",
  border: "none",
  cursor: "pointer",
  padding: "0 2px",
  fontSize: "11px",
  lineHeight: 1,
  color: MESA.tinta,
};

export const FILTRO_PUESTO = "▾";
export const FILTRO_SIN_PONER = "▿";

export const td = {
  borderBottom: `1px solid ${MESA.lineaSuave}`,
  padding: "16px 12px",
  color: MESA.tinta,
  fontSize: "14px",
};

export const tdRight = {
  ...td,
  textAlign: "right" as const,
};

/**
 * La celda de una cantidad que se escribe (`CantidadEnColumna`): sin aire a
 * la izquierda, porque lo pone el campo, y más baja, para que el renglón no
 * crezca.
 */
export const celdaDeCantidad = {
  ...td,
  paddingTop: "8px",
  paddingBottom: "8px",
  paddingLeft: 0,
};

export const toolbar = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "16px",
  marginTop: "32px",
  marginBottom: "20px",
};

export const button = {
  background: MESA.tinta,
  color: "#ffffff",
  border: `1px solid ${MESA.tinta}`,
  borderRadius: "6px",
  padding: "12px 18px",
  fontSize: "14px",
  cursor: "pointer",
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
};

export const secondaryButton = {
  background: "#ffffff",
  color: MESA.tinta,
  border: `1px solid ${MESA.linea}`,
  borderRadius: "6px",
  padding: "12px 18px",
  fontSize: "14px",
  cursor: "pointer",
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
};

/**
 * El "← Volver" de toda la app, sea enlace o botón: con borde y peso de
 * botón, para que adónde se vuelve se vea antes que el resto de la barra.
 */
export const volver = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  background: "#ffffff",
  color: MESA.tinta,
  border: `1px solid ${MESA.linea}`,
  borderRadius: "6px",
  height: "38px",
  boxSizing: "border-box" as const,
  padding: "0 16px 0 12px",
  fontSize: "14px",
  fontWeight: 500,
  lineHeight: 1.2,
  fontFamily: "inherit",
  cursor: "pointer",
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
  flex: "0 0 auto",
};

/**
 * El botón que pasa de la planta al 3D y del 3D a la planta: negro, con letra
 * blanca, en la esquina de abajo a la derecha del dibujo, para que se vea
 * encima de cualquier cosa. El mismo lugar en las dos pantallas.
 */
export const botonDeVista = {
  position: "absolute" as const,
  right: "12px",
  bottom: "12px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "56px",
  height: "40px",
  boxSizing: "border-box" as const,
  padding: "0 16px",
  background: MESA.tinta,
  color: "#ffffff",
  borderRadius: "6px",
  boxShadow: "0 6px 18px -6px rgba(28, 32, 38, 0.45)",
  fontSize: "14px",
  fontWeight: 700,
  letterSpacing: "0.02em",
  textDecoration: "none",
};

export const input = {
  width: "100%",
  boxSizing: "border-box" as const,
  border: `1px solid ${MESA.linea}`,
  borderRadius: "6px",
  background: "#ffffff",
  padding: "12px",
  fontSize: "14px",
  fontFamily: "Arial, Helvetica, sans-serif",
  color: MESA.tinta,
};

export const vacio = {
  color: MESA.tinta2,
  fontSize: "15px",
  margin: 0,
};

/**
 * Lo que se pagó antes de que arrancara la obra: acopios de material,
 * anticipos, señas. No cae en ninguna semana, y en vez de dejar el lugar en
 * blanco —que se lee como un dato que falta— se marca por lo que es.
 *
 * Ámbar porque los otros colores ya significan algo: gris y celeste son el
 * comprobante, y el verde y el rojo, plata a favor o en contra.
 */
export const tagPrevio = {
  display: "inline-block",
  background: "#fdf0dd",
  color: "#8a5a12",
  borderRadius: "999px",
  padding: "2px 8px",
  fontSize: "11px",
  whiteSpace: "nowrap" as const,
};

export const progressBackground = {
  height: "8px",
  borderRadius: "999px",
  background: "#E6E9ED",
};

export const progressFill = {
  height: "8px",
  borderRadius: "999px",
  background: MESA.acento,
};

// Los dos colores con los que la app habla de plata: verde lo que está, rojo
// lo que falta. Viven acá desde que el balance y los ingresos los comparten.
export const VERDE = "#15803d";
export const ROJO = "#b91c1c";
