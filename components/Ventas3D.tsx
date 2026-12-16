"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import * as ui from "@/components/ui";
import { formatM2, formatUSD } from "@/lib/format";
import type { EdificioDeVenta } from "@/lib/unidades-de-la-obra";
import { COLOR_DE_ESTADO, ESTADOS_DE_UNIDAD, type EstadoDeUnidad, type MedidaDeUnidad } from "@/lib/unidades-funcionales";

/** Los números de la venta: van en el panel, al lado del 3D, y no en tarjetas
 *  arriba, para que el 3D se vea entero sin bajar (pedido del usuario,
 *  15/12/2026). */
export type ResumenDeVenta = {
  vendidas: number;
  total: number;
  m2Venta: number;
  vendidoUsd: number;
  cobradoUsd: number;
  porVenderUsd: number;
  aVender: number;
};

export type UnidadEn3D = {
  clave: string;
  rotulo: string;
  piso: number | null;
  plantaId: string;
  superficies: string[];
  tipo: string;
  estado: EstadoDeUnidad;
  medida: MedidaDeUnidad;
  precio: number | null;
  /** Cómo se define su precio: por sus m², pactado o al costo. */
  forma: "Por m²" | "Pactado" | "Al costo";
  comprador: { id: string; nombre: string; aportadoUsd: number; restaUsd: number; sinCompromiso: boolean } | null;
};

/**
 * El edificio pensado para vender (pedido del usuario, 13/12/2026: las ventas
 * en un 3D propio, en Unidades, y no en el de la obra). Sólo los volúmenes
 * de venta, macizos y del color de su estado: sin muros ni líneas, que
 * confundían (pedido del usuario, 15/12/2026). Tocar una unidad muestra lo
 * que mide, su precio y su comprador, que lleva a su ficha.
 *
 * Más prolijo (pedido del usuario, 15/12/2026): el nombre sólo aparece al
 * pasar el mouse o con la unidad elegida, y la cochera no es un volumen sino
 * una losa baja con la P y su número pintados encima.
 */
export default function Ventas3D({
  edificio,
  unidades,
  obraSlug,
  inicial = null,
  resumen,
}: {
  edificio: EdificioDeVenta;
  unidades: UnidadEn3D[];
  obraSlug: string;
  resumen: ResumenDeVenta;
  /** La unidad que se abre elegida: la que se pidió desde la ficha de su comprador. */
  inicial?: string | null;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [elegida, setElegida] = useState<string | null>(inicial);
  /** Resalta la elegida sin rehacer el edificio: lo arma la escena. */
  const resaltar = useRef<(clave: string | null) => void>(() => {});
  /** Desde dónde se miraba: al cambiar una unidad el edificio se rehace, y la
   *  vista no tiene que volver al encuadre del principio. */
  const vista = useRef<{ posicion: THREE.Vector3; objetivo: THREE.Vector3 } | null>(null);

  useEffect(() => {
    const contenedor = caja.current;
    if (!contenedor) return;

    const escena = new THREE.Scene();
    escena.background = new THREE.Color("#f4f4f4");
    const camara = new THREE.PerspectiveCamera(40, 1, 0.1, 2000);
    const render = new THREE.WebGLRenderer({ antialias: true });
    render.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    render.domElement.style.display = "block";
    contenedor.appendChild(render.domElement);
    escena.add(new THREE.HemisphereLight("#ffffff", "#c9c9c9", 1.6));
    const sol = new THREE.DirectionalLight("#ffffff", 1.2);
    sol.position.set(30, 60, 20);
    escena.add(sol);

    const descartables: { dispose: () => void }[] = [];
    const edificio3D = new THREE.Group();
    escena.add(edificio3D);

    /** El material de cada unidad, para resaltar la elegida. */
    const materiales = new Map<string, THREE.MeshLambertMaterial>();
    /** El nombre de cada unidad: escondido hasta pasarle el mouse o elegirla. */
    const rotulos = new Map<string, THREE.Sprite>();
    const tocables: THREE.Mesh[] = [];

    for (const piso of edificio.pisos) {
      const nivel = new THREE.Group();
      nivel.position.y = piso.cota;
      // Cada unidad de este piso: sus superficies, levantadas hasta casi el
      // techo, del color de su estado. La cochera, una losa baja.
      for (const u of unidades) {
        if (u.piso !== piso.numero || u.plantaId !== piso.planta) continue;
        const cochera = u.tipo === "Cochera";
        // Maciza: transparente se veían las caras de adentro, una sobre otra.
        // Sólo se aclara cuando hay otra elegida.
        const material = new THREE.MeshLambertMaterial({
          color: COLOR_DE_ESTADO[u.estado],
          transparent: true,
          opacity: 1,
        });
        descartables.push(material);
        materiales.set(u.clave, material);
        let centro: THREE.Vector3 | null = null;
        let mayor = 0;
        for (const id of u.superficies) {
          const puntos = edificio.superficies[piso.planta]?.[id];
          if (!puntos) continue;
          const g = extruir(puntos, 0.02, cochera ? ALTO_DE_COCHERA : Math.max(0.5, piso.altura * 0.85));
          descartables.push(g);
          const malla = new THREE.Mesh(g, material);
          malla.userData = { clave: u.clave };
          nivel.add(malla);
          tocables.push(malla);
          // El nombre va en el medio de la superficie más grande de la unidad: arriba
          // de todo, visto desde lo alto, parece del piso de arriba.
          g.computeBoundingBox();
          const b = g.boundingBox!;
          if (cochera) {
            const pintada = marcaDeCochera(b, numeroDe(u.rotulo));
            descartables.push(pintada.geometria, pintada.textura, pintada.material);
            nivel.add(pintada.malla);
          }
          const area = (b.max.x - b.min.x) * (b.max.z - b.min.z);
          if (area > mayor) {
            mayor = area;
            centro = new THREE.Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
          }
        }
        if (centro) {
          const rotulo = rotuloDe(u.rotulo);
          descartables.push(rotulo.textura, rotulo.material);
          rotulo.sprite.position.copy(centro);
          rotulo.sprite.visible = false;
          rotulos.set(u.clave, rotulo.sprite);
          nivel.add(rotulo.sprite);
        }
      }
      edificio3D.add(nivel);
    }
    edificio3D.updateMatrixWorld(true);

    const controles = new OrbitControls(camara, render.domElement);
    controles.enableDamping = true;
    controles.dampingFactor = 0.12;
    controles.maxPolarAngle = Math.PI / 2 - 0.02;
    controles.screenSpacePanning = true;
    controles.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
    const pintar = () => render.render(escena, camara);
    controles.addEventListener("change", pintar);
    // La elegida, fuerte; las demás, más claras para que resalte. La que está
    // bajo el mouse, un poco más fuerte, y con su nombre.
    let fija: string | null = null;
    let encima: string | null = null;
    const aplicar = () => {
      for (const [suya, material] of materiales) {
        material.opacity = !fija || suya === fija ? 1 : suya === encima ? 0.5 : 0.2;
        // Las aclaradas no tapan a la elegida.
        material.depthWrite = material.opacity === 1;
        // La que está bajo el mouse, un poco más luminosa.
        material.emissive.set(suya === encima ? "#ffffff" : "#000000");
        material.emissiveIntensity = suya === encima ? 0.18 : 0;
      }
      for (const [suya, sprite] of rotulos) sprite.visible = suya === fija || suya === encima;
      pintar();
    };
    resaltar.current = (clave) => {
      // Una que ya no está (la sacaron del plano) no apaga a las demás.
      fija = clave !== null && materiales.has(clave) ? clave : null;
      aplicar();
    };

    // Encuadre: de frente y un poco de arriba, con todo el edificio adentro.
    const limites = new THREE.Box3().setFromObject(edificio3D);
    if (!limites.isEmpty()) {
      const centro = limites.getCenter(new THREE.Vector3());
      const tamano = limites.getSize(new THREE.Vector3()).length();
      if (vista.current) {
        camara.position.copy(vista.current.posicion);
        controles.target.copy(vista.current.objetivo);
      } else {
        camara.position.copy(centro).add(new THREE.Vector3(1, 0.7, 1.2).normalize().multiplyScalar(tamano * 1.4));
        controles.target.copy(centro);
      }
      const lado = Math.ceil(Math.max(tamano * 1.4, 10));
      const suelo = new THREE.GridHelper(lado, lado, "#bdbdbd", "#dedede");
      suelo.position.set(centro.x, 0, centro.z);
      escena.add(suelo);
      descartables.push(suelo.geometry, suelo.material as THREE.Material);
    }

    const medir = () => {
      const { clientWidth: ancho, clientHeight: alto } = contenedor;
      if (ancho === 0 || alto === 0) return;
      render.setSize(ancho, alto, false);
      render.domElement.style.width = "100%";
      render.domElement.style.height = "100%";
      camara.aspect = ancho / alto;
      camara.updateProjectionMatrix();
      pintar();
    };
    const observador = new ResizeObserver(medir);
    observador.observe(contenedor);
    medir();

    let cuadro = 0;
    const animar = () => {
      controles.update();
      cuadro = requestAnimationFrame(animar);
    };
    animar();

    // Tocar es un clic que no fue un arrastre.
    const rayo = new THREE.Raycaster();
    const unidadEn = (e: PointerEvent): string | null => {
      const marco = render.domElement.getBoundingClientRect();
      rayo.setFromCamera(
        new THREE.Vector2(((e.clientX - marco.left) / marco.width) * 2 - 1, -((e.clientY - marco.top) / marco.height) * 2 + 1),
        camara
      );
      const toque = rayo.intersectObjects(tocables, false)[0];
      return toque ? (toque.object.userData.clave as string) : null;
    };
    let bajo: { x: number; y: number } | null = null;
    const alBajar = (e: PointerEvent) => {
      bajo = e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    };
    const alSubir = (e: PointerEvent) => {
      if (!bajo || Math.hypot(e.clientX - bajo.x, e.clientY - bajo.y) > 4) return;
      setElegida(unidadEn(e));
    };
    // Pasar el mouse muestra el nombre; girando la vista, no.
    const alMover = (e: PointerEvent) => {
      const nueva = e.buttons === 0 ? unidadEn(e) : encima;
      if (nueva === encima) return;
      encima = nueva;
      render.domElement.style.cursor = encima ? "pointer" : "";
      aplicar();
    };
    const alSalir = () => {
      if (encima === null) return;
      encima = null;
      render.domElement.style.cursor = "";
      aplicar();
    };
    render.domElement.addEventListener("pointerdown", alBajar);
    render.domElement.addEventListener("pointerup", alSubir);
    render.domElement.addEventListener("pointermove", alMover);
    render.domElement.addEventListener("pointerleave", alSalir);

    return () => {
      vista.current = { posicion: camara.position.clone(), objetivo: controles.target.clone() };
      cancelAnimationFrame(cuadro);
      observador.disconnect();
      render.domElement.removeEventListener("pointerdown", alBajar);
      render.domElement.removeEventListener("pointerup", alSubir);
      render.domElement.removeEventListener("pointermove", alMover);
      render.domElement.removeEventListener("pointerleave", alSalir);
      controles.dispose();
      for (const cosa of descartables) cosa.dispose();
      render.dispose();
      contenedor.removeChild(render.domElement);
    };
  }, [edificio, unidades]);

  // Va después de armar la escena: también al rehacerla.
  useEffect(() => {
    resaltar.current(elegida);
  }, [elegida, edificio, unidades]);

  const unidad = unidades.find((u) => u.clave === elegida) ?? null;
  const porEstado = ESTADOS_DE_UNIDAD.map((estado) => {
    const suyas = unidades.filter((u) => u.estado === estado);
    return { estado, cuantas: suyas.length, venta: suyas.reduce((t, u) => t + u.medida.venta, 0) };
  });
  return (
    <section style={marco}>
      <div ref={caja} style={lienzo} />
      <aside style={panel}>
        {unidad ? (
          <>
            <p style={ui.label}>{unidad.tipo}</p>
            <h3 style={titulo}>{unidad.rotulo}</h3>
            <p style={{ ...estadoChip, color: COLOR_DE_ESTADO[unidad.estado] }}>
              <span style={{ ...punto, background: COLOR_DE_ESTADO[unidad.estado] }} />
              {unidad.estado}
            </p>
            <dl style={lista}>
              {unidad.medida.cubierta.area > 0.005 && <Dato que="Cubierta" valor={formatM2(unidad.medida.cubierta.area)} />}
              {unidad.medida.semicubierta.area > 0.005 && (
                <Dato que="Semicubierta" valor={formatM2(unidad.medida.semicubierta.area)} />
              )}
              {unidad.medida.descubierta.area > 0.005 && (
                <Dato que="Descubierta" valor={formatM2(unidad.medida.descubierta.area)} />
              )}
              <Dato que="De venta" valor={formatM2(unidad.medida.venta)} fuerte />
              <Dato
                que={unidad.forma === "Pactado" ? "Precio" : `Precio · ${unidad.forma.toLowerCase()}`}
                valor={unidad.precio === null ? "—" : formatUSD(unidad.precio)}
                fuerte
              />
            </dl>
            <p style={{ ...ui.label, marginTop: "18px" }}>Comprador</p>
            {unidad.comprador ? (
              <>
                <Link href={`/obras/${obraSlug}/inversores/${unidad.comprador.id}`} style={enlaceFuerte}>
                  {unidad.comprador.nombre} →
                </Link>
                <dl style={lista}>
                  <Dato que="Pagó" valor={formatUSD(unidad.comprador.aportadoUsd)} />
                  {!unidad.comprador.sinCompromiso && <Dato que="Resta" valor={formatUSD(unidad.comprador.restaUsd)} />}
                </dl>
              </>
            ) : (
              <p style={apagado}>
                Sin comprador ·{" "}
                <Link href={`/obras/${obraSlug}/inversores/nuevo`} style={enlace}>
                  cargar uno
                </Link>
              </p>
            )}
          </>
        ) : (
          <>
            <p style={ui.label}>Vendidas</p>
            <h3 style={titulo}>
              {resumen.vendidas} de {resumen.total}
            </h3>
            <p style={apagado}>{formatM2(resumen.m2Venta)} de venta</p>
            <dl style={{ ...lista, marginTop: "16px" }}>
              <Dato que="Vendido" valor={formatUSD(resumen.vendidoUsd)} fuerte />
              <Dato que="Cobrado" valor={formatUSD(resumen.cobradoUsd)} />
              <Dato
                que={`Por vender · ${resumen.aVender}`}
                valor={formatUSD(resumen.porVenderUsd)}
                fuerte
              />
            </dl>
            <dl style={{ ...lista, marginTop: "18px", paddingTop: "16px", borderTop: "1px solid #ececec" }}>
              {porEstado.map(({ estado, cuantas, venta }) => (
                <div key={estado} style={renglon}>
                  <dt style={{ display: "flex", alignItems: "center" }}>
                    <span style={{ ...punto, background: COLOR_DE_ESTADO[estado] }} />
                    {estado}
                  </dt>
                  <dd style={{ margin: 0, textAlign: "right" }}>
                    <strong>{cuantas}</strong>
                    <span style={{ ...apagado, display: "block" }}>{formatM2(venta)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </aside>
    </section>
  );
}

function Dato({ que, valor, fuerte }: { que: string; valor: string; fuerte?: boolean }) {
  return (
    <div style={renglon}>
      <dt style={{ color: "#666666" }}>{que}</dt>
      <dd style={{ margin: 0, fontWeight: fuerte ? 700 : 400 }}>{valor}</dd>
    </div>
  );
}

/** Una huella en metros levantada entre dos alturas, como en el 3D de la obra. */
function extruir(puntos: number[], desde: number, hasta: number): THREE.BufferGeometry {
  const forma = new THREE.Shape();
  for (let i = 0; i < puntos.length; i += 2) {
    if (i === 0) forma.moveTo(puntos[i], -puntos[i + 1]);
    else forma.lineTo(puntos[i], -puntos[i + 1]);
  }
  const g = new THREE.ExtrudeGeometry(forma, { depth: hasta - desde, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, desde, 0);
  return g;
}

/** Lo alto de la losa de una cochera, en metros: se ve que es piso y no un local. */
const ALTO_DE_COCHERA = 0.12;

/** "PB Cochera 3" → "3". */
function numeroDe(rotulo: string): string {
  return /(\d+)\s*$/.exec(rotulo)?.[1] ?? "";
}

/**
 * Lo pintado sobre la losa de una cochera, como en un estacionamiento: el
 * contorno blanco, la P y el número. Acostado sobre la losa, del tamaño de
 * su caja.
 */
function marcaDeCochera(b: THREE.Box3, numero: string) {
  const ancho = b.max.x - b.min.x;
  const fondo = b.max.z - b.min.z;
  const porMetro = 96;
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(32, Math.round(ancho * porMetro));
  lienzo.height = Math.max(32, Math.round(fondo * porMetro));
  const ctx = lienzo.getContext("2d")!;
  const corto = Math.min(lienzo.width, lienzo.height);
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = corto * 0.05;
  const margen = corto * 0.08;
  ctx.strokeRect(margen, margen, lienzo.width - 2 * margen, lienzo.height - 2 * margen);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(corto * 0.5)}px system-ui, sans-serif`;
  ctx.fillText("P", lienzo.width / 2, lienzo.height / 2 - (numero ? corto * 0.16 : 0));
  if (numero) {
    ctx.font = `600 ${Math.round(corto * 0.24)}px system-ui, sans-serif`;
    ctx.fillText(numero, lienzo.width / 2, lienzo.height / 2 + corto * 0.3);
  }
  const textura = new THREE.CanvasTexture(lienzo);
  textura.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false });
  const geometria = new THREE.PlaneGeometry(ancho, fondo);
  geometria.rotateX(-Math.PI / 2);
  const malla = new THREE.Mesh(geometria, material);
  malla.position.set((b.min.x + b.max.x) / 2, b.max.y + 0.005, (b.min.z + b.max.z) / 2);
  malla.renderOrder = 2;
  return { malla, geometria, textura, material };
}

/** El nombre de una unidad, siempre de frente y del mismo tamaño. */
function rotuloDe(texto: string) {
  const lienzo = document.createElement("canvas");
  const ctx = lienzo.getContext("2d")!;
  const fuente = "600 44px system-ui, sans-serif";
  ctx.font = fuente;
  const ancho = Math.ceil(ctx.measureText(texto).width) + 28;
  lienzo.width = ancho;
  lienzo.height = 64;
  ctx.font = fuente;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  ctx.roundRect(0, 0, ancho, 64, 14);
  ctx.fill();
  ctx.fillStyle = "#111111";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, 14, 34);
  const textura = new THREE.CanvasTexture(lienzo);
  const material = new THREE.SpriteMaterial({ map: textura, depthTest: false, sizeAttenuation: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set((ancho / 64) * 0.045, 0.045, 1);
  sprite.renderOrder = 3;
  return { sprite, textura, material };
}

const marco = {
  ...ui.panel,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 260px",
  gap: "0",
  padding: 0,
  overflow: "hidden",
  marginBottom: "24px",
  // El alto de la ventana menos el encabezado: se ve entero al entrar.
  height: "max(440px, calc(100vh - 290px))",
};

const lienzo = { height: "100%", minWidth: 0, cursor: "grab" };

const panel = { borderLeft: "1px solid #ececec", padding: "20px", overflowY: "auto" as const };

const titulo = { margin: "4px 0 6px", fontSize: "24px", fontWeight: 700 };

const estadoChip = { display: "flex", alignItems: "center", fontWeight: 600, fontSize: "14px", margin: "0 0 14px" };

const punto = {
  display: "inline-block",
  width: "10px",
  height: "10px",
  borderRadius: "50%",
  marginRight: "8px",
  flex: "0 0 auto",
};

const lista = { margin: "8px 0 0", display: "grid", gap: "8px" };

const renglon = { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px", fontSize: "14px" };

const apagado = { color: "#888888", fontSize: "13px", margin: 0 };

const enlace = { color: "#111111" };

const enlaceFuerte = { color: "#111111", fontWeight: 600, fontSize: "15px", textDecoration: "none" };
