"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import { ALTO_DE_COCHERA, extruir, marcaDeCochera } from "@/components/Ventas3D";
import type { Escena3D } from "@/lib/resumen-de-ficha";

/** El color de lo suyo: el verde de la app. Lo demás, gris claro. */
const SUYA = "#15803d";
const OTRA = "#dcdcdc";

/**
 * El edificio con sus unidades resaltadas, como **imagen** (pedido del
 * usuario, 15/12/2026: un resumen en 3D para mandarle a cada comprador). Se
 * dibuja una vez y se pasa a JPG: así sale igual en el PDF y se guarda en el
 * registro tal cual (`id="imagen-del-resumen"` la levanta el botón de
 * guardar). Con una imagen ya guardada, se muestra ésa.
 */
export default function Resumen3D({ escena, guardada }: { escena: Escena3D | null; guardada: string | null }) {
  const [imagen, setImagen] = useState<string | null>(guardada);

  useEffect(() => {
    if (guardada || !escena) return;
    const ancho = 1600;
    const alto = 900;
    const render = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    render.setSize(ancho, alto, false);
    const escena3D = new THREE.Scene();
    escena3D.background = new THREE.Color("#ffffff");
    escena3D.add(new THREE.HemisphereLight("#ffffff", "#c9c9c9", 1.6));
    const sol = new THREE.DirectionalLight("#ffffff", 1.2);
    sol.position.set(30, 60, 20);
    escena3D.add(sol);

    const descartables: { dispose: () => void }[] = [];
    const suya = new THREE.MeshLambertMaterial({ color: SUYA });
    const otra = new THREE.MeshLambertMaterial({ color: OTRA });
    descartables.push(suya, otra);
    const edificio = new THREE.Group();
    for (const piso of escena.edificio.pisos) {
      const nivel = new THREE.Group();
      nivel.position.y = piso.cota;
      for (const u of escena.unidades) {
        if (u.piso !== piso.numero || u.plantaId !== piso.planta) continue;
        const cochera = u.tipo === "Cochera";
        for (const id of u.superficies) {
          const puntos = escena.edificio.superficies[piso.planta]?.[id];
          if (!puntos) continue;
          const g = extruir(puntos, 0.02, cochera ? ALTO_DE_COCHERA : Math.max(0.5, piso.altura * 0.85));
          descartables.push(g);
          nivel.add(new THREE.Mesh(g, u.suya ? suya : otra));
          if (cochera && u.suya) {
            g.computeBoundingBox();
            const marca = marcaDeCochera(g.boundingBox!, "");
            descartables.push(marca.geometria, marca.textura, marca.material);
            nivel.add(marca.malla);
          }
        }
      }
      edificio.add(nivel);
    }
    escena3D.add(edificio);

    // El mismo encuadre que el 3D de Unidades.
    const camara = new THREE.PerspectiveCamera(40, ancho / alto, 0.1, 2000);
    const limites = new THREE.Box3().setFromObject(edificio);
    if (!limites.isEmpty()) {
      const centro = limites.getCenter(new THREE.Vector3());
      const tamano = limites.getSize(new THREE.Vector3()).length();
      camara.position.copy(centro).add(new THREE.Vector3(1, 0.7, 1.2).normalize().multiplyScalar(tamano * 1.0));
      camara.lookAt(centro);
      const lado = Math.ceil(Math.max(tamano * 1.4, 10));
      const suelo = new THREE.GridHelper(lado, lado, "#d4d4d4", "#ececec");
      suelo.position.set(centro.x, 0, centro.z);
      escena3D.add(suelo);
      descartables.push(suelo.geometry, suelo.material as THREE.Material);
    }
    render.render(escena3D, camara);
    const url = render.domElement.toDataURL("image/jpeg", 0.85);
    for (const d of descartables) d.dispose();
    render.dispose();
    render.forceContextLoss();
    // Se dibuja una sola vez, al abrir: la imagen es el resultado del efecto.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImagen(url);
  }, [escena, guardada]);

  if (!escena && !guardada) return null;
  return imagen ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img id="imagen-del-resumen" src={imagen} alt="Su unidad en el edificio" style={foto} />
  ) : (
    <div style={{ ...foto, aspectRatio: "16 / 9", background: "#f4f4f4" }} />
  );
}

const foto = { width: "100%", display: "block", borderRadius: "10px", border: "1px solid #ececec" };
