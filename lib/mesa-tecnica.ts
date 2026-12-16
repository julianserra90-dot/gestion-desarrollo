/**
 * La "mesa técnica": el aspecto común del editor de plantas (2D) y del visor
 * del edificio (3D). Pedido del usuario (15/12/2026): que se vean como una
 * app profesional, con una sola identidad, tomando de referencia la
 * interfaz de Archicad. El diseño aprobado está en el lienzo de diseño,
 * página "Mesa técnica".
 *
 * Sólo aspecto: barras compactas grises, un solo azul para lo elegido y lo
 * activo, bordes finos y esquinas chicas. Las dos pantallas arman con esto
 * la misma estructura: barra de título con el 2D y el 3D como pestañas,
 * barra de información, paletas a los costados y barra de estado abajo.
 *
 * Sin "use client": son objetos de estilo y los usan los dos lados.
 */

/** Los colores de la mesa. */
export const MESA = {
  /** El texto y lo oscuro (el riel, el botón de guardar). */
  tinta: "#1C2026",
  /** El texto secundario: pasa 4,5:1 sobre blanco y sobre el gris de las barras. */
  tinta2: "#5B6470",
  /** Los íconos y lo terciario. */
  tinta3: "#3C434D",
  /** Las líneas que separan barras y paletas. */
  linea: "#D9DDE3",
  /** Las líneas de adentro de una paleta. */
  lineaSuave: "#E3E6EA",
  /** El fondo de las barras. */
  barra: "#F3F4F6",
  /** El encabezado de una sección de paleta. */
  encabezado: "#F7F8F9",
  /** La mesa debajo del plano o del modelo. */
  mesa: "#E4E7EB",
  /** El único color de acento: lo elegido y lo activo. */
  acento: "#2563EB",
  acentoOscuro: "#1D4ED8",
  acentoSuave: "#E8F0FE",
} as const;

/** Alturas fijas: las dos pantallas alinean sus barras al mismo píxel. */
export const ALTO_TITULO = 44;
export const ALTO_INFO = 40;
export const ALTO_ESTADO = 28;

/** La pantalla entera: las barras arriba, el cuerpo y la barra de estado. */
export const marcoDeMesa = {
  display: "flex",
  flexDirection: "column" as const,
  height: "100vh",
  minHeight: "520px",
  minWidth: 0,
  background: MESA.barra,
  color: MESA.tinta,
};

/** La barra de título: volver, dónde se está, las vistas y las acciones. */
export const barraDeTitulo = {
  flex: `0 0 ${ALTO_TITULO}px`,
  boxSizing: "border-box" as const,
  display: "flex",
  alignItems: "center",
  gap: "14px",
  padding: "0 12px",
  minWidth: 0,
  background: "#FFFFFF",
  borderBottom: `1px solid ${MESA.linea}`,
};

/** La barra de información: la disciplina o el modo, y lo que se ve. */
export const barraDeInfo = {
  flex: `0 0 ${ALTO_INFO}px`,
  boxSizing: "border-box" as const,
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "0 12px",
  minWidth: 0,
  background: MESA.barra,
  borderBottom: `1px solid ${MESA.linea}`,
};

/** La barra de estado: lo que hace la herramienta, siempre en el mismo lugar. */
export const barraDeEstado = {
  flex: `0 0 ${ALTO_ESTADO}px`,
  boxSizing: "border-box" as const,
  display: "flex",
  alignItems: "center",
  gap: "16px",
  padding: "0 12px",
  minWidth: 0,
  background: MESA.barra,
  borderTop: `1px solid ${MESA.linea}`,
  fontSize: "12px",
  color: MESA.tinta3,
  whiteSpace: "nowrap" as const,
  overflow: "hidden" as const,
};

/** Un grupo que empuja lo que sigue al otro extremo de la barra. */
export const empuje = { flex: "1 1 auto", minWidth: 0 };

/** La línea vertical entre grupos de una barra. */
export const divisor = {
  flex: "0 0 auto",
  width: "1px",
  height: "20px",
  background: MESA.linea,
};

/** El "← Plantas" de la barra de título. */
export const volverDeMesa = {
  height: "30px",
  boxSizing: "border-box" as const,
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "0 10px",
  margin: 0,
  borderRadius: "6px",
  border: `1px solid ${MESA.linea}`,
  background: "#FFFFFF",
  color: MESA.tinta,
  fontSize: "12.5px",
  fontWeight: 500,
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
};

/** Dónde se está: "3 De Febrero / Planta Alta". */
export const rutaDeMesa = {
  margin: 0,
  minWidth: 0,
  overflow: "hidden" as const,
  textOverflow: "ellipsis" as const,
  whiteSpace: "nowrap" as const,
  fontSize: "12.5px",
  color: MESA.tinta2,
};

/** Las pestañas de las vistas (2D y 3D), apoyadas en el borde de la barra. */
export const pestanasDeVista = {
  alignSelf: "stretch",
  display: "flex",
  alignItems: "flex-end",
  gap: "2px",
  marginLeft: "6px",
};

export const pestanaDeVista = {
  height: "34px",
  boxSizing: "border-box" as const,
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  padding: "0 14px",
  borderRadius: "6px 6px 0 0",
  border: "1px solid transparent",
  borderBottom: "none",
  color: MESA.tinta2,
  fontSize: "12.5px",
  fontWeight: 500,
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
};

export const pestanaDeVistaActiva = {
  ...pestanaDeVista,
  // Se pega a la barra de abajo: la pestaña y la barra son una misma pieza.
  marginBottom: "-1px",
  height: "35px",
  background: MESA.barra,
  border: `1px solid ${MESA.linea}`,
  borderBottom: "none",
  color: MESA.tinta,
  fontWeight: 600,
};

/** Un control segmentado: la disciplina en 2D, para qué se mira en 3D. */
export const segmentado = {
  flex: "0 0 auto",
  display: "inline-flex",
  gap: "2px",
  padding: "2px",
  borderRadius: "7px",
  background: "#E6E9ED",
};

export const segmento = {
  height: "28px",
  boxSizing: "border-box" as const,
  display: "inline-flex",
  alignItems: "center",
  gap: "7px",
  padding: "0 12px",
  border: "none",
  background: "none",
  borderRadius: "5px",
  color: MESA.tinta3,
  fontFamily: "inherit",
  fontSize: "12.5px",
  fontWeight: 500,
  whiteSpace: "nowrap" as const,
  cursor: "pointer",
};

export const segmentoActivo = {
  ...segmento,
  background: "#FFFFFF",
  color: MESA.tinta,
  fontWeight: 600,
  boxShadow: `0 0 0 1px ${MESA.linea}, 0 1px 2px rgba(28, 32, 38, 0.08)`,
};

/** Un botón chico de barra, con borde: "Capas", "Definir pisos". */
export const botonDeMesa = {
  height: "28px",
  boxSizing: "border-box" as const,
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "0 10px",
  borderRadius: "5px",
  border: `1px solid ${MESA.linea}`,
  background: "#FFFFFF",
  color: MESA.tinta,
  fontFamily: "inherit",
  fontSize: "12px",
  fontWeight: 500,
  whiteSpace: "nowrap" as const,
  textDecoration: "none",
  cursor: "pointer",
};

/** Lo que falta hacer (el NPT sin definir): en naranja, no en rojo. */
export const botonDeMesaPendiente = {
  ...botonDeMesa,
  border: "1px solid #F0C9A0",
  background: "#FFF7ED",
  color: "#9A3412",
};

/** Un ícono suelto de la barra de título: deshacer, encuadrar. */
export const iconoDeMesa = {
  width: "30px",
  height: "30px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  border: "none",
  background: "none",
  borderRadius: "6px",
  color: MESA.tinta3,
  cursor: "pointer",
};

export const iconoDeMesaQuieto = {
  ...iconoDeMesa,
  color: "#B4BAC2",
  cursor: "default",
};

/** Guardar: el único botón lleno de la pantalla. */
export const botonPrincipalDeMesa = {
  height: "30px",
  boxSizing: "border-box" as const,
  padding: "0 16px",
  borderRadius: "6px",
  border: "none",
  background: MESA.tinta,
  color: "#FFFFFF",
  fontFamily: "inherit",
  fontSize: "12.5px",
  fontWeight: 600,
  whiteSpace: "nowrap" as const,
  cursor: "pointer",
};

export const botonPrincipalDeMesaQuieto = {
  ...botonPrincipalDeMesa,
  background: "#E6E9ED",
  color: MESA.tinta2,
  cursor: "default",
};

/** Una casilla de la barra: "A escuadra", "Guías". */
export const casillaDeMesa = {
  height: "28px",
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "0 6px",
  fontSize: "12px",
  color: MESA.tinta3,
  whiteSpace: "nowrap" as const,
  cursor: "pointer",
};

/** Una paleta lateral: herramientas, filtros, propiedades. */
export const paleta = {
  display: "flex",
  flexDirection: "column" as const,
  minWidth: 0,
  minHeight: 0,
  boxSizing: "border-box" as const,
  background: "#FFFFFF",
  overflow: "hidden" as const,
};

/** El título de un grupo de herramientas. */
export const grupoDeHerramientas = {
  margin: 0,
  padding: "12px 10px 4px",
  fontSize: "11px",
  fontWeight: 600,
  color: MESA.tinta2,
};

/** Una herramienta de la caja: ícono y nombre. */
export const herramientaDeMesa = {
  width: "100%",
  height: "32px",
  boxSizing: "border-box" as const,
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "0 10px",
  border: "none",
  background: "none",
  borderRadius: "6px",
  color: MESA.tinta,
  fontFamily: "inherit",
  fontSize: "12.5px",
  textAlign: "left" as const,
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
  cursor: "pointer",
};

export const herramientaDeMesaActiva = {
  ...herramientaDeMesa,
  background: MESA.acentoSuave,
  color: MESA.acentoOscuro,
  fontWeight: 600,
};

/** Las solapas de una paleta: subrayadas, no en pastilla. */
export const solapasDeMesa = {
  flex: "0 0 auto",
  display: "flex",
  gap: "22px",
  padding: "0 16px",
  borderBottom: `1px solid ${MESA.lineaSuave}`,
};

export const solapaDeMesa = {
  height: "36px",
  boxSizing: "border-box" as const,
  padding: "0 2px",
  border: "none",
  borderBottom: "2px solid transparent",
  background: "none",
  color: MESA.tinta2,
  fontFamily: "inherit",
  fontSize: "12.5px",
  cursor: "pointer",
};

export const solapaDeMesaActiva = {
  ...solapaDeMesa,
  color: MESA.tinta,
  fontWeight: 600,
  borderBottom: `2px solid ${MESA.acento}`,
};

/** El encabezado de una sección de paleta, que la pliega. */
export const encabezadoDeSeccion = {
  width: "100%",
  height: "32px",
  boxSizing: "border-box" as const,
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "0 14px",
  border: "none",
  borderBottom: `1px solid ${MESA.lineaSuave}`,
  background: MESA.encabezado,
  color: MESA.tinta,
  fontFamily: "inherit",
  fontSize: "12px",
  fontWeight: 600,
  textAlign: "left" as const,
  cursor: "pointer",
};
