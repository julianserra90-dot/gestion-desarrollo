/**
 * Los íconos de las herramientas del editor de plantas.
 *
 * Del mismo juego que `IconoObra` —SVG a mano, viewBox 24×24, trazo 1.7,
 * currentColor—, pero aparte: son de una sola pantalla y cada uno dibuja lo
 * que la herramienta deja en el plano, que es como se la reconoce sin leer.
 */

export type NombreHerramienta =
  | "seleccionar"
  | "mover"
  | "escala"
  | "guia"
  | "muro"
  | "ambiente"
  | "capa"
  | "cajon"
  | "banquina"
  | "abertura"
  | "herreria"
  | "medir"
  | "enderezar"
  | "copiar"
  | "cortar"
  | "esquina"
  | "columna"
  | "viga"
  | "tabique"
  | "losa"
  | "escalera"
  | "base"
  | "boca"
  | "centro"
  | "debiles"
  | "tablero"
  | "superficie"
  | "construccion"
  | "lote"
  | "cochera"
  | "repetir"
  | "pegar"
  | "espejo"
  | "espejoVertical"
  | "espejoHorizontal"
  | "espejoMedio"
  | "deshacer"
  | "encuadrar"
  | "pintura";

export default function IconoHerramienta({
  nombre,
  size = 20,
}: {
  nombre: NombreHerramienta;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {TRAZOS[nombre]}
    </svg>
  );
}

const TRAZOS: Record<NombreHerramienta, React.ReactNode> = {
  // Una línea torcida que pasa a ser derecha: el plano que vino girado unas
  // décimas.
  enderezar: (
    <>
      <path d="M3 19h18" />
      <path d="M4 14 20 9" strokeDasharray="2.4 2" />
      <path d="M17 4.5a6 6 0 0 1 2.5 4.5M19.5 9l-2.2-.4M19.5 9l.9-2" />
    </>
  ),
  // La flecha del puntero.
  seleccionar: <path d="M6 3.5l12 8.5-5.2 1.1 3 5.6-2.2 1.2-3-5.6L6 18z" />,
  // La cruz de cuatro flechas: correr el plano.
  mover: (
    <>
      <path d="M12 3v18M3 12h18" />
      <path d="M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5" />
    </>
  ),
  // Una mira: el punto que se marca igual en todas las plantas.
  guia: (
    <>
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
  // Una regla con sus marcas.
  escala: (
    <>
      <rect x="2.5" y="8" width="19" height="8" rx="1.5" />
      <path d="M6.5 8v3M10.2 8v4M13.8 8v3M17.5 8v4" />
    </>
  ),
  // Un paño de ladrillos.
  muro: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="1" />
      <path d="M3 12h18M9 6v6M15 6v6M12 12v6" />
    </>
  ),
  // Un contorno cerrado, en L: un ambiente no es siempre un rectángulo.
  ambiente: <path d="M4 4h16v9h-7v7H4z" />,
  // Un contorno con el signo del metro cuadrado: lo que se vende se cuenta
  // por m².
  superficie: (
    <>
      <path d="M3.5 5.5h17v13h-17z" strokeDasharray="2.6 2" />
      <path d="M8 15v-4.2c0-.9.6-1.3 1.3-1.3s1.3.4 1.3 1.3V15M10.6 10.8c0-.9.6-1.3 1.3-1.3s1.3.4 1.3 1.3V15" />
      <path d="M14.8 9.2c.3-.6.8-.9 1.4-.9.7 0 1.2.4 1.2 1 0 .9-1.3 1.5-2.6 2.6h2.7" />
    </>
  ),
  // Lo que se construye: un contorno con un muro grueso en un lado.
  construccion: (
    <>
      <path d="M3.5 5.5h17v13h-17z" strokeDasharray="2.6 2" />
      <path d="M7 9h10v6H7z" />
      <path d="M7 12h10M12 9v3M9.5 12v3M14.5 12v3" />
    </>
  ),
  // El terreno: un contorno con un mojón en cada esquina.
  lote: (
    <>
      <path d="M5 6l14-1.5 1 13.5-15.5 1z" strokeDasharray="2.6 2" />
      <circle cx="5" cy="6" r="1.4" />
      <circle cx="19" cy="4.5" r="1.4" />
      <circle cx="20" cy="18" r="1.4" />
      <circle cx="4.5" cy="19" r="1.4" />
    </>
  ),
  // El lugar de una cochera: sus dos rayas y la P de estacionamiento.
  cochera: (
    <>
      <path d="M6 3v18M18 3v18M6 21h12" />
      <path d="M10 16V8h2.6a2.2 2.2 0 0 1 0 4.4H10" />
    </>
  ),
  // La unidad marcada y, al lado, la misma otra vez: punteada, por poner.
  repetir: (
    <>
      <path d="M3 4.5h8v15H3z" />
      <path d="M14 4.5h7v15h-7z" strokeDasharray="2.6 2" />
    </>
  ),
  // Lo elegido y su copia corrida, punteada: por poner.
  pegar: (
    <>
      <path d="M3 3h11v11H3z" />
      <path d="M10 10h11v11H10z" strokeDasharray="2.6 2" />
    </>
  ),
  // Una figura y su reflejo sobre una línea en diagonal, marcada.
  espejo: (
    <>
      <path d="M4 20L20 4" strokeDasharray="2.6 2" />
      <path d="M3 13V3h10z" />
      <path d="M11 21h10V11z" />
    </>
  ),
  // Una figura y su reflejo de izquierda a derecha, sobre la línea vertical.
  espejoVertical: (
    <>
      <path d="M12 2.5v19" strokeDasharray="2.6 2" />
      <path d="M9.5 6v12H3z" />
      <path d="M14.5 6v12H21z" />
    </>
  ),
  // Dos puntos marcados y, en el medio, el eje punteado: uno cae en el otro.
  espejoMedio: (
    <>
      <path d="M12 2.5v19" strokeDasharray="2.6 2" />
      <path d="M4 12h16" />
      <circle cx="4" cy="12" r="1.8" fill="currentColor" />
      <circle cx="20" cy="12" r="1.8" fill="currentColor" />
    </>
  ),
  // Lo mismo de arriba abajo, sobre la horizontal.
  espejoHorizontal: (
    <>
      <path d="M2.5 12h19" strokeDasharray="2.6 2" />
      <path d="M6 9.5h12V3z" />
      <path d="M6 14.5h12V21z" />
    </>
  ),
  // Un muro en esquina y, pegada a su cara, la capa que da la vuelta.
  capa: (
    <>
      <path d="M3 21V3h18" />
      <path d="M8 21V8h13" strokeWidth={3} />
    </>
  ),
  // Un cajón de cielorraso en corte: el techo, y el cajón que baja con su frente.
  cajon: (
    <>
      <path d="M3 5h18" />
      <path d="M3 5v8h11V5" />
      <path d="M14 13h7" strokeDasharray="2 2" />
    </>
  ),
  // El cajón al revés: el piso, y la banquina baja apoyada en él, rayada
  // como la albañilería en un corte.
  banquina: (
    <>
      <path d="M3 19h18" />
      <path d="M5 19v-6h11v6" />
      <path d="M8 19l3-6M12 19l3-6" />
    </>
  ),
  // Una baranda: el pasamanos, el piso y los barrotes.
  herreria: (
    <>
      <path d="M3 8h18M3 20h18" />
      <path d="M6 8v12M10 8v12M14 8v12M18 8v12" />
    </>
  ),
  // Una puerta en planta: el muro cortado, la hoja y su barrido.
  abertura: (
    <>
      <path d="M3 20h3M18 20h3M6 20V8" />
      <path d="M6 8a12 12 0 0 1 12 12" />
    </>
  ),
  // Una cota: dos topes y la línea entre ellos.
  medir: (
    <>
      <path d="M4 7v10M20 7v10M4 12h16" />
      <path d="M7.5 9.5L5 12l2.5 2.5M16.5 9.5L19 12l-2.5 2.5" />
    </>
  ),
  // El rodillo: pasarle a una cosa la terminación de otra.
  copiar: (
    <>
      <rect x="4" y="3.5" width="13" height="6" rx="1.5" />
      <path d="M17 6.5h3v5h-8v3" />
      <rect x="10.2" y="14.5" width="3.6" height="6" rx="1" />
    </>
  ),
  // Dos muros que se encuentran en escuadra.
  esquina: (
    <>
      <path d="M5 20V5h15" />
      <path d="M9 20V9h11" />
    </>
  ),
  // Una tijera: parte un muro en tramos.
  cortar: (
    <>
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
      <path d="M8.3 15.7L18 4M15.7 15.7L6 4" />
    </>
  ),
  // La sección llena, como se rellena una columna en un plano.
  columna: <rect x="7" y="7" width="10" height="10" rx="0.5" fill="currentColor" />,
  // El perfil en doble T, que es como se dibuja "viga" en cualquier lado.
  viga: <path d="M6 5h12M6 19h12M12 5v14" />,
  // Un tabique en planta: una franja larga y rayada, como se lo corta.
  tabique: <path d="M4 9h16v6H4zM8 15l4-6M12 15l4-6" />,
  // Una placa vista en perspectiva, con su canto.
  losa: (
    <>
      <path d="M3 13l6-5h12l-6 5z" />
      <path d="M3 13v3h12v-3M15 16l6-5V8" />
    </>
  ),
  // Una escalera de perfil: los escalones y la losa rampa por debajo.
  escalera: (
    <>
      <path d="M3 20h4v-4h4v-4h4V8h4V4h2" />
      <path d="M8 21.5L21 11" />
    </>
  ),
  // Una base en planta, como en el plano: el contorno, el tronco al medio y
  // las aristas de la pirámide de esquina a esquina.
  base: (
    <>
      <rect x="3" y="3" width="18" height="18" />
      <rect x="9.5" y="9.5" width="5" height="5" />
      <path d="M3 3l6.5 6.5M21 3l-6.5 6.5M21 21l-6.5-6.5M3 21l6.5-6.5" />
    </>
  ),
  // La tapa de un toma sobre la cara del muro: el muro, la caja y sus patas.
  boca: (
    <>
      <path d="M3 20h18" />
      <rect x="8" y="4" width="8" height="13" rx="1" />
      <path d="M11 8.5v2.5M13 8.5v2.5M10.5 14h3" />
    </>
  ),
  // El centro de techo, como en los planos: un círculo con una cruz.
  centro: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M7 7l10 10M17 7L7 17" />
    </>
  ),
  // Las corrientes débiles: la campanilla del timbre.
  debiles: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  // El gabinete del tablero con su fila de térmicas.
  tablero: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <path d="M4 10h16M4 15h16M8 10v5M11 10v5M14 10v5M17 10v5" />
    </>
  ),
  deshacer: (
    <>
      <path d="M8.5 6.5L4 11l4.5 4.5" />
      <path d="M4 11h10.5a5 5 0 0 1 0 10H12" />
    </>
  ),
  // Las cuatro esquinas de un encuadre.
  encuadrar: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  // El bote de pintura volcado, con su gota.
  pintura: (
    <>
      <path d="M11 3.5l7.5 7.5-6.5 6.5a1.6 1.6 0 01-2.3 0L4.5 12.3a1.6 1.6 0 010-2.3z" />
      <path d="M4.5 11h14" />
      <path d="M19.5 14.5s-2 2.4-2 3.7a2 2 0 004 0c0-1.3-2-3.7-2-3.7z" />
    </>
  ),
};
