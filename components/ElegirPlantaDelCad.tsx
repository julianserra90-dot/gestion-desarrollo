"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as ui from "@/components/ui";
import { MESA } from "@/lib/mesa-tecnica";
import {
  UNIDADES,
  cajaDeCapas,
  dibujarCad,
  metrosDeUnidad,
  type Caja,
  type DibujoCad,
  type Unidad,
} from "@/lib/planta-dwg";
import type { Punto } from "@/lib/planta-dibujo";

/** Más líneas que esto en lo elegido y el editor se pone pesado: se avisa. */
const MUCHAS_LINEAS = 150_000;
const ALTO_DE_LA_VISTA = 440;

const metros = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const entero = new Intl.NumberFormat("es-AR");

/**
 * Qué parte de un DWG o DXF va a ser la planta, con qué capas y en qué unidad.
 *
 * Un DWG trae casi siempre más que una planta —las otras plantas, cortes,
 * vistas, la carátula—, todo en el mismo espacio modelo. Es lo que en un PDF
 * es elegir la página: acá se arrastra un recuadro sobre el dibujo. Las capas
 * que no hacen falta (mobiliario, rayados, textos) se apagan: no van a la
 * imagen ni al imán.
 */
export default function ElegirPlantaDelCad({
  dibujo,
  prendidas,
  onPrendidas,
  recuadro,
  onRecuadro,
  unidad,
  onUnidad,
}: {
  dibujo: DibujoCad;
  prendidas: ReadonlySet<number>;
  onPrendidas: (p: Set<number>) => void;
  /** En unidades del archivo; null es todo lo prendido. */
  recuadro: Caja | null;
  onRecuadro: (c: Caja | null) => void;
  unidad: Unidad;
  onUnidad: (u: Unidad) => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [ancho, setAncho] = useState(0);
  const [arrastre, setArrastre] = useState<{ desde: Punto; hasta: Punto } | null>(null);

  const todo = useMemo(() => cajaDeCapas(dibujo, prendidas) ?? dibujo.caja, [dibujo, prendidas]);

  // Cuánto mide la vista en pantalla: el dibujo se rehace al cambiar.
  useEffect(() => {
    const c = lienzo.current;
    if (!c) return;
    const medir = () => setAncho(c.clientWidth);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(c);
    return () => observador.disconnect();
  }, []);

  /** Lo que muestra la vista: todo lo prendido, centrado, y cuántos px por unidad. */
  const vista = useMemo(() => {
    if (!todo || ancho === 0) return null;
    const w = todo.maxX - todo.minX || 1;
    const h = todo.maxY - todo.minY || 1;
    const k = Math.min(ancho / w, ALTO_DE_LA_VISTA / h) * 0.94;
    const cx = (todo.minX + todo.maxX) / 2;
    const cy = (todo.minY + todo.maxY) / 2;
    const caja: Caja = {
      minX: cx - ancho / 2 / k,
      maxX: cx + ancho / 2 / k,
      minY: cy - ALTO_DE_LA_VISTA / 2 / k,
      maxY: cy + ALTO_DE_LA_VISTA / 2 / k,
    };
    return { caja, k };
  }, [todo, ancho]);

  useEffect(() => {
    const c = lienzo.current;
    if (!c || !vista) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(ancho * dpr);
    c.height = Math.round(ALTO_DE_LA_VISTA * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dibujarCad(ctx, dibujo, vista.caja, vista.k, prendidas, {
      ancho,
      alto: ALTO_DE_LA_VISTA,
      grosor: 1,
      textos: true,
    });

    const marca = arrastre ? cajaEntre(arrastre.desde, arrastre.hasta) : recuadro;
    if (!marca) return;
    const x = (marca.minX - vista.caja.minX) * vista.k;
    const y = (vista.caja.maxY - marca.maxY) * vista.k;
    const w = (marca.maxX - marca.minX) * vista.k;
    const h = (marca.maxY - marca.minY) * vista.k;
    // Lo de afuera, velado: se ve qué queda.
    ctx.fillStyle = "rgba(228, 231, 235, 0.7)";
    ctx.beginPath();
    ctx.rect(0, 0, ancho, ALTO_DE_LA_VISTA);
    ctx.rect(x, y, w, h);
    ctx.fill("evenodd");
    ctx.strokeStyle = MESA.acento;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }, [dibujo, prendidas, vista, recuadro, arrastre, ancho]);

  const aArchivo = (e: React.PointerEvent<HTMLCanvasElement>): Punto | null => {
    if (!vista) return null;
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: vista.caja.minX + (e.clientX - r.left) / vista.k,
      y: vista.caja.maxY - (e.clientY - r.top) / vista.k,
    };
  };

  const elegida = recuadro ?? todo;
  const medida = elegida
    ? {
        w: (elegida.maxX - elegida.minX) * metrosDeUnidad(unidad),
        h: (elegida.maxY - elegida.minY) * metrosDeUnidad(unidad),
      }
    : null;

  const lineasElegidas = useMemo(() => {
    if (!elegida) return 0;
    let n = 0;
    const s = dibujo.segmentos;
    for (let i = 0; i < dibujo.capaDeSegmento.length; i++) {
      if (!prendidas.has(dibujo.capaDeSegmento[i])) continue;
      const j = 4 * i;
      if (Math.max(s[j], s[j + 2]) < elegida.minX || Math.min(s[j], s[j + 2]) > elegida.maxX) continue;
      if (Math.max(s[j + 1], s[j + 3]) < elegida.minY || Math.min(s[j + 1], s[j + 3]) > elegida.maxY) continue;
      n++;
    }
    return n;
  }, [dibujo, prendidas, elegida]);

  // Las capas que tienen algo, por nombre. Las vacías no se ofrecen.
  const capasConAlgo = useMemo(() => {
    const conTexto = new Set(dibujo.textos.map((t) => t.capa));
    return dibujo.capas
      .map((c, i) => ({ ...c, i, textos: conTexto.has(i) }))
      .filter((c) => c.segmentos > 0 || c.textos)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [dibujo]);

  const cambiarCapa = (i: number, prender: boolean) => {
    const nuevas = new Set(prendidas);
    if (prender) nuevas.add(i);
    else nuevas.delete(i);
    onPrendidas(nuevas);
  };

  const dichaPorElArchivo = dibujo.unidadDelArchivo
    ? UNIDADES.find((u) => u.valor === dibujo.unidadDelArchivo)?.nombre.toLowerCase()
    : null;

  return (
    <div style={{ display: "grid", gap: "14px", gridColumn: "1 / -1" }}>
      <div style={{ display: "grid", gap: "6px" }}>
        <span style={labelCampo}>Qué parte del dibujo es la planta</span>
        <canvas
          ref={lienzo}
          style={{
            width: "100%",
            height: `${ALTO_DE_LA_VISTA}px`,
            border: `1px solid ${MESA.lineaSuave}`,
            borderRadius: "6px",
            cursor: "crosshair",
            touchAction: "none",
            background: "#ffffff",
          }}
          onPointerDown={(e) => {
            const p = aArchivo(e);
            if (!p) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setArrastre({ desde: p, hasta: p });
          }}
          onPointerMove={(e) => {
            if (!arrastre) return;
            const p = aArchivo(e);
            if (p) setArrastre({ ...arrastre, hasta: p });
          }}
          onPointerUp={() => {
            if (!arrastre || !vista) return;
            const c = cajaEntre(arrastre.desde, arrastre.hasta);
            setArrastre(null);
            // Un clic suelto no es un recuadro: deja el que había.
            if ((c.maxX - c.minX) * vista.k < 8 || (c.maxY - c.minY) * vista.k < 8) return;
            onRecuadro(c);
          }}
          onPointerCancel={() => setArrastre(null)}
        />
        <span style={ayuda}>
          Arrastrá un recuadro alrededor de la planta: el DWG suele traer otras
          plantas, cortes y la carátula. Sin recuadro va todo lo que se ve.
          {recuadro && (
            <>
              {" "}
              <button type="button" onClick={() => onRecuadro(null)} style={enlace}>
                Usar todo el dibujo
              </button>
            </>
          )}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "20px" }}>
        <label style={campo}>
          <span style={labelCampo}>El dibujo está en</span>
          <select value={unidad} onChange={(e) => onUnidad(e.target.value as Unidad)} style={ui.input}>
            {UNIDADES.map((u) => (
              <option key={u.valor} value={u.valor}>
                {u.nombre}
              </option>
            ))}
          </select>
          <span style={ayuda}>
            {medida
              ? `Lo elegido mide ${metros.format(medida.w)} × ${metros.format(medida.h)} m. `
              : null}
            Si no es lo que mide la planta, cambiá la unidad: de ahí sale la escala, que no hace
            falta marcar.
            {dichaPorElArchivo && dibujo.unidadDelArchivo !== unidad
              ? ` El archivo dice ${dichaPorElArchivo}, pero con eso no da una planta.`
              : null}
          </span>
        </label>

        <div style={campo}>
          <span style={labelCampo}>Líneas</span>
          <span style={{ fontSize: "14px" }}>{entero.format(lineasElegidas)}</span>
          <span style={lineasElegidas > MUCHAS_LINEAS ? aviso : ayuda}>
            {lineasElegidas > MUCHAS_LINEAS
              ? "Son muchas: apagá las capas que no hacen falta (mobiliario, rayados, árboles) para que el editor ande liviano."
              : "Son las que van a la imagen y a las que se pega el imán al dibujar."}
            {dibujo.recortado ? " El archivo tiene más de las que se pueden leer: se cortó." : null}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gap: "6px" }}>
        <span style={labelCampo}>
          Capas{" "}
          <button
            type="button"
            style={enlace}
            onClick={() => onPrendidas(new Set(capasConAlgo.map((c) => c.i)))}
          >
            Prender todas
          </button>{" "}
          ·{" "}
          <button type="button" style={enlace} onClick={() => onPrendidas(new Set())}>
            Apagar todas
          </button>
        </span>
        <div style={listaDeCapas}>
          {capasConAlgo.map((c) => (
            <label key={c.i} style={{ display: "flex", gap: "6px", alignItems: "baseline", fontSize: "13px" }}>
              <input
                type="checkbox"
                checked={prendidas.has(c.i)}
                onChange={(e) => cambiarCapa(c.i, e.target.checked)}
              />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.nombre}>
                {c.nombre}
              </span>
              <span style={{ color: MESA.tinta2, marginLeft: "auto" }}>
                {c.segmentos > 0 ? entero.format(c.segmentos) : "texto"}
              </span>
            </label>
          ))}
        </div>
        <span style={ayuda}>
          Las que vienen apagadas en el archivo arrancan apagadas. Los textos van a la imagen pero
          no atraen; las cotas y los rayados no se traen.
        </span>
      </div>
    </div>
  );
}

function cajaEntre(a: Punto, b: Punto): Caja {
  return {
    minX: Math.min(a.x, b.x),
    minY: Math.min(a.y, b.y),
    maxX: Math.max(a.x, b.x),
    maxY: Math.max(a.y, b.y),
  };
}

const campo = { display: "grid", gap: "8px", alignContent: "start" as const };

const labelCampo = { fontSize: "13px", color: "#4A525D" };

const ayuda = { fontSize: "13px", color: "#8B939E" };

const aviso = { fontSize: "13px", color: "#B42318" };

const enlace = {
  border: "none",
  background: "none",
  padding: 0,
  color: MESA.acento,
  cursor: "pointer",
  fontSize: "13px",
};

const listaDeCapas = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
  gap: "4px 16px",
  maxHeight: "220px",
  overflowY: "auto" as const,
  border: `1px solid ${MESA.lineaSuave}`,
  borderRadius: "6px",
  padding: "10px 12px",
};
