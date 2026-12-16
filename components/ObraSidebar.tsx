"use client";

import Link from "next/link";
import { useState } from "react";
import { cerrarSesion } from "@/app/login/actions";
import IconoObra, { type NombreIcono } from "@/components/IconoObra";
import MenuEnCelular from "@/components/MenuEnCelular";
import { SECCIONES } from "@/components/ObraHeader";
import { ANCHO_SIDEBAR_CERRADO } from "@/lib/layout";

/** El ícono de cada sección hija. Vive acá y no en `ObraHeader` porque es lo
 *  único de este mapeo que le importa a la barra lateral. */
const ICONOS: Record<string, NombreIcono> = {
  economia: "balance",
  gastos: "gastos",
  ingresos: "ingresos",
  inversores: "inversores",
  unidades: "plantas",
  flujo: "flujo",
  lote: "lote",
  dolares: "dolares",
  beneficio: "beneficio",
  estado: "estado",
  presupuestos: "presupuestos",
  avances: "avances",
  fotos: "fotos",
  documentos: "documentos",
  plantas: "plantas",
  rubros: "rubros",
  materiales: "materiales",
  gremios: "usuarios",
};

const ICONO_GRUPO: Record<string, NombreIcono> = {
  economia: "billetera",
  obra: "edificio",
};

/**
 * Reemplazo (por ahora sólo en Balance, a modo de muestra) de las dos filas
 * de pestañas de `ObraHeader` por una franja de íconos fija a la izquierda,
 * que se expande al pasar el mouse — como el panel de Supabase.
 *
 * Sólo se listan las secciones del grupo activo (Economía u Obra); para
 * pasar al otro grupo está el selector de arriba, que también sirve para ver
 * en qué grupo se está aunque la franja esté cerrada.
 *
 * Al no empujar el contenido (es `position: fixed`), expandirse no reacomoda
 * nada: se superpone un momento y listo, sin saltos de layout.
 */
export default function ObraSidebar({
  obraSlug,
  activeSection,
  oscura = false,
}: {
  obraSlug: string;
  activeSection: string;
  /** El riel oscuro de la mesa técnica (el 2D y el 3D, lib/mesa-tecnica.ts). */
  oscura?: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const href = (path: string) => `/obras/${obraSlug}${path}`;
  const e = oscura ? ESTILOS_OSCUROS : ESTILOS_CLAROS;

  const grupo =
    SECCIONES.find(
      (s) => s.key === activeSection || s.hijas?.some((h) => h.key === activeSection)
    ) ?? SECCIONES[0];

  return (
    <>
    <MenuEnCelular abierta={abierta} alCambiar={setAbierta} />
    <aside
      data-no-imprimir
      className="barra-lateral"
      data-abierta={abierta || undefined}
      style={abierta ? { ...e.rail, width: ANCHO_ABIERTO } : e.rail}
      onMouseEnter={() => setAbierta(true)}
      onMouseLeave={() => setAbierta(false)}
      onClick={(e) => {
        // En el celular, elegir un destino cierra el menú.
        if ((e.target as HTMLElement).closest("a")) setAbierta(false);
      }}
    >
      <Link href="/" style={e.filaChrome} title="Volver a obras">
        <IconoObra nombre="grid" />
        {abierta && <span>Volver a obras</span>}
      </Link>

      <div style={e.separador} />

      <div style={grupoSwitch}>
        {SECCIONES.map((s) => (
          <Link
            key={s.key}
            href={href(s.path)}
            style={grupo.key === s.key ? e.filaGrupoActiva : e.filaGrupo}
            title={s.label}
          >
            <IconoObra nombre={ICONO_GRUPO[s.key]} />
            {abierta && <span>{s.label}</span>}
          </Link>
        ))}
      </div>

      <div style={e.separador} />

      <nav style={itemsNav}>
        {grupo.hijas?.map((h) => (
          <Link
            key={h.key}
            href={href(h.path)}
            style={activeSection === h.key ? e.filaActiva : e.fila}
            title={h.label}
          >
            <IconoObra nombre={ICONOS[h.key]} />
            {abierta && <span>{h.label}</span>}
          </Link>
        ))}
      </nav>

      {/* Al pie, fijos: editar la obra y salir. "Salir" va siempre en el mismo
          lugar —abajo de todo—, igual que en la barra de la lista de obras,
          así se encuentra sin buscarlo. Las secciones de arriba se desplazan
          si no entran; estos dos no. */}
      <div style={e.separador} />

      {/* El resumen de la obra en una hoja, para guardar en PDF. Va con los
          fijos de abajo y no entre las secciones: es de toda la obra, no de
          Economía ni de Obra. */}
      <Link href={href("/resumen")} style={e.filaChrome} title="Resumen PDF">
        <IconoObra nombre="resumen" />
        {abierta && <span>Resumen PDF</span>}
      </Link>

      <Link href={href("/editar")} style={e.filaChrome} title="Editar obra">
        <IconoObra nombre="engranaje" />
        {abierta && <span>Editar obra</span>}
      </Link>

      <form action={cerrarSesion}>
        <button type="submit" style={e.filaBoton} title="Salir">
          <IconoObra nombre="salir" />
          {abierta && <span>Salir</span>}
        </button>
      </form>
    </aside>
    </>
  );
}

const ANCHO_ABIERTO = 248;

const rail = {
  position: "fixed" as const,
  top: 0,
  left: 0,
  bottom: 0,
  width: ANCHO_SIDEBAR_CERRADO,
  background: "#ffffff",
  borderRight: "1px solid #eeeeee",
  boxShadow: "4px 0 24px rgba(17, 17, 17, 0.04)",
  display: "flex",
  flexDirection: "column" as const,
  padding: "16px 0",
  gap: "4px",
  overflow: "hidden" as const,
  zIndex: 40,
  transition: "width 0.15s ease",
};

const filaBase = {
  display: "flex",
  alignItems: "center",
  gap: "14px",
  padding: "10px 20px",
  color: "#555555",
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
  fontSize: "14px",
};

const filaChrome = {
  ...filaBase,
  color: "#999999",
};

const filaBoton = {
  ...filaChrome,
  width: "100%",
  boxSizing: "border-box" as const,
  background: "none",
  border: "none",
  cursor: "pointer",
  fontFamily: "Arial, Helvetica, sans-serif",
};

const separador = {
  height: "1px",
  background: "#eeeeee",
  margin: "8px 20px",
};

const grupoSwitch = {
  display: "flex",
  flexDirection: "column" as const,
};

const filaGrupo = {
  ...filaBase,
};

const filaGrupoActiva = {
  ...filaBase,
  color: "#111111",
  fontWeight: 600,
};

const itemsNav = {
  display: "flex",
  flexDirection: "column" as const,
  flex: 1,
  overflowY: "auto" as const,
};

const fila = {
  ...filaBase,
};

// Pastilla negra a la izquierda del ícono, no todo el fondo: así queda claro
// que es una lista de igual jerarquía y no un botón.
const filaActiva = {
  ...filaBase,
  color: "#111111",
  fontWeight: 600,
  background: "#f5f5f5",
};

const ESTILOS_CLAROS = { rail, filaChrome, filaBoton, separador, filaGrupo, filaGrupoActiva, fila, filaActiva };

/**
 * El riel oscuro de la mesa técnica: la marca del 2D y el 3D. Mismo armado
 * que el claro; lo elegido, en el azul de la mesa (lib/mesa-tecnica.ts).
 */
const ESTILOS_OSCUROS: typeof ESTILOS_CLAROS = {
  rail: { ...rail, background: "#1C2026", borderRight: "1px solid #1C2026", boxShadow: "4px 0 24px rgba(17, 17, 17, 0.18)" },
  filaChrome: { ...filaChrome, color: "#8B939E" },
  filaBoton: { ...filaBoton, color: "#8B939E" },
  separador: { ...separador, background: "#3C434D" },
  filaGrupo: { ...filaGrupo, color: "#AEB5BF" },
  filaGrupoActiva: { ...filaGrupoActiva, color: "#FFFFFF" },
  fila: { ...fila, color: "#AEB5BF" },
  filaActiva: { ...filaActiva, color: "#FFFFFF", background: "#2563EB" },
};
