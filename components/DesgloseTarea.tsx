"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import InputMonto from "@/components/InputMonto";
import {
  cantidadDesdeConsumo,
  consumoDesdeCantidad,
  envaseDelRenglon,
  mismaUnidad,
  unidadesDeConsumo,
  type Envase,
} from "@/lib/consumo";
import SelectorMaterial, { type MaterialOpcion } from "@/components/SelectorMaterial";
import * as ui from "@/components/ui";
import SelectorUnidad from "@/components/SelectorUnidad";
import { formatMoney } from "@/lib/format";

export type TipoRenglon = "Materiales" | "Mano de obra" | "Integrado";

export type CotizacionDelRenglon = {
  estado: string;
  /** Lo cotizado para la obra entera, no por unidad. */
  monto: number;
  proveedor: string | null;
};

export type RenglonInicial = {
  tipo: TipoRenglon;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precio: number;
  materialId: string | null;
  /** El consumo enunciado (18, de 18 kg por m²), si se cargó así. */
  consumo: number | null;
  consumoUnidad: string | null;
  presupuestoId: string | null;
  usarCotizado: boolean;
  cotizacion: CotizacionDelRenglon | null;
};

type Renglon = {
  /** Sólo para React: los renglones nuevos no tienen id de la base. */
  clave: string;
  tipo: TipoRenglon;
  descripcion: string;
  unidad: string;
  cantidad: string;
  precio: string;
  /** El material del catálogo, cuando el renglón es uno. */
  materialId: string | null;
  /**
   * El consumo enunciado y su unidad: 18 y "kg", de 18 kg por m². Mientras
   * estén puestos, `cantidad` es el resultado de dividirlos por lo que trae
   * el envase, y se mantiene al día en cada tecla: todo lo demás —subtotales,
   * cotizaciones, lo que se guarda— sigue leyendo la cantidad y nada más.
   */
  consumo: string;
  consumoUnidad: string;
  /** Sólo para la pantalla: si la subtarea se escribe en vez de elegirse. */
  aMano: boolean;
  presupuestoId: string | null;
  /** La casilla "Cotización". */
  cotizar: boolean;
  usarCotizado: boolean;
  cotizacion: CotizacionDelRenglon | null;
};

export type GuardarDesglose = (
  itemId: string,
  renglones: {
    tipo: string;
    descripcion: string;
    unidad: string;
    cantidad: number;
    precio: number;
    materialId: string | null;
    consumo: number | null;
    consumoUnidad: string | null;
    presupuestoId: string | null;
    cotizar: boolean;
    usarCotizado: boolean;
  }[],
  comoModelo: boolean
) => Promise<{ error?: string; aviso?: string }>;

const TIPOS: TipoRenglon[] = ["Materiales", "Mano de obra", "Integrado"];

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const cantidadAR = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 4 });

/** La misma unidad, escrita "m2" o "m²". */
const igualALaTarea = (unidad: string, deLaTarea: string) => {
  const limpiar = (u: string) => u.trim().toLowerCase().replace(/\s/g, "").replace("²", "2").replace("³", "3");
  return limpiar(unidad) !== "" && limpiar(unidad) === limpiar(deLaTarea);
};

/** Los decimales que la base guarda de una cantidad: más no se escriben. */
const cuatroDecimales = (n: number) => Math.round(n * 10000) / 10000;

/** Ya tiene proveedor y precio: no es un pedido ni se descartó. */
const conPrecio = (c: CotizacionDelRenglon | null): c is CotizacionDelRenglon =>
  Boolean(c && (c.estado === "Pendiente" || c.estado === "Aprobado"));

let siguiente = 0;
const nuevaClave = () => `n${siguiente++}`;

/**
 * El análisis de una tarea, desplegado dentro de su fila de la planilla.
 *
 * Los renglones van **por unidad de la tarea** —15 ladrillos por m² de muro—
 * y la última columna los multiplica por la cantidad computada, para ver lo
 * que suma en la obra. Así el análisis se arma una vez y sirve aunque
 * cambien los m².
 *
 * No es un formulario: vive adentro del de la planilla y se guarda solo, con
 * su botón, sin mandar las cantidades que se estén cargando en otras filas.
 *
 * Con `modelo` es **la composición de la tarea en el catálogo**: lo mismo,
 * por una unidad, sin obra. No hay "en la obra" ni cotizaciones, que son de
 * cada obra.
 */
export default function DesgloseTarea({
  itemId,
  unidadTarea,
  cantidadTarea,
  iniciales,
  puedeSerModelo,
  guardar,
  alGuardar,
  unidadesUsadas = [],
  materiales = [],
  rubroNombre = "",
  modelo = false,
  delCatalogo = null,
}: {
  /** Si es la composición del catálogo y no el desglose de una obra. */
  modelo?: boolean;
  /**
   * La composición del catálogo, cuando el desglose de esta obra es distinto:
   * se avisa y se ofrece traerla. Null si son iguales o la tarea es propia.
   */
  delCatalogo?: RenglonInicial[] | null;
  /** El catálogo, para atar un renglón de materiales a su ficha. */
  materiales?: MaterialOpcion[];
  /** El rubro de la tarea: el selector lo abre primero. */
  rubroNombre?: string;
  /** Las unidades ya usadas en la obra, para ofrecer las agregadas a mano. */
  unidadesUsadas?: string[];
  itemId: string;
  unidadTarea: string;
  cantidadTarea: number;
  iniciales: RenglonInicial[];
  /** Si la tarea viene del catálogo: sólo entonces tiene un modelo que pisar. */
  puedeSerModelo: boolean;
  guardar: GuardarDesglose;
  /** Para cerrar el desplegable cuando se guardó bien, con lo que hay que avisar. */
  alGuardar?: (aviso?: string) => void;
}) {
  const router = useRouter();
  const comoRenglones = (lista: RenglonInicial[]): Renglon[] =>
    lista.map((r) => ({
      clave: nuevaClave(),
      tipo: r.tipo,
      descripcion: r.descripcion,
      unidad: r.unidad,
      cantidad: String(r.cantidad),
      precio: String(r.precio),
      materialId: r.materialId,
      consumo: r.consumo === null ? "" : String(r.consumo),
      consumoUnidad: r.consumoUnidad ?? "",
      // Lo que ya estaba escrito y no apunta al catálogo arranca a mano: si no,
      // se vería "Elegí el material" encima de un renglón que ya tiene nombre.
      aMano: r.materialId === null,
      presupuestoId: r.presupuestoId,
      cotizar: r.presupuestoId !== null,
      usarCotizado: r.usarCotizado,
      cotizacion: r.cotizacion,
    }));
  const [renglones, setRenglones] = useState<Renglon[]>(() => comoRenglones(iniciales));
  /** Si ya se trajo la composición del catálogo: el aviso no tiene más que decir. */
  const [traida, setTraida] = useState(false);
  const [comoModelo, setComoModelo] = useState(false);
  const [error, setError] = useState("");
  const [guardando, iniciar] = useTransition();

  const aplicar = (clave: string, cambios: Partial<Renglon>) =>
    setRenglones((antes) =>
      antes.map((r) => (r.clave === clave ? { ...r, ...cambios } : r))
    );

  const cambiar = (clave: string, campo: keyof Renglon, valor: string | boolean) =>
    aplicar(clave, { [campo]: valor } as Partial<Renglon>);

  // En la unidad de la tarea —m² de mano de obra en una tarea de m²— va una
  // por cada una: se carga sólo el precio y se multiplica por lo computado.
  const cambiarUnidad = (clave: string, unidad: string) =>
    aplicar(
      clave,
      igualALaTarea(unidad, unidadTarea) ? { unidad, cantidad: "1", consumo: "", consumoUnidad: "" } : { unidad }
    );

  // Una sola forma de agregar: el tipo se elige en la fila, como cualquier
  // otro dato de la subtarea.
  const agregar = () =>
    setRenglones((antes) => [
      ...antes,
      {
        clave: nuevaClave(),
        tipo: "Materiales",
        descripcion: "",
        unidad: "un",
        cantidad: "",
        precio: "",
        materialId: null,
        consumo: "",
        consumoUnidad: "",
        aMano: false,
        presupuestoId: null,
        cotizar: false,
        usarCotizado: false,
        cotizacion: null,
      },
    ]);

  const quitar = (clave: string) =>
    setRenglones((antes) => antes.filter((r) => r.clave !== clave));

  // Atar un renglón al catálogo le pone también el nombre y la unidad del
  // material: que los dos digan lo mismo es el punto de atarlo, y es lo que
  // deja que el listado de materiales sume el mismo ladrillo una sola vez.
  const elegirMaterial = (clave: string, id: string) => {
    const m = materiales.find((x) => x.id === id);
    if (!m) return;
    setRenglones((antes) =>
      antes.map((r) =>
        r.clave === clave
          ? {
              ...r,
              materialId: m.id,
              descripcion: m.nombre,
              unidad: m.unidad,
              // Otro material es otro envase: un consumo en kg de la bolsa
              // anterior no quiere decir nada acá.
              consumo: "",
              consumoUnidad: "",
            }
          : r
      )
    );
  };

// Pasar a mano suelta el material y deja el nombre puesto: no todo lo que
  // entra en un desglose merece una ficha en el catálogo. Volver al catálogo
  // no borra nada; lo que se escribió se pisa recién al elegir un material.
  const alternarModo = (clave: string) =>
    setRenglones((antes) =>
      antes.map((r) =>
        r.clave === clave
          ? { ...r, aMano: !r.aMano, materialId: null, consumo: "", consumoUnidad: "" }
          : r
      )
    );

  // El envase que se le puede aplicar a un renglón, buscado en el catálogo.
  // Sin material —o con la unidad del renglón cambiada a otra cosa— no hay
  // envase, y la celda de cantidad es la de siempre.
  const envaseDe = (r: Renglon): Envase | null => {
    const m = r.materialId ? materiales.find((x) => x.id === r.materialId) : undefined;
    return envaseDelRenglon(
      r.unidad,
      m
        ? {
            unidad: m.unidad,
            contenido: m.contenido ?? null,
            contenidoUnidad: m.contenidoUnidad ?? null,
          }
        : null
    );
  };

  // Lo que se guarda del consumo. Sólo cuenta si hay envase y la unidad
  // elegida no es la del renglón: si es la misma, el número de la celda es la
  // cantidad a secas y no hay nada que explicar.
  const declarado = (r: Renglon) => {
    const envase = envaseDe(r);
    const unidades = envase ? unidadesDeConsumo(envase) : [];
    const elegida = unidades.find((u) => mismaUnidad(u, r.consumoUnidad));
    return unidades.length > 1 && elegida && !mismaUnidad(elegida, r.unidad)
      ? { consumo: num(r.consumo), consumoUnidad: elegida }
      : { consumo: null, consumoUnidad: null };
  };

  // Las cotizaciones ya no se piden renglón por renglón: el pedido sale de la
  // tabla del cómputo, que tilda las tareas y manda el desglose de todas
  // unificado en una sola cotización —el corralón quiere una lista, no cinco
  // pedidos sueltos—. La columna queda para lo que se pidió así antes: el
  // pedido sigue a la vista y se puede seguir eligiendo con qué precio se
  // queda el cómputo. Lo que ya no hay es cómo pedir uno nuevo desde acá.
  const hayCotizaciones = renglones.some((r) => r.presupuestoId !== null);
  /** En una obra con algo computado, la cantidad se escribe para la obra
   *  entera; en el catálogo, o sin nada computado, por unidad. */
  const enLaObra = !modelo && cantidadTarea > 0;

  const computado = (r: Renglon) => num(r.cantidad) * num(r.precio);
  // Lo que suma por unidad de la tarea. Si se eligió lo cotizado, la
  // cotización es por la obra entera y se reparte en la cantidad computada.
  const usaCotizado = (r: Renglon) =>
    r.cotizar && r.usarCotizado && conPrecio(r.cotizacion) && cantidadTarea > 0;
  const subtotal = (r: Renglon) =>
    usaCotizado(r) ? r.cotizacion!.monto / cantidadTarea : computado(r);
  const porTipo = (tipo: TipoRenglon) =>
    renglones.filter((r) => r.tipo === tipo).reduce((a, r) => a + subtotal(r), 0);
  const porUnidad = renglones.reduce((a, r) => a + subtotal(r), 0);

  const enviar = () =>
    iniciar(async () => {
      const r = await guardar(
        itemId,
        renglones.map((x) => ({
          tipo: x.tipo,
          descripcion: x.descripcion,
          unidad: x.unidad,
          cantidad: num(x.cantidad),
          precio: num(x.precio),
          materialId: x.materialId,
          ...declarado(x),
          presupuestoId: x.presupuestoId,
          cotizar: x.cotizar,
          usarCotizado: x.usarCotizado,
        })),
        comoModelo
      );
      if (r.error) {
        setError(r.error);
        return;
      }
      setError("");
      router.refresh();
      alGuardar?.(r.aviso);
    });

  return (
    <div style={caja}>
      <div style={resumen}>
        {TIPOS.map((t) => (
          <span key={t} style={dato}>
            <span style={ui.label}>
              {t} por {unidadTarea}
            </span>
            <strong>{formatMoney(porTipo(t))}</strong>
          </span>
        ))}
        <span style={dato}>
          <span style={ui.label}>Total por {unidadTarea}</span>
          <strong>{formatMoney(porUnidad)}</strong>
        </span>
        {!modelo && (
          <span style={dato}>
            <span style={ui.label}>
              En la obra ({cantidadTarea.toLocaleString("es-AR")} {unidadTarea})
            </span>
            <strong>{formatMoney(porUnidad * cantidadTarea)}</strong>
          </span>
        )}
      </div>

      {/* El catálogo dice otra cosa: puede ser un ajuste de esta obra, que
          está bien, o una composición que se corrigió después. Se avisa y se
          ofrece; traerla no guarda, hay que revisarla y guardar. */}
      {delCatalogo && !traida && (
        <p style={avisoCatalogo}>
          Distinto del catálogo.{" "}
          <button
            type="button"
            onClick={() => {
              setRenglones(comoRenglones(delCatalogo));
              setTraida(true);
            }}
            style={botonTraer}
          >
            Traer la del catálogo
          </button>
        </p>
      )}
      {traida && (
        <p style={avisoCatalogo}>Composición del catálogo cargada, sin guardar.</p>
      )}

      {renglones.length === 0 ? (
        <p style={vacio}>Sin desglose: la tarea no suma nada todavía.</p>
      ) : (
        <div style={scroll}>
          <table style={tabla}>
            <thead>
              <tr>
                <th style={thIzq}>Tipo</th>
                <th style={thIzq}>Subtarea</th>
                <th style={thCentro}>Unidad</th>
                <th style={thCentro}>{enLaObra ? "Cant. en la obra" : `Cant. por ${unidadTarea}`}</th>
                <th style={thCentro}>Precio unit.</th>
                <th style={thDer}>Por {unidadTarea}</th>
                {!modelo && <th style={thDer}>En la obra</th>}
                {!modelo && hayCotizaciones && <th style={thIzq}>Cotización</th>}
                <th style={thIzq} />
              </tr>
            </thead>
            <tbody>
              {renglones.map((r) => (
                <tr key={r.clave}>
                  <td style={celda}>
                    <select
                      value={r.tipo}
                      onChange={(e) => cambiar(r.clave, "tipo", e.target.value)}
                      style={{ ...inputBase, width: "140px", textAlign: "left" }}
                    >
                      {TIPOS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td style={celda}>
                    {r.tipo === "Materiales" && materiales.length > 0 ? (
                      // Un solo control, del alto de los demás: o se elige del
                      // catálogo o se escribe, y el botón de al lado cambia de
                      // uno a otro. Apilar los dos hacía la fila el doble de
                      // alta que las vecinas y se leía peor.
                      <div style={celdaMaterial}>
                        <div style={{ flex: 1, minWidth: "180px" }}>
                          {r.aMano ? (
                            <input
                              type="text"
                              value={r.descripcion}
                              onChange={(e) =>
                                cambiar(r.clave, "descripcion", e.target.value)
                              }
                              placeholder={ejemplo(r.tipo)}
                              style={{ ...inputBase, textAlign: "left", width: "100%" }}
                            />
                          ) : (
                            <SelectorMaterial
                              name={`material_${r.clave}`}
                              materiales={materiales}
                              rubroNombre={rubroNombre}
                              value={r.materialId ?? ""}
                              onChange={(id) => elegirMaterial(r.clave, id)}
                            />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => alternarModo(r.clave)}
                          style={botonModo}
                          title={
                            r.aMano
                              ? "Elegirlo del catálogo de materiales"
                              : "Escribirlo a mano"
                          }
                          aria-label={
                            r.aMano
                              ? "Elegirlo del catálogo de materiales"
                              : "Escribirlo a mano"
                          }
                        >
                          {r.aMano ? "⌕" : "✎"}
                        </button>
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={r.descripcion}
                        onChange={(e) => cambiar(r.clave, "descripcion", e.target.value)}
                        placeholder={ejemplo(r.tipo)}
                        style={{ ...inputBase, textAlign: "left", minWidth: "220px" }}
                      />
                    )}
                  </td>
                  <td style={celdaCentro}>
                    <SelectorUnidad
                      value={r.unidad}
                      onChange={(u) => cambiarUnidad(r.clave, u)}
                      extras={[...unidadesUsadas, ...renglones.map((x) => x.unidad)]}
                      corto
                      style={{ ...inputBase, width: "100px", textAlign: "left" }}
                    />
                  </td>
                  <td style={celdaCentro}>
                    <CeldaCantidad
                      renglon={r}
                      envase={envaseDe(r)}
                      factor={enLaObra ? cantidadTarea : 1}
                      aplicar={(cambios) => aplicar(r.clave, cambios)}
                    />
                  </td>
                  <td style={celdaCentro}>
                    <InputMonto
                      value={r.precio}
                      onChange={(x) => cambiar(r.clave, "precio", x)}
                      style={{ ...inputBase, width: "130px" }}
                    />
                  </td>
                  <td style={celdaNumero}>{formatMoney(subtotal(r))}</td>
                  {!modelo && (
                    <td style={celdaTotal}>
                      {formatMoney(subtotal(r) * cantidadTarea)}
                      {usaCotizado(r) && <span style={marcaCotizado}>cotizado</span>}
                    </td>
                  )}
                  {!modelo && hayCotizaciones && (
                    <td style={celda}>
                      <CeldaCotizacion
                        renglon={r}
                        computadoEnObra={computado(r) * cantidadTarea}
                        alElegir={(v) => cambiar(r.clave, "usarCotizado", v)}
                      />
                    </td>
                  )}
                  <td style={celda}>
                    <button
                      type="button"
                      onClick={() => quitar(r.clave)}
                      style={botonQuitar}
                      aria-label="Quitar renglón"
                      title="Quitar renglón"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={pie}>
        <div style={agregarFila}>
          <button type="button" onClick={agregar} style={botonAgregar}>
            + Agregar subtarea
          </button>
        </div>

        <div style={guardarFila}>
          {/* Para que el próximo revoque no arranque de la referencia de
              Cifras sino de cal, cemento y arena. Apagado por defecto: un
              ajuste de esta obra no tiene por qué ser el de todas. */}
          {puedeSerModelo && !modelo && (
            <label style={casillaModelo}>
              <input
                type="checkbox"
                checked={comoModelo}
                onChange={(e) => setComoModelo(e.target.checked)}
              />
              Usar también como modelo para otras obras
            </label>
          )}
          <button type="button" onClick={enviar} disabled={guardando} style={botonGuardar}>
            {guardando ? "Guardando…" : modelo ? "Guardar composición" : "Guardar desglose"}
          </button>
        </div>
      </div>

      {error && <p style={textoError}>{error}</p>}
    </div>
  );
}

/**
 * El pedido que este renglón tiene enlazado y, cuando ya llegó cotizado, la
 * elección entre lo computado y lo cotizado.
 *
 * Sólo aparece en renglones que ya tenían pedido: se pedía uno por renglón y
 * ahora el pedido sale de la tabla del cómputo, con varias tareas en una sola
 * cotización. Por eso acá no hay con qué pedir: lo que hay se mira y se elige.
 */
function CeldaCotizacion({
  renglon: r,
  computadoEnObra,
  alElegir,
}: {
  renglon: Renglon;
  computadoEnObra: number;
  alElegir: (v: boolean) => void;
}) {
  const c = r.cotizacion;
  const vinculada = r.presupuestoId !== null;

  let estado: React.ReactNode = null;
  if (vinculada && c?.estado === "A cotizar") {
    estado = <span style={etiquetaPedido}>A cotizar</span>;
  } else if (vinculada && c?.estado === "Descartado") {
    estado = <span style={notaCotizacion}>Descartada</span>;
  }

  return (
    <div style={celdaCotizacionCaja}>
      {estado && <div style={casillaCotizar}>{estado}</div>}

      {vinculada && conPrecio(c) && (
        // Lo cotizado al lado de lo computado, y se elige con cuál se queda
        // el cómputo. Un clic en el que no está elegido lo cambia.
        <div style={eleccion} role="radiogroup" aria-label="Precio que usa el cómputo">
          <button
            type="button"
            role="radio"
            aria-checked={!r.usarCotizado}
            onClick={() => alElegir(false)}
            style={!r.usarCotizado ? opcionElegida : opcion}
          >
            Computado {formatMoney(computadoEnObra)}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={r.usarCotizado}
            onClick={() => alElegir(true)}
            style={r.usarCotizado ? opcionElegida : opcion}
            title={c.proveedor ?? undefined}
          >
            Cotizado {formatMoney(c.monto)}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * El número que entra por unidad de la tarea.
 *
 * Cuando el renglón apunta a un material que declara su envase hay dos formas
 * de decir lo mismo, y la celda deja elegir con qué unidad se carga: **0,6
 * bolsa** o **18 kg**. En kg se guarda el 18 y la cantidad en bolsas se
 * deriva: acá para mostrarla, y otra vez en el servidor, que es el que decide.
 * Así el renglón se puede verificar contra la ficha del producto —que habla en
 * kg— y el día que la bolsa pase a 25 kg se rehace solo.
 *
 * Sin envase que aplicar es el campo de cantidad de siempre.
 */
function CeldaCantidad({
  renglon: r,
  envase,
  factor,
  aplicar,
}: {
  renglon: Renglon;
  envase: Envase | null;
  /** Por cuánto se multiplica lo guardado para mostrarlo: lo computado, si la
   *  cantidad se escribe para la obra entera; 1 si es por unidad. */
  factor: number;
  aplicar: (cambios: Partial<Renglon>) => void;
}) {
  const unidades = envase ? unidadesDeConsumo(envase) : [];

  if (!envase || unidades.length < 2) {
    return (
      <NumeroEscalado
        valor={r.cantidad}
        factor={factor}
        alCambiar={(cantidad) => aplicar({ cantidad, consumo: "", consumoUnidad: "" })}
        style={{ ...inputBase, width: "100px" }}
      />
    );
  }

  const elegida = unidades.find((u) => mismaUnidad(u, r.consumoUnidad)) ?? r.unidad;
  const enConsumo = !mismaUnidad(elegida, r.unidad);
  const derivada = enConsumo ? cantidadDesdeConsumo(num(r.consumo), elegida, envase) : null;

  // En kg se guarda el 18 y la cantidad derivada queda al día en cada tecla:
  // el subtotal de la fila, lo que suma en la obra y lo que se manda al
  // guardar siguen leyendo la cantidad y nada más.
  const escribir = (valor: string) => {
    // `valor` ya viene por unidad: `NumeroEscalado` lo divide.
    if (!enConsumo) {
      aplicar({ cantidad: valor, consumo: "", consumoUnidad: "" });
      return;
    }
    const cantidad = cantidadDesdeConsumo(num(valor), elegida, envase);
    aplicar({
      consumo: valor,
      consumoUnidad: elegida,
      cantidad: valor.trim() === "" || cantidad === null ? "" : String(cantidad),
    });
  };

  // Cambiar de unidad no pierde lo escrito: 0,6 bolsa pasa a 18 kg y al revés,
  // en vez de quedar como 0,6 kg.
  const cambiarUnidad = (u: string) => {
    if (mismaUnidad(u, r.unidad)) {
      aplicar({ consumo: "", consumoUnidad: "" });
      return;
    }
    const c = consumoDesdeCantidad(num(r.cantidad), u, envase);
    aplicar({ consumoUnidad: u, consumo: c === null ? "" : String(cuatroDecimales(c)) });
  };

  return (
    <span style={celdaConsumo}>
      <NumeroEscalado
        valor={enConsumo ? r.consumo : r.cantidad}
        factor={factor}
        alCambiar={escribir}
        style={{ ...inputBase, width: "72px" }}
      />
      <select
        value={elegida}
        onChange={(e) => cambiarUnidad(e.target.value)}
        style={selectUnidadConsumo}
        aria-label="Unidad en la que se carga el consumo"
        title={`El envase trae ${envase.contenido} ${envase.contenidoUnidad}`}
      >
        {unidades.map((u) => (
          <option key={u} value={u}>
            {u}
          </option>
        ))}
      </select>
      {enConsumo && (
        <span style={notaDerivada}>
          {derivada === null ? "—" : `= ${cantidadAR.format(derivada * factor)} ${r.unidad}`}
        </span>
      )}
    </span>
  );
}

/**
 * Un número guardado por unidad de la tarea y que se escribe multiplicado por
 * `factor`: en la obra, la cantidad total. Pedido del usuario (13/12/2026):
 * con 8 tomas, 4 simples y 4 dobles, se leía "0,5 tapa de 2 módulos" por
 * toma; ahora se escriben y se leen las 4 tapas. Lo guardado sigue siendo
 * por unidad —la composición que sirve si cambia lo computado y para el
 * catálogo—: lo escrito se divide.
 *
 * Mientras se escribe queda lo tecleado tal cual: rehacerlo desde lo
 * guardado en cada tecla se comería la coma o un cero a la derecha.
 */
function NumeroEscalado({
  valor,
  factor,
  alCambiar,
  style,
}: {
  valor: string;
  factor: number;
  alCambiar: (porUnidad: string) => void;
  style: React.CSSProperties;
}) {
  const [escribiendo, setEscribiendo] = useState<string | null>(null);
  const mostrado =
    valor.trim() === "" ? "" : String(Math.round(num(valor) * factor * 100) / 100);
  return (
    <input
      type="number"
      value={escribiendo ?? mostrado}
      min={0}
      step="any"
      placeholder="0"
      onFocus={() => setEscribiendo(mostrado)}
      onBlur={() => setEscribiendo(null)}
      onChange={(e) => {
        const texto = e.target.value;
        setEscribiendo(texto);
        alCambiar(texto.trim() === "" ? "" : String(num(texto) / factor));
      }}
      style={style}
    />
  );
}

function ejemplo(tipo: TipoRenglon) {
  if (tipo === "Materiales") return "Ej: Ladrillo hueco 12x18x33";
  if (tipo === "Mano de obra") return "Ej: Oficial albañil";
  return "Ej: Gráfica ploteada y colocada";
}

const avisoCatalogo = {
  fontSize: "13px",
  color: "#8a5a00",
  background: "#fff4d6",
  borderRadius: "8px",
  padding: "8px 12px",
  margin: "0 0 12px",
};

const botonTraer = {
  background: "none",
  border: "none",
  padding: 0,
  color: "inherit",
  fontWeight: 600,
  textDecoration: "underline",
  fontSize: "13px",
  cursor: "pointer",
};

const caja = {
  background: "#F7F8F9",
  border: "1px solid #E3E6EA",
  borderRadius: "8px",
  padding: "18px 20px",
  margin: "4px 0 12px",
};

const resumen = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: "28px",
  marginBottom: "14px",
};

const dato = {
  display: "grid",
  gap: "6px",
  fontSize: "15px",
};

const vacio = {
  ...ui.note,
  margin: "0 0 8px",
};

const scroll = {
  overflowX: "auto" as const,
};

const tabla = {
  ...ui.table,
  // Más ancha que antes: la columna de cantidad lleva su unidad al lado y, en
  // kg, la cantidad derivada. Todo en una línea, para que la fila mida lo
  // mismo que las vecinas.
  minWidth: "1180px",
};

const celda = {
  borderBottom: "1px solid #E3E6EA",
  padding: "6px 8px",
  fontSize: "14px",
};

// Los campos que se escriben, centrados bajo su título.
const celdaCentro = {
  ...celda,
  textAlign: "center" as const,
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

// Mismo relleno lateral que las celdas, para que cada columna quede debajo de
// su rótulo.
const thIzq = {
  ...ui.th,
  padding: "10px 8px",
};

const thCentro = {
  ...thIzq,
  textAlign: "center" as const,
};

const thDer = {
  ...thIzq,
  textAlign: "right" as const,
};

const inputBase = {
  ...ui.input,
  padding: "7px 10px",
  textAlign: "right" as const,
};

const botonQuitar = {
  background: "none",
  border: "none",
  color: "#8B939E",
  fontSize: "18px",
  cursor: "pointer",
  padding: "0 6px",
};

const pie = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "16px",
  flexWrap: "wrap" as const,
  marginTop: "14px",
};

const agregarFila = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap" as const,
};

const botonAgregar = {
  ...ui.secondaryButton,
  padding: "7px 12px",
  fontSize: "13px",
};

const guardarFila = {
  display: "flex",
  alignItems: "center",
  gap: "16px",
  flexWrap: "wrap" as const,
};

const botonGuardar = {
  ...ui.button,
  padding: "8px 14px",
  fontSize: "13px",
};

const casillaModelo = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  color: "#4A525D",
  cursor: "pointer",
};

const textoError = {
  color: ui.ROJO,
  fontSize: "13px",
  margin: "10px 0 0",
};

const marcaCotizado = {
  display: "block",
  fontSize: "10px",
  fontWeight: 600,
  color: "#5B6470",
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
};

const celdaCotizacionCaja = {
  display: "grid",
  gap: "6px",
  minWidth: "150px",
};

const casillaCotizar = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  cursor: "pointer",
};

const notaCotizacion = {
  fontSize: "12px",
  color: "#5B6470",
};

const etiquetaPedido = {
  fontSize: "11px",
  fontWeight: 600,
  background: "#fff4d6",
  color: "#8a5a00",
  borderRadius: "999px",
  padding: "2px 8px",
};

const eleccion = {
  display: "inline-flex",
  flexDirection: "column" as const,
  gap: "4px",
};

const opcion = {
  background: "#ffffff",
  border: "1px solid #D9DDE3",
  borderRadius: "8px",
  padding: "4px 8px",
  fontSize: "12px",
  color: "#5B6470",
  cursor: "pointer",
  textAlign: "left" as const,
  whiteSpace: "nowrap" as const,
};

const opcionElegida = {
  ...opcion,
  background: "#1C2026",
  borderColor: "#1C2026",
  color: "#ffffff",
  fontWeight: 600,
};

// El control y, al lado, el botón que cambia de modo. En fila y no apilados:
// la celda tiene que medir lo mismo que las vecinas.
const celdaMaterial = {
  display: "flex",
  gap: "6px",
  alignItems: "center",
  minWidth: "220px",
};

const botonModo = {
  background: "none",
  border: "1px solid #D9DDE3",
  borderRadius: "6px",
  width: "30px",
  height: "30px",
  flexShrink: 0,
  cursor: "pointer",
  fontSize: "14px",
  color: "#5B6470",
  lineHeight: 1,
};

// El número, su unidad y la cantidad que sale de convertirlo, en una línea.
const celdaConsumo = {
  display: "inline-flex",
  gap: "6px",
  alignItems: "center",
  whiteSpace: "nowrap" as const,
};

const selectUnidadConsumo = {
  ...inputBase,
  width: "76px",
  textAlign: "left" as const,
  padding: "7px 4px",
};

const notaDerivada = {
  fontSize: "12px",
  color: "#5B6470",
  whiteSpace: "nowrap" as const,
};
