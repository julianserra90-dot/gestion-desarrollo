"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import ElegirPlantaDelCad from "@/components/ElegirPlantaDelCad";
import * as ui from "@/components/ui";
import { esCad, leerCad } from "@/lib/leer-cad";
import {
  armarFondo,
  cajaDeCapas,
  dibujarCad,
  unidadProbable,
  type Caja,
  type DibujoCad,
  type Unidad,
} from "@/lib/planta-dwg";

/**
 * El lado mayor, en píxeles, con el que se guarda un plano.
 *
 * Es lo que decide con qué precisión se calca: en un A1 a 1:50 dibujado a
 * 4.000 px, un píxel son unos 10 mm de obra, que para cotizar alcanza. Más
 * grande pesa y tarda en abrir sin que el trazo a mano lo aproveche.
 */
const LADO_PDF = 4000;
/** Una imagen ya hecha se respeta; sólo se achica si es desmedida. */
const LADO_MAXIMO = 6000;

/** `pxPorPunto`: los píxeles por punto de la hoja, si salió de un PDF. Con eso
 *  la planta toma la escala de otra dibujada igual (`escalaHeredada`). */
type Imagen = { archivo: File; ancho: number; alto: number; pxPorPunto: number | null };

/**
 * El alta de una planta: sus datos y el plano.
 *
 * El plano puede ser un PDF, pero lo que se guarda es siempre una imagen: la
 * página se dibuja acá, en el navegador, antes de subir. Así el editor calca
 * sobre una imagen y no tiene que abrir un PDF cada vez, y el servidor no
 * necesita saber leerlos.
 *
 * Un DWG o un DXF también se dibuja acá (`lib/planta-dwg.ts`), y además de la
 * imagen manda la escala —sale de las unidades del archivo— y sus líneas, para
 * que el imán del editor se pegue a ellas.
 */
export default function NuevaPlantaForm({
  action,
  obraId,
  slug,
  alturaInicial,
}: {
  action: (formData: FormData) => Promise<{ error?: string; id?: string }>;
  obraId: string;
  slug: string;
  /** La altura libre con que arranca: la de otra planta de la obra, si hay. */
  alturaInicial: number;
}) {
  const router = useRouter();
  /** El plano ya convertido a imagen: lo que se va a subir. */
  const [imagen, setImagen] = useState<(Imagen & { vista: string }) | null>(null);
  /** Cuántas páginas tiene el PDF elegido. Null si no es un PDF. */
  const [paginas, setPaginas] = useState<number | null>(null);
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState<"quieto" | "leyendo" | "subiendo">("quieto");
  const [error, setError] = useState<string | null>(null);
  /** El DWG o DXF elegido, ya leído: qué parte, qué capas y en qué unidad. */
  const [cad, setCad] = useState<{ dibujo: DibujoCad; nombre: string } | null>(null);
  const [prendidas, setPrendidas] = useState<Set<number>>(new Set());
  const [recuadro, setRecuadro] = useState<Caja | null>(null);
  /** La unidad que se eligió a mano; null: la que se propone por el tamaño. */
  const [unidadElegida, setUnidadElegida] = useState<Unidad | null>(null);
  const unidadPropuesta = useMemo(
    () => (cad ? unidadProbable(cad.dibujo.unidadDelArchivo, recuadro ?? cajaDeCapas(cad.dibujo, prendidas)) : "m"),
    [cad, recuadro, prendidas]
  );
  const unidad = unidadElegida ?? unidadPropuesta;
  // El PDF abierto, para no leerlo de nuevo al cambiar de página.
  const pdf = useRef<{ documento: PdfAbierto; nombre: string } | null>(null);
  // Cada preparación lleva su número: si se cambia de página antes de que
  // termine la anterior, la que llega tarde no pisa a la que se pidió después.
  const turno = useRef(0);

  /**
   * Convierte lo elegido en la imagen que se va a subir, y la muestra.
   *
   * Se hace al elegir y no al guardar para que se vea qué se está por subir:
   * en un PDF de varias láminas, la página 3 no dice nada hasta que se la ve.
   */
  const preparar = async (hacer: () => Promise<Imagen>) => {
    const mio = ++turno.current;
    setError(null);
    setEstado("leyendo");

    try {
      const lista = await hacer();
      if (mio !== turno.current) return;
      setImagen((anterior) => {
        if (anterior) URL.revokeObjectURL(anterior.vista);
        return { ...lista, vista: URL.createObjectURL(lista.archivo) };
      });
    } catch {
      if (mio !== turno.current) return;
      setImagen(null);
      setError("No se pudo abrir el plano. Probá con otro archivo o subilo como imagen.");
    }

    if (mio === turno.current) setEstado("quieto");
  };

  const elegir = (elegido: File | null) => {
    setPaginas(null);
    setPagina(1);
    pdf.current = null;
    setCad(null);
    setRecuadro(null);
    setUnidadElegida(null);

    if (!elegido) {
      turno.current++;
      setImagen(null);
      return;
    }

    if (esCad(elegido)) {
      leerElCad(elegido);
      return;
    }

    if (!esPdf(elegido)) {
      preparar(() => prepararImagen(elegido));
      return;
    }

    preparar(async () => {
      const documento = await abrirPdf(elegido);
      pdf.current = { documento, nombre: elegido.name };
      setPaginas(documento.numPages);
      return dibujarPagina(documento, 1, elegido.name);
    });
  };

  /**
   * Lee el DWG o DXF. Puede tardar unos segundos —la librería se baja la
   * primera vez y un archivo grande se arma entero—, así que se avisa antes
   * de empezar.
   */
  const leerElCad = async (archivo: File) => {
    const mio = ++turno.current;
    setError(null);
    setImagen(null);
    setEstado("leyendo");
    // Un respiro para que se vea el "Leyendo" antes de que el navegador se ocupe.
    await new Promise((r) => setTimeout(r, 30));
    try {
      const dibujo = await leerCad(archivo);
      if (mio !== turno.current) return;
      if (!dibujo.caja) throw new Error("vacío");
      setCad({ dibujo, nombre: archivo.name });
      setPrendidas(new Set(dibujo.capas.flatMap((c, i) => (c.prendida ? [i] : []))));
    } catch {
      if (mio !== turno.current) return;
      setError(
        "No se pudo leer el DWG. Probá guardarlo desde AutoCAD como DWG 2018 o como DXF, o subí el PDF."
      );
    }
    if (mio === turno.current) setEstado("quieto");
  };

  /**
   * La imagen, la escala y las líneas de lo elegido del DWG, listas para
   * subir. Las líneas van comprimidas: un plano con muchas pesa varios MB en
   * JSON, y lo que se manda al servidor tiene un techo de 4,5 MB en Vercel.
   */
  const armarCad = async (formData: FormData) => {
    if (!cad) return;
    const caja = recuadro ?? cajaDeCapas(cad.dibujo, prendidas);
    if (!caja) throw new Error("Prendé alguna capa: no hay nada que subir.");
    const armado = armarFondo(cad.dibujo, caja, prendidas, unidad, LADO_PDF);
    const canvas = document.createElement("canvas");
    canvas.width = armado.ancho;
    canvas.height = armado.alto;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("sin canvas");
    dibujarCad(ctx, cad.dibujo, armado.caja, armado.k, prendidas, {
      ancho: armado.ancho,
      alto: armado.alto,
      grosor: 2,
      textos: true,
    });
    const base = cad.nombre.replace(/\.(dwg|dxf)$/i, "");
    const lineas = await new Response(
      new Blob([JSON.stringify(armado.fondo)]).stream().pipeThrough(new CompressionStream("gzip"))
    ).blob();
    formData.set("imagen", await aJpg(canvas, `${base}.jpg`));
    formData.set("imagen_ancho", String(armado.ancho));
    formData.set("imagen_alto", String(armado.alto));
    formData.set("escala", JSON.stringify(armado.escala));
    formData.set("lineas", new File([lineas], `${base}-lineas.json.gz`, { type: "application/gzip" }));
  };

  const cambiarPagina = (numero: number) => {
    const abierto = pdf.current;
    if (!abierto) return;
    setPagina(numero);
    preparar(() => dibujarPagina(abierto.documento, numero, abierto.nombre));
  };

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if ((!imagen && !cad) || estado !== "quieto") return;

    const formData = new FormData(e.currentTarget);
    setError(null);
    setEstado("subiendo");

    try {
      if (cad) {
        await armarCad(formData);
      } else if (imagen) {
        formData.set("imagen", imagen.archivo);
        formData.set("imagen_ancho", String(imagen.ancho));
        formData.set("imagen_alto", String(imagen.alto));
        if (imagen.pxPorPunto !== null) formData.set("imagen_px_por_punto", String(imagen.pxPorPunto));
      }

      const resultado = await action(formData);

      if (resultado.id) {
        // Derecho al editor: una planta recién creada no tiene nada que mirar
        // en el listado. El botón queda en "Subiendo" hasta que cambia la
        // pantalla, para que no se pueda mandar dos veces.
        router.push(`/obras/${slug}/plantas/${resultado.id}`);
        return;
      }

      setError(resultado.error ?? "No se pudo crear la planta.");
    } catch (e) {
      setError(
        e instanceof Error && e.message.startsWith("Prendé") ? e.message : "No se pudo subir el plano. Probá de nuevo."
      );
    }

    setEstado("quieto");
  };

  return (
    <form onSubmit={enviar}>
      <input type="hidden" name="obra_id" value={obraId} />
      <input type="hidden" name="slug" value={slug} />

      {error && <p style={errorBox}>{error}</p>}

      <div style={ui.panel}>
        <div style={grid}>
          <label style={fieldAncho}>
            <span style={labelCampo}>Nombre</span>
            <input
              type="text"
              name="nombre"
              required
              placeholder="Ej: Planta tipo (1.º a 4.º)"
              style={ui.input}
            />
          </label>

          <label style={field}>
            <span style={labelCampo}>Altura libre (m)</span>
            <input
              type="number"
              name="altura"
              required
              min="0.01"
              step="0.01"
              defaultValue={alturaInicial}
              style={ui.input}
            />
            <span style={ayuda}>
              Del piso terminado al fondo de la losa de arriba: es la que mide
              las paredes. La de piso terminado a piso terminado va en
              Definir pisos.
            </span>
          </label>

          <label style={field}>
            <span style={labelCampo}>Pisos iguales</span>
            <input
              type="number"
              name="repeticiones"
              required
              min="1"
              step="1"
              defaultValue="1"
              style={ui.input}
            />
            <span style={ayuda}>
              Una planta tipo que se repite del 1.º al 4.º son 4: se dibuja una
              vez y las medidas se multiplican.
            </span>
          </label>

          <label style={fieldAncho}>
            <span style={labelCampo}>Plano</span>
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp,.dwg,.dxf"
              required
              onChange={(e) => elegir(e.target.files?.[0] ?? null)}
              style={ui.input}
            />
            <span style={ayuda}>
              PDF, imagen, DWG o DXF. Un DWG o DXF trae la escala y sus
              líneas atraen al dibujar. Un PDF o una imagen toman la escala de
              otra planta de la obra dibujada igual (1:100, por ejemplo); si
              no hay, tienen que traer una regla o una cota conocida para
              marcarla.
            </span>
          </label>

          {paginas !== null && paginas > 1 && (
            <label style={field}>
              <span style={labelCampo}>Página del PDF</span>
              <input
                type="number"
                min="1"
                max={paginas}
                step="1"
                value={pagina}
                onChange={(e) =>
                  cambiarPagina(
                    Math.min(paginas, Math.max(1, Math.round(Number(e.target.value)) || 1))
                  )
                }
                style={ui.input}
              />
              <span style={ayuda}>El PDF tiene {paginas} páginas.</span>
            </label>
          )}

          {cad && (
            <ElegirPlantaDelCad
              dibujo={cad.dibujo}
              prendidas={prendidas}
              onPrendidas={setPrendidas}
              recuadro={recuadro}
              onRecuadro={setRecuadro}
              unidad={unidad}
              onUnidad={setUnidadElegida}
            />
          )}

          {imagen && (
            // eslint-disable-next-line @next/next/no-img-element -- es un archivo local recién elegido, no hay nada que optimizar
            <img src={imagen.vista} alt="El plano que se va a subir" style={vistaPrevia} />
          )}
        </div>
      </div>

      <div style={acciones}>
        <Link href={`/obras/${slug}/plantas`} style={ui.secondaryButton}>
          Cancelar
        </Link>

        <button
          type="submit"
          disabled={estado !== "quieto" || (!imagen && !cad)}
          style={estado !== "quieto" || (!imagen && !cad) ? botonInactivo : ui.button}
        >
          {estado === "subiendo"
            ? "Subiendo el plano..."
            : estado === "leyendo"
              ? "Leyendo el plano..."
              : "Crear planta"}
        </button>
      </div>
    </form>
  );
}

function esPdf(archivo: File) {
  return archivo.type === "application/pdf" || /\.pdf$/i.test(archivo.name);
}

type PdfAbierto = Awaited<ReturnType<typeof abrirPdf>>;

/**
 * Abre un PDF con pdf.js.
 *
 * Se importa recién acá, y no arriba del archivo, para que la librería —que
 * pesa— no viaje con cada pantalla sino sólo cuando alguien elige un PDF. Es
 * el build `legacy` porque el común usa cosas de JavaScript que un navegador
 * de hace un año todavía no tiene.
 */
async function abrirPdf(archivo: File) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  return pdfjs.getDocument({ data: await archivo.arrayBuffer() }).promise;
}

/** Dibuja una página del PDF y la devuelve como JPG. */
async function dibujarPagina(
  pdf: PdfAbierto,
  numero: number,
  nombreOriginal: string
): Promise<Imagen> {
  const pagina = await pdf.getPage(numero);
  const natural = pagina.getViewport({ scale: 1 });
  const viewport = pagina.getViewport({
    scale: LADO_PDF / Math.max(natural.width, natural.height),
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);

  await pagina.render({ canvas, viewport }).promise;

  const base = nombreOriginal.replace(/\.pdf$/i, "");
  return {
    archivo: await aJpg(canvas, `${base}${pdf.numPages > 1 ? `-p${numero}` : ""}.jpg`),
    ancho: canvas.width,
    alto: canvas.height,
    // Del lado mayor ya redondeado: es lo que de verdad quedó en la imagen.
    pxPorPunto: Math.max(canvas.width, canvas.height) / Math.max(natural.width, natural.height),
  };
}

/** Una imagen se sube como vino, salvo que sea desmedida. */
async function prepararImagen(archivo: File): Promise<Imagen> {
  const bitmap = await createImageBitmap(archivo);
  const lado = Math.max(bitmap.width, bitmap.height);

  if (lado <= LADO_MAXIMO) {
    return { archivo, ancho: bitmap.width, alto: bitmap.height, pxPorPunto: null };
  }

  const factor = LADO_MAXIMO / lado;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * factor);
  canvas.height = Math.round(bitmap.height * factor);

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("sin canvas");
  // Fondo blanco: un PNG transparente pasado a JPG quedaría negro.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  return {
    archivo: await aJpg(canvas, archivo.name.replace(/\.[^.]+$/, "") + ".jpg"),
    ancho: canvas.width,
    alto: canvas.height,
    pxPorPunto: null,
  };
}

function aJpg(canvas: HTMLCanvasElement, nombre: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], nombre, { type: "image/jpeg" }))
          : reject(new Error("no se pudo exportar el plano")),
      "image/jpeg",
      0.92
    );
  });
}

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "20px",
};

const field = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};

const fieldAncho = {
  ...field,
  gridColumn: "1 / -1",
};

const vistaPrevia = {
  gridColumn: "1 / -1",
  maxWidth: "100%",
  maxHeight: "360px",
  border: "1px solid #E3E6EA",
  borderRadius: "6px",
  justifySelf: "start" as const,
};

const labelCampo = {
  fontSize: "13px",
  color: "#4A525D",
};

const ayuda = {
  fontSize: "13px",
  color: "#8B939E",
};

const acciones = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  marginTop: "24px",
};

const botonInactivo = {
  ...ui.button,
  background: "#8B939E",
  border: "1px solid #8B939E",
  cursor: "not-allowed",
};

const errorBox = {
  border: "1px solid #1C2026",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};
