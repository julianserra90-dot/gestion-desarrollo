"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { useConfirmacion } from "@/components/Confirmacion";
import DesgloseTarea, {
  type GuardarDesglose,
  type RenglonInicial,
} from "@/components/DesgloseTarea";
import MedicionTarea, {
  type GuardarMedicion,
  type LeerMedicion,
} from "@/components/MedicionTarea";
import { type MaterialOpcion } from "@/components/SelectorMaterial";
import SignoDelPlano from "@/components/SignoDelPlano";
import * as ui from "@/components/ui";
import SelectorUnidad from "@/components/SelectorUnidad";
import { formatDate, formatMoney } from "@/lib/format";
import { porSubrubro, tituloDeSubrubro } from "@/lib/subrubros";

export type FilaPlanilla = {
  id: string;
  tareaId: string | null;
  subrubro: string | null;
  nombre: string;
  unidad: string;
  cantidad: number;
  /** Precios por unidad de la tarea: salen de su desglose. */
  precioMateriales: number;
  precioManoObra: number;
  precioIntegrado: number;
  renglones: RenglonInicial[];
  /** Cuántos elementos se midieron para llegar a la cantidad. */
  elementosMedidos: number;
  /** Cuántos de ellos vinieron del dibujo de las plantas. */
  elementosDelPlano: number;
  /**
   * La composición de la tarea en el catálogo, si el desglose de esta obra es
   * distinto. Null si son iguales o la tarea es propia.
   */
  delCatalogo: RenglonInicial[] | null;
  /**
   * El pedido de cotización abierto en el que ya entró esta tarea, si lo hay.
   * Con esto la casilla "Cotizar" viene tildada y apagada: lo que ya se mandó
   * a cotizar no se vuelve a pedir hasta que alguien conteste.
   */
  pedida: { fecha: string } | null;
};

export type RubroPlanilla = {
  rubroId: string;
  rubro: string;
  filas: FilaPlanilla[];
};

type Editable = { nombre: string; unidad: string; cantidad: string };
type Suma = { mat: number; mo: number; int: number };

const CERO: Suma = { mat: 0, mo: 0, int: 0 };

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const sumar = (a: Suma, b: Suma): Suma => ({
  mat: a.mat + b.mat,
  mo: a.mo + b.mo,
  int: a.int + b.int,
});

const totalDe = (s: Suma) => s.mat + s.mo + s.int;

const editableDe = (f: FilaPlanilla): Editable => ({
  nombre: f.nombre,
  unidad: f.unidad,
  cantidad: f.cantidad ? String(f.cantidad) : "",
});

/**
 * La planilla del cómputo, rubro por rubro.
 *
 * Por tarea: unidad, cantidad y, para materiales y mano de obra, el precio
 * unitario al lado de lo que suma —con el encabezado agrupado, como se lee
 * una planilla de costos—. El integrado aparece sólo en los rubros que lo
 * usan. Los precios no se escriben acá: salen del desglose, que se despliega
 * dentro de la fila.
 *
 * Las cantidades se guardan juntas con un botón: cargar un cómputo es pasar
 * números de un plano, renglón tras renglón. El nombre y la unidad (lápiz),
 * el desglose y el tacho guardan solos, sin tocar lo demás.
 */
export default function PlanillaComputo({
  slug,
  obraId,
  mesPrecios,
  rubros,
  superficie,
  abrirInicial,
  guardar,
  editarTarea,
  guardarDesglose,
  leerMedicion,
  guardarMedicion,
  quitarItem,
  materiales = [],
}: {
  /** El catálogo de materiales, para el desglose de cada tarea. */
  materiales?: MaterialOpcion[];
  slug: string;
  obraId: string;
  mesPrecios: string;
  rubros: RubroPlanilla[];
  /** La superficie de construcción, para el costo por m². */
  superficie: number | null;
  /** Una fila que llega desplegada (un enlace viejo al desglose). */
  abrirInicial?: string;
  guardar: (formData: FormData) => void;
  editarTarea: (id: string, nombre: string, unidad: string) => Promise<{ error?: string }>;
  guardarDesglose: GuardarDesglose;
  leerMedicion: LeerMedicion;
  guardarMedicion: GuardarMedicion;
  quitarItem: (id: string) => Promise<{ error?: string }>;
}) {
  const router = useRouter();
  const { preguntar, dialogo } = useConfirmacion();
  const todas = rubros.flatMap((r) => r.filas);
  // Las unidades que ya se usan en la obra, para que una agregada a mano se
  // pueda volver a elegir sin escribirla de nuevo.
  const unidadesUsadas = [
    ...new Set(todas.flatMap((f) => [f.unidad, ...f.renglones.map((r) => r.unidad)])),
  ];

  const [valores, setValores] = useState<Record<string, Editable>>(() =>
    Object.fromEntries(todas.map((f) => [f.id, editableDe(f)]))
  );
  const [confirmados, setConfirmados] = useState<Record<string, Editable>>(() =>
    Object.fromEntries(todas.map((f) => [f.id, editableDe(f)]))
  );

  // Tildar una tarea en el catálogo refresca la página y llegan filas nuevas.
  // Se suman al estado sin pisar lo que ya se estaba escribiendo en las otras.
  const firma = todas.map((f) => f.id).join(",");
  const [firmaPrevia, setFirmaPrevia] = useState(firma);
  if (firma !== firmaPrevia) {
    setFirmaPrevia(firma);
    setValores((antes) =>
      Object.fromEntries(todas.map((f) => [f.id, antes[f.id] ?? editableDe(f)]))
    );
    setConfirmados((antes) =>
      Object.fromEntries(todas.map((f) => [f.id, antes[f.id] ?? editableDe(f)]))
    );
  }

  const [cambios, setCambios] = useState(false);
  // Qué rubro se está mirando. Las filas de los demás no se sacan: se
  // esconden. Siguen adentro del formulario, así que una cantidad escrita en
  // un rubro y después filtrada se guarda igual en vez de perderse sin aviso.
  const [filtro, setFiltro] = useState("");
  const [editando, setEditando] = useState<Set<string>>(() => new Set());
  const [abiertos, setAbiertos] = useState<Set<string>>(
    () => new Set(abrirInicial ? [abrirInicial] : [])
  );
  // Las mediciones abiertas van aparte de los desgloses: son dos cosas
  // distintas de la misma tarea y se miran juntas, la de dónde salen los m³ y
  // la de qué lleva cada m³.
  const [midiendo, setMidiendo] = useState<Set<string>>(() => new Set());
  // Las tareas tildadas para el pedido de cotización. No llevan `name`: son
  // una elección de esta pantalla y no tienen nada que hacer en el guardado
  // de las cantidades, que es el form que envuelve a toda la planilla.
  const [paraCotizar, setParaCotizar] = useState<Set<string>>(() => new Set());
  const [errores, setErrores] = useState<Record<string, string>>({});
  /** Qué les pasó a las otras obras al guardar un desglose como modelo. */
  const [avisoDeModelo, setAvisoDeModelo] = useState("");
  const [ocupado, iniciar] = useTransition();

  const conmutar = (setter: typeof setEditando, id: string, abrir?: boolean) =>
    setter((antes) => {
      const nuevo = new Set(antes);
      const va = abrir ?? !nuevo.has(id);
      if (va) nuevo.add(id);
      else nuevo.delete(id);
      return nuevo;
    });

  const cambiar = (id: string, campo: keyof Editable, valor: string) => {
    setValores((antes) => ({ ...antes, [id]: { ...antes[id], [campo]: valor } }));
    // Nombre y unidad se confirman en su fila; sólo la cantidad espera al botón.
    if (campo === "cantidad") setCambios(true);
  };

  const cancelarEdicion = (id: string) => {
    const previo = confirmados[id];
    setValores((antes) => ({
      ...antes,
      [id]: { ...antes[id], nombre: previo.nombre, unidad: previo.unidad },
    }));
    setErrores((antes) => ({ ...antes, [id]: "" }));
    conmutar(setEditando, id, false);
  };

  const confirmarEdicion = (id: string) => {
    const { nombre, unidad } = valores[id];
    iniciar(async () => {
      const r = await editarTarea(id, nombre, unidad);
      if (r.error) {
        setErrores((antes) => ({ ...antes, [id]: r.error ?? "" }));
        return;
      }
      setConfirmados((antes) => ({ ...antes, [id]: { ...antes[id], nombre, unidad } }));
      setErrores((antes) => ({ ...antes, [id]: "" }));
      conmutar(setEditando, id, false);
    });
  };

  const quitar = async (f: FilaPlanilla) => {
    const si = await preguntar(
      `¿Sacar "${valores[f.id]?.nombre ?? f.nombre}" del cómputo?`,
      "Sacar del cómputo"
    );
    if (!si) return;
    iniciar(async () => {
      const r = await quitarItem(f.id);
      if (r.error) {
        setErrores((antes) => ({ ...antes, [f.id]: r.error ?? "" }));
        return;
      }
      router.refresh();
    });
  };

  const subtotal = (f: FilaPlanilla): Suma => {
    const cantidad = num(valores[f.id]?.cantidad ?? "");
    return {
      mat: cantidad * f.precioMateriales,
      mo: cantidad * f.precioManoObra,
      int: cantidad * f.precioIntegrado,
    };
  };

  const totalRubro = (r: RubroPlanilla) =>
    r.filas.reduce((acc, f) => sumar(acc, subtotal(f)), CERO);
  const totalObra = rubros.reduce((acc, r) => sumar(acc, totalRubro(r)), CERO);
  // Las columnas del integrado van en todos los rubros si alguno lo usa: cada
  // rubro es una tabla aparte, y con columnas distintas no quedaban alineadas
  // una abajo de la otra.
  const conIntegrado = rubros.some((r) => r.filas.some((f) => f.precioIntegrado > 0));
  const total = totalDe(totalObra);

  return (
    <form action={guardar}>
      {dialogo}
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="obra_id" value={obraId} />

      {avisoDeModelo && (
        <p style={avisoModelo} onClick={() => setAvisoDeModelo("")}>
          {avisoDeModelo}
        </p>
      )}

      <div style={barra}>
        <label style={campoMes}>
          <span style={ui.label}>Mes de los precios</span>
          <input
            type="month"
            name="mes_precios"
            defaultValue={mesPrecios}
            onChange={() => setCambios(true)}
            style={{ ...ui.input, width: "180px" }}
          />
        </label>

        {rubros.length > 1 && (
          <label style={campoMes}>
            <span style={ui.label}>Rubro</span>
            <select
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              style={{ ...ui.input, width: "260px" }}
            >
              <option value="">Todos ({rubros.length})</option>
              {rubros.map((r) => (
                <option key={r.rubroId} value={r.rubroId}>
                  {r.rubro} ({r.filas.length})
                </option>
              ))}
            </select>
          </label>
        )}

        <button type="submit" style={cambios ? ui.button : ui.secondaryButton}>
          {cambios ? "Guardar cantidades" : "Guardar"}
        </button>

        {/* El pedido al corralón: se tildan las tareas y sale UNA cotización
            con el desglose de todas sumado —el cemento de la mampostería y el
            del revoque son un renglón—. Con cantidades sin guardar no se
            puede: el pedido las lee de la base, y saldría con las viejas. */}
        <div style={cajaCotizar}>
          <span style={notaCotizar}>
            {cambios
              ? "Guardá las cantidades antes de pedir la cotización"
              : paraCotizar.size === 0
                ? "Tildá tareas para pedir una cotización con sus materiales"
                : paraCotizar.size === 1
                  ? "1 tarea elegida"
                  : `${paraCotizar.size} tareas elegidas`}
          </span>
          <button
            type="button"
            onClick={() =>
              router.push(
                `/obras/${slug}/presupuestos/computo/cotizar?items=${[...paraCotizar].join(",")}`
              )
            }
            disabled={paraCotizar.size === 0 || cambios}
            style={paraCotizar.size > 0 && !cambios ? ui.button : ui.secondaryButton}
          >
            Pedir cotización
          </button>
        </div>
      </div>

      {rubros.length === 0 && (
        <section style={ui.panel}>
          <p style={ui.vacio}>
            Tildá tareas en el catálogo de la izquierda para armar el cómputo.
          </p>
        </section>
      )}

      <div style={lista}>
        {rubros.map((r) => {
          const t = totalRubro(r);
          // La de "Cotizar", las tres de la tarea, las de precios, el total y las acciones.
          const columnas = 1 + 3 + 4 + (conIntegrado ? 2 : 0) + 2;

          // Escondido y no sacado: ver el filtro, arriba.
          const oculto = filtro !== "" && r.rubroId !== filtro;

          // Cada tarea bajo su subrubro, aunque se haya agregado después; las
          // sin subrubro, al final, bajo "Otras".
          const filas = porSubrubro(r.filas);

          return (
            <details
              key={r.rubroId}
              // Arrancan cerrados, como el resto de los acordeones de la app:
              // el cómputo entero desplegado es una pared de números y lo que
              // se viene a hacer es casi siempre un rubro. Se abre sólo el que
              // tiene la fila que llegó desplegada por enlace.
              open={r.filas.some((f) => f.id === abrirInicial) || undefined}
              style={oculto ? { ...panelRubro, display: "none" } : panelRubro}
            >
              <summary style={resumen}>
                <span style={tituloRubro}>{r.rubro}</span>
                <span style={totalResumen}>{formatMoney(totalDe(t))}</span>
              </summary>

              <div style={scroll}>
                <table style={{ ...tabla, minWidth: anchoMinimo(conIntegrado) }}>
                  {/* El primer subrubro, arriba del encabezado: es el título
                      de lo que viene, y los títulos de columna quedan pegados
                      a las filas que nombran. Va como `caption` porque un
                      `thead` tiene que ir antes del `tbody`, así que no hay
                      forma de meter una fila por encima. Los subrubros que
                      siguen cortan la tabla más abajo, como siempre. */}
                  {filas[0]?.subrubro && (
                    <caption style={subrubroArriba}>{filas[0].subrubro}</caption>
                  )}
                  {/* Anchos fijos: todas las tablas de rubros quedan con las
                      columnas en el mismo lugar. */}
                  <colgroup>
                    <col style={{ width: `${ANCHO_COTIZAR}px` }} />
                    <col />
                    <col style={{ width: `${ANCHO_UNIDAD}px` }} />
                    <col style={{ width: `${ANCHO_CANTIDAD}px` }} />
                    {/* Unitario más angosto que subtotal: uno lleva el precio
                        de un m² y el otro el de la obra entera. */}
                    {Array.from({ length: conIntegrado ? 6 : 4 }, (_, i) => (
                      <col
                        key={i}
                        style={{ width: `${i % 2 === 0 ? ANCHO_UNITARIO : ANCHO_SUBTOTAL}px` }}
                      />
                    ))}
                    <col style={{ width: `${ANCHO_TOTAL}px` }} />
                    <col style={{ width: `${ANCHO_ACCIONES}px` }} />
                  </colgroup>
                  <thead>
                    <tr>
                      {/* La casilla tiene que decir para qué es: suelta al
                          lado del nombre, nadie sabía qué pasaba al tildarla. */}
                      <th rowSpan={2} style={thCentro}>
                        Cotizar
                      </th>
                      <th rowSpan={2} style={thIzq}>
                        Tarea
                      </th>
                      <th rowSpan={2} style={thCentro}>
                        U
                      </th>
                      <th rowSpan={2} style={thCentro}>
                        Cantidad
                      </th>
                      <th colSpan={2} style={thGrupo}>
                        Materiales
                      </th>
                      <th colSpan={2} style={thGrupo}>
                        Mano de obra
                      </th>
                      {conIntegrado && (
                        <th colSpan={2} style={thGrupo}>
                          Integrado
                        </th>
                      )}
                      <th rowSpan={2} style={thDer}>
                        Total
                      </th>
                      <th rowSpan={2} style={thIzq} />
                    </tr>
                    <tr>
                      <th style={thSub}>Unitario</th>
                      <th style={thSub}>Subtotal</th>
                      <th style={thSub}>Unitario</th>
                      <th style={thSub}>Subtotal</th>
                      {conIntegrado && (
                        <>
                          <th style={thSub}>Unitario</th>
                          <th style={thSub}>Subtotal</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((f, i) => {
                      const v = valores[f.id] ?? editableDe(f);
                      const s = subtotal(f);
                      // El del primer grupo no va acá: sube arriba del
                      // encabezado, como título de la tabla (ver `caption`).
                      const nuevoSub = i > 0 ? tituloDeSubrubro(filas, i) : null;
                      const abierto = abiertos.has(f.id);
                      const midiendoEsta = midiendo.has(f.id);
                      const medida = f.elementosMedidos > 0;
                      const delPlano = f.elementosDelPlano > 0;
                      // Del plano y además a mano: puede estar contada dos veces.
                      const convive = delPlano && f.elementosMedidos > f.elementosDelPlano;

                      return (
                        <Fragment key={f.id}>
                          {nuevoSub && (
                            <tr>
                              <td colSpan={columnas} style={celdaSubrubro}>
                                {nuevoSub}
                              </td>
                            </tr>
                          )}
                          <tr style={num(v.cantidad) === 0 ? filaVacia : undefined}>
                            {/* Sólo las que tienen materiales en su desglose:
                                de una tarea de mano de obra sola no hay nada
                                que pedirle al corralón. */}
                            <td style={celdaCotizar}>
                              {f.renglones.some((x) => x.tipo === "Materiales") && (
                                <input
                                  type="checkbox"
                                  // Ya pedida: tildada y apagada. La casilla
                                  // dice "esto ya se mandó", no "esto va a ir".
                                  checked={Boolean(f.pedida) || paraCotizar.has(f.id)}
                                  disabled={Boolean(f.pedida)}
                                  onChange={(e) =>
                                    setParaCotizar((antes) => {
                                      const nuevo = new Set(antes);
                                      if (e.target.checked) nuevo.add(f.id);
                                      else nuevo.delete(f.id);
                                      return nuevo;
                                    })
                                  }
                                  title={
                                    f.pedida
                                      ? `Ya pedida en la cotización del ${formatDate(f.pedida.fecha)}. Se libera cuando el proveedor conteste.`
                                      : "Incluir en el pedido de cotización"
                                  }
                                  aria-label={
                                    f.pedida
                                      ? `${v.nombre} ya está pedida en una cotización`
                                      : `Incluir ${v.nombre} en el pedido de cotización`
                                  }
                                />
                              )}
                            </td>
                            {editando.has(f.id) ? (
                              <>
                                <td style={celdaNombre}>
                                  <div style={filaEdicion}>
                                    <input
                                      type="text"
                                      value={v.nombre}
                                      onChange={(e) => cambiar(f.id, "nombre", e.target.value)}
                                      onKeyDown={(e) => {
                                        // Enter confirma la fila, no manda la planilla.
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          confirmarEdicion(f.id);
                                        }
                                        if (e.key === "Escape") cancelarEdicion(f.id);
                                      }}
                                      style={inputNombre}
                                      autoFocus
                                    />
                                    <button
                                      type="button"
                                      onClick={() => confirmarEdicion(f.id)}
                                      disabled={ocupado}
                                      style={botonChico}
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => cancelarEdicion(f.id)}
                                      style={botonTexto}
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                </td>
                                <td style={celdaUnidad}>
                                  <SelectorUnidad
                                    value={v.unidad}
                                    onChange={(u) => cambiar(f.id, "unidad", u)}
                                    extras={unidadesUsadas}
                                    style={selectUnidad}
                                  />
                                </td>
                              </>
                            ) : (
                              <>
                                <td style={celdaNombre}>
                                  <span style={nombreFila}>
                                    {v.nombre}
                                    <button
                                      type="button"
                                      onClick={() => conmutar(setEditando, f.id, true)}
                                      style={botonLapiz}
                                      title="Editar nombre y unidad"
                                      aria-label={`Editar nombre y unidad de ${v.nombre}`}
                                    >
                                      ✎
                                    </button>
                                  </span>
                                </td>
                                <td style={celdaUnidad}>{v.unidad}</td>
                              </>
                            )}
                            <td style={celdaInput}>
                              {medida ? (
                                // Medida, la cantidad no se escribe: es la suma de
                                // sus elementos, y escribirla encima la haría mentir
                                // sobre una medición que sigue abajo. Se cambia
                                // midiendo, que es donde se puede ver por qué.
                                <button
                                  type="button"
                                  onClick={() => conmutar(setMidiendo, f.id)}
                                  style={cantidadMedida}
                                  title={
                                    convive
                                      ? "Tiene medición del plano y también a mano: puede estar contada dos veces"
                                      : delPlano
                                        ? "Viene del plano: se corrige en el dibujo de las plantas"
                                        : `Sale de ${f.elementosMedidos} elementos medidos`
                                  }
                                >
                                  {/* La marca a la izquierda y el número a la derecha,
                                      en el mismo borde que las cantidades a mano. */}
                                  <span style={lugarDeMarca}>
                                    {delPlano && <SignoDelPlano conAviso={convive} />}
                                  </span>
                                  <span>{v.cantidad || "0"}</span>
                                </button>
                              ) : (
                                <input
                                  type="number"
                                  name={`cantidad:${f.id}`}
                                  value={v.cantidad}
                                  min={0}
                                  step="any"
                                  placeholder="0"
                                  onChange={(e) => cambiar(f.id, "cantidad", e.target.value)}
                                  style={inputCantidad}
                                />
                              )}
                            </td>
                            <td style={celdaUnit}>{monto(f.precioMateriales)}</td>
                            <td style={celdaNumero}>{monto(s.mat)}</td>
                            <td style={celdaUnit}>{monto(f.precioManoObra)}</td>
                            <td style={celdaNumero}>{monto(s.mo)}</td>
                            {conIntegrado && (
                              <>
                                <td style={celdaUnit}>{monto(f.precioIntegrado)}</td>
                                <td style={celdaNumero}>{monto(s.int)}</td>
                              </>
                            )}
                            <td style={celdaTotal}>{formatMoney(totalDe(s))}</td>
                            <td style={celdaAcciones}>
                              <button
                                type="button"
                                onClick={() => conmutar(setMidiendo, f.id)}
                                style={medida ? botonDesglose : botonDesglosar}
                                aria-expanded={midiendoEsta}
                              >
                                {medida ? `Medición (${f.elementosMedidos})` : "Medir"}{" "}
                                {midiendoEsta ? "▴" : "▾"}
                              </button>
                              <button
                                type="button"
                                onClick={() => conmutar(setAbiertos, f.id)}
                                style={f.renglones.length > 0 ? botonDesglose : botonDesglosar}
                                aria-expanded={abierto}
                              >
                                {f.renglones.length > 0
                                  ? `Desglose (${f.renglones.length})`
                                  : "Desglosar"}{" "}
                                {abierto ? "▴" : "▾"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void quitar(f)}
                                disabled={ocupado}
                                style={botonTacho}
                                title="Sacar del cómputo"
                                aria-label={`Sacar ${v.nombre} del cómputo`}
                              >
                                🗑
                              </button>
                            </td>
                          </tr>
                          {errores[f.id] && (
                            <tr>
                              <td colSpan={columnas} style={celdaError}>
                                {errores[f.id]}
                              </td>
                            </tr>
                          )}
                          {midiendoEsta && (
                            <tr>
                              <td colSpan={columnas} style={celdaDesplegada}>
                                <div style={aLaVista}>
                                  <MedicionTarea
                                    itemId={f.id}
                                    enEl3D={
                                      f.tareaId
                                        ? `/obras/${slug}/plantas/3d?desde=computo&tarea=${f.tareaId}`
                                        : undefined
                                    }
                                    unidadTarea={v.unidad}
                                    cantidadTarea={num(v.cantidad)}
                                    leer={leerMedicion}
                                    guardar={guardarMedicion}
                                    alGuardar={(cantidad) => {
                                      // La planilla no se entera sola: su
                                      // estado se armó al abrirse y la
                                      // medición cambió la cantidad en el
                                      // servidor.
                                      const texto = String(cantidad);
                                      setValores((antes) => ({
                                        ...antes,
                                        [f.id]: { ...antes[f.id], cantidad: texto },
                                      }));
                                      setConfirmados((antes) => ({
                                        ...antes,
                                        [f.id]: { ...antes[f.id], cantidad: texto },
                                      }));
                                      conmutar(setMidiendo, f.id, false);
                                    }}
                                  />
                                </div>
                              </td>
                            </tr>
                          )}
                          {abierto && (
                            <tr>
                              <td colSpan={columnas} style={celdaDesplegada}>
                                <div style={aLaVista}>
                                  <DesgloseTarea
                                    itemId={f.id}
                                    unidadTarea={v.unidad}
                                    cantidadTarea={num(v.cantidad)}
                                    iniciales={f.renglones}
                                    unidadesUsadas={unidadesUsadas}
                                    materiales={materiales}
                                    rubroNombre={r.rubro}
                                    puedeSerModelo={f.tareaId !== null}
                                    delCatalogo={f.delCatalogo}
                                    guardar={guardarDesglose}
                                    alGuardar={(aviso) => {
                                      conmutar(setAbiertos, f.id, false);
                                      if (aviso) setAvisoDeModelo(aviso);
                                    }}
                                  />
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                    {/* Cada suma debajo de su columna de subtotal, y el
                        total del rubro, más grande, debajo de Total. */}
                    <tr style={filaPie}>
                      <td colSpan={4} style={celdaPie}>
                        Total {r.rubro}
                      </td>
                      <td style={celdaPie} />
                      <td style={celdaPieNumero}>{monto(t.mat)}</td>
                      <td style={celdaPie} />
                      <td style={celdaPieNumero}>{monto(t.mo)}</td>
                      {conIntegrado && (
                        <>
                          <td style={celdaPie} />
                          <td style={celdaPieNumero}>{monto(t.int)}</td>
                        </>
                      )}
                      <td style={celdaPieTotal}>{formatMoney(totalDe(t))}</td>
                      <td style={celdaPie} />
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </div>

      {rubros.length > 0 && (
        <section style={resumenFinal}>
          <span style={lineaFinal}>Materiales {formatMoney(totalObra.mat)}</span>
          <span style={lineaFinal}>Mano de obra {formatMoney(totalObra.mo)}</span>
          {totalObra.int > 0 && (
            <span style={lineaFinal}>Integrado {formatMoney(totalObra.int)}</span>
          )}
          <strong style={totalFinal}>Total estimado {formatMoney(total)}</strong>
          {superficie && superficie > 0 ? (
            <span style={lineaFinal}>{formatMoney(total / superficie)} por m²</span>
          ) : null}
        </section>
      )}

      {cambios && (
        <div style={{ ...barra, justifyContent: "flex-end", marginTop: "20px" }}>
          <button type="submit" style={ui.button}>
            Guardar cantidades
          </button>
        </div>
      )}
    </form>
  );
}

/** Un guion en vez de $ 0,00 donde la tarea no lleva ese tipo. */
function monto(valor: number) {
  return valor > 0 ? formatMoney(valor) : "—";
}

const barra = {
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  gap: "24px",
  flexWrap: "wrap" as const,
  marginBottom: "20px",
};

const campoMes = {
  display: "grid",
  gap: "8px",
};

// El pedido de cotización, al final de la barra: la cuenta de lo tildado
// arriba del botón, que es lo que se mira antes de apretarlo.
const cajaCotizar = {
  display: "grid",
  gap: "8px",
  justifyItems: "end" as const,
  // Cuando la barra parte el renglón, esto queda solo abajo: pegado a la
  // derecha cae justo debajo de "Guardar", y no suelto en el medio.
  marginLeft: "auto",
};

const notaCotizar = {
  fontSize: "12px",
  color: "#6b7280",
};

const lista = {
  display: "grid",
  gap: "16px",
};

// `minWidth: 0` porque es un item de grilla: sin eso se estira al ancho de la
// tabla y la página entera gana scroll horizontal, en vez de la tabla sola.
const panelRubro = {
  ...ui.panel,
  minWidth: 0,
  padding: "20px 22px",
};

const resumen = {
  cursor: "pointer",
};

const tituloRubro = {
  fontSize: "18px",
  fontWeight: 400,
  marginRight: "14px",
};

const totalResumen = {
  fontSize: "15px",
  fontWeight: 600,
};

const scroll = {
  overflowX: "auto" as const,
  marginTop: "12px",
  // Lo que se despliega adentro de una fila mide su ancho contra esto y no
  // contra la tabla, que es mucho más ancha que la pantalla. Ver `aLaVista`.
  containerType: "inline-size" as const,
};

// Los anchos de la planilla, en un solo lugar porque el mínimo de la tabla
// es su suma y las dos cosas tienen que moverse juntas.
//
// Con `table-layout: fixed`, si la suma de las fijas se pasa del mínimo, la
// que paga es la única sin ancho —la del nombre—, que se aplastaba a unas
// letras por renglón apenas aparecían las columnas de Integrado. Y si el
// mínimo se pasa del ancho de la pantalla, aparece el desplazador: por eso
// esto entra justo en lo que da un monitor con la página a lo ancho, y no
// un píxel más.
const ANCHO_COTIZAR = 72;
const ANCHO_TAREA = 220;
const ANCHO_UNIDAD = 40;
const ANCHO_CANTIDAD = 108;
const ANCHO_UNITARIO = 100;
const ANCHO_SUBTOTAL = 128;
const ANCHO_TOTAL = 150;
// Las dos botoneras (118 cada una), el tacho y los aires entre ellos.
const ANCHO_BOTON_FILA = 118;
const ANCHO_ACCIONES = 292;

const anchoMinimo = (conIntegrado: boolean) =>
  `${
    ANCHO_COTIZAR +
    ANCHO_TAREA +
    ANCHO_UNIDAD +
    ANCHO_CANTIDAD +
    (conIntegrado ? 3 : 2) * (ANCHO_UNITARIO + ANCHO_SUBTOTAL) +
    ANCHO_TOTAL +
    ANCHO_ACCIONES
  }px`;

const tabla = {
  ...ui.table,
  tableLayout: "fixed" as const,
};

// Los títulos con el mismo relleno lateral que las celdas, y alineados igual
// que lo que tienen abajo: los campos que se escriben y los unitarios,
// centrados; los subtotales y el total, a la derecha.
const thIzq = {
  ...ui.th,
  padding: "10px 8px",
  verticalAlign: "bottom" as const,
};

const thCentro = {
  ...thIzq,
  textAlign: "center" as const,
};

const thDer = {
  ...thIzq,
  textAlign: "right" as const,
};

// El grupo ("Materiales") va centrado sobre sus dos columnas, con una raya
// debajo que lo ata a ellas.
const thGrupo = {
  ...thCentro,
  borderBottom: "1px solid #D9DDE3",
  paddingBottom: "6px",
};

const thSub = {
  ...thIzq,
  fontSize: "10px",
  color: "#4A525D",
  textAlign: "center" as const,
  paddingTop: "6px",
};

const celda = {
  borderBottom: "1px solid #EDEFF2",
  padding: "6px 8px",
  fontSize: "14px",
  color: "#2E343C",
};

const celdaCotizar = {
  ...celda,
  textAlign: "center" as const,
};

const celdaNombre = {
  ...celda,
  minWidth: "220px",
};

const celdaUnidad = {
  ...celda,
  color: "#5B6470",
  whiteSpace: "nowrap" as const,
  textAlign: "center" as const,
};

const celdaInput = {
  ...celda,
  padding: "4px 8px",
  textAlign: "center" as const,
};

const celdaUnit = {
  ...celda,
  textAlign: "center" as const,
  whiteSpace: "nowrap" as const,
  color: "#5B6470",
};

const celdaNumero = {
  ...celda,
  textAlign: "right" as const,
  whiteSpace: "nowrap" as const,
  color: "#4A525D",
};

const celdaTotal = {
  ...celdaNumero,
  color: "#1C2026",
  fontWeight: 600,
};

const celdaAcciones = {
  ...celda,
  whiteSpace: "nowrap" as const,
  textAlign: "right" as const,
};

// El mismo aspecto que la banda de subrubro de más abajo, sin el borde ni el
// aire de arriba: acá no corta nada, abre.
const subrubroArriba = {
  captionSide: "top" as const,
  textAlign: "left" as const,
  padding: "6px 8px",
  fontSize: "11px",
  fontWeight: 600,
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
  color: "#5B6470",
};

const celdaSubrubro = {
  ...celda,
  fontSize: "11px",
  fontWeight: 600,
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
  color: "#5B6470",
  paddingTop: "14px",
};

const celdaDesplegada = {
  padding: "0 8px",
};

/**
 * Lo que se despliega dentro de una fila, del ancho de lo que se ve.
 *
 * La planilla es más ancha que la pantalla y scrollea de costado. Un panel
 * metido en una de sus filas heredaba ese ancho: la medición medía 1420 px
 * adentro de una ventana de 700 y sus últimas columnas quedaban fuera de la
 * vista, cortadas, sin barra propia para llegar a ellas. Había que arrastrar
 * la planilla entera hasta el final, y ahí ya no se veía de qué tarea era.
 *
 * Con `100cqw` el panel mide lo que mide la parte visible de la planilla, y
 * `sticky` lo deja quieto ahí aunque la tabla de atrás se corra. Scrollea por
 * su cuenta, que es lo que uno espera de una tabla adentro de otra.
 *
 * Si el navegador no entendiera `cqw`, el ancho queda en automático y se
 * vuelve a lo de antes: se ve todo, hay que scrollear más.
 */
const aLaVista = {
  position: "sticky" as const,
  left: 0,
  width: "100cqw",
  boxSizing: "border-box" as const,
};

const celdaError = {
  padding: "0 8px 8px",
  color: ui.ROJO,
  fontSize: "12px",
};

const celdaPie = {
  padding: "12px 8px",
  fontSize: "13px",
  fontWeight: 600,
  color: "#1C2026",
};

const celdaPieNumero = {
  ...celdaPie,
  textAlign: "right" as const,
  whiteSpace: "nowrap" as const,
};

const celdaPieTotal = {
  ...celdaPieNumero,
  fontSize: "15px",
  fontWeight: 700,
};

const filaPie = {
  background: "#F7F8F9",
  borderTop: "2px solid #D9DDE2",
};

// Una tarea tildada sin cantidad no suma nada: va apagada, para que salte a la
// vista lo que falta computar.
const filaVacia = {
  background: "#F7F8F9",
};

const inputCantidad = {
  ...ui.input,
  padding: "7px 10px",
  textAlign: "right" as const,
  width: "96px",
};

const inputTexto = {
  width: "100%",
  boxSizing: "border-box" as const,
  border: "1px solid #D9DDE3",
  borderRadius: "8px",
  background: "#ffffff",
  padding: "6px 8px",
  fontSize: "14px",
  fontFamily: "Arial, Helvetica, sans-serif",
  color: "#1C2026",
};

const inputNombre = {
  ...inputTexto,
  minWidth: "200px",
};

const selectUnidad = {
  ...inputTexto,
  width: "auto",
  minWidth: "90px",
};

const nombreFila = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
};

const filaEdicion = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
};

const botonLapiz = {
  background: "none",
  border: "none",
  cursor: "pointer",
  color: "#8B939E",
  fontSize: "14px",
  padding: "2px 4px",
  lineHeight: 1,
};

const botonChico = {
  ...ui.button,
  padding: "7px 12px",
  fontSize: "13px",
};

const botonTexto = {
  background: "none",
  border: "none",
  color: "#5B6470",
  fontSize: "13px",
  textDecoration: "underline",
  cursor: "pointer",
  whiteSpace: "nowrap" as const,
};

// Con la misma forma que "Confirmar", para que se lea como un botón que abre
// algo. Negro cuando la tarea ya tiene desglose; con borde cuando todavía no.
// Ancho fijo: con o sin cantidad entre paréntesis, los botones de todas las
// filas quedan en la misma columna.
const botonDesglose = {
  ...ui.button,
  padding: "7px 10px",
  fontSize: "13px",
  width: `${ANCHO_BOTON_FILA}px`,
  boxSizing: "border-box" as const,
  textAlign: "center" as const,
  marginLeft: "6px",
};

const botonDesglosar = {
  ...ui.secondaryButton,
  padding: "7px 10px",
  fontSize: "13px",
  width: `${ANCHO_BOTON_FILA}px`,
  boxSizing: "border-box" as const,
  textAlign: "center" as const,
  marginLeft: "6px",
};

const botonTacho = {
  background: "none",
  border: "none",
  cursor: "pointer",
  fontSize: "15px",
  padding: "4px 6px",
  marginLeft: "4px",
  opacity: 0.6,
};

const resumenFinal = {
  ...ui.panelConMargen,
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "flex-end",
  gap: "6px",
  background: "#1C2026",
  color: "#ffffff",
};

const lineaFinal = {
  fontSize: "15px",
  color: "#D9DDE3",
};

const totalFinal = {
  fontSize: "22px",
  fontWeight: 600,
  marginTop: "4px",
};

// La cantidad de una tarea medida: se ve como el número que es, no como un
// campo, y clickearla abre la medición de la que sale.
const avisoModelo = {
  fontSize: "13px",
  color: "#8a5a00",
  background: "#fff4d6",
  borderRadius: "6px",
  padding: "10px 14px",
  margin: "0 0 14px",
};

const cantidadMedida = {
  ...inputCantidad,
  background: "#F3F4F6",
  borderStyle: "dashed" as const,
  color: "#1C2026",
  cursor: "pointer",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  whiteSpace: "nowrap" as const,
};

const lugarDeMarca = {
  display: "inline-flex",
  width: "14px",
};
