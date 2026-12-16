"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import EtiquetaComprobante from "@/components/EtiquetaComprobante";
import * as ui from "@/components/ui";
import { repartirComprobantes } from "@/lib/comprobantes";
import { formatDate, formatMoney, formatUSD } from "@/lib/format";
import { semanaDeObra } from "@/lib/semanas";

export type GastoFila = {
  id: string;
  fecha: string;
  /** Aclaración libre, opcional: puede venir vacío. */
  concepto: string | null;
  monto: number;
  montoCaja: number;
  /** Los dos lados de la cuenta que usó este gasto, cada uno en su moneda. */
  cajaArs: number;
  cajaUsd: number;
  /** IVA discriminado: 0 en todo lo que no sea factura A. */
  iva: number;
  /** El CUIT de la factura A, que puede no ser el de quien pagó. */
  empresaFacturaId: string | null;
  empresaPagadoraId: string | null;
  tipoFactura: string | null;
  numeroFactura: string | null;
  /** Si se facturó en varias: a nombre de quién y por cuánto cada una. */
  facturas: { empresaId: string; monto: number; numero: string | null }[];
  /** Se pagó hoy y el material entra a la obra después, en retiros. */
  esAcopio: boolean;
  tipoGasto: string;
  tipoPago: string | null;
  estado: string;
  comprobanteDriveId: string | null;
  rubro: string | null;
  proveedor: string | null;
  proveedorId: string | null;
  pagadora: string | null;
  receptora: string | null;
  compartido: boolean;
};

/**
 * Columnas con filtro estilo Excel: el desplegable de la columna lista sus
 * valores con una casilla cada uno, y se destilda lo que no se quiere ver.
 * Convive con el buscador de texto: el filtro acota, el buscador encuentra.
 */
const COLUMNAS_FILTRABLES = [
  // La fecha se filtra por mes y no por día: el desplegable agrupa los meses
  // bajo su año, y tildar el año tilda todos sus meses.
  { clave: "mes", rotulo: "Fecha" },
  { clave: "rubro", rotulo: "Rubro" },
  { clave: "tipo", rotulo: "Tipo" },
  { clave: "destino", rotulo: "Destino" },
  { clave: "comprobante", rotulo: "Comprobante" },
  { clave: "pago", rotulo: "Pagó" },
] as const;

type ColumnaFiltrable = (typeof COLUMNAS_FILTRABLES)[number]["clave"];

/** Cómo quedan los filtros en el sessionStorage: los Set, como listas. */
type FiltrosGuardados = {
  busqueda?: string;
  ocultarAnulados?: boolean;
  filtros?: Partial<Record<ColumnaFiltrable, string[]>>;
};

const NOMBRES_MES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

/**
 * El valor de un gasto en cada columna filtrable: el mismo texto que muestra
 * la celda, así el desplegable ofrece exactamente lo que se ve en pantalla.
 */
function valorDe(g: GastoFila, col: ColumnaFiltrable): string {
  const ajuste = g.tipoGasto === "Ajuste de saldo";

  switch (col) {
    case "mes":
      // "2026-09": ordena solo y lleva el año adelante para agruparlo.
      return g.fecha.slice(0, 7);
    case "rubro":
      return g.rubro ?? "—";
    case "tipo":
      return g.tipoGasto;
    case "destino":
      return ajuste ? `→ ${g.receptora ?? "—"}` : (g.proveedor ?? "—");
    case "comprobante":
      return ajuste ? "—" : g.tipoFactura ? `Factura ${g.tipoFactura}` : "Efectivo";
    case "pago":
      if (g.compartido) return "Entre las socias";
      // De qué lado de la cuenta salió: son dos cuentas distintas, y no es lo
      // mismo haber usado dólares que pesos —los dólares hubo que venderlos—.
      // Al ser el valor de la columna, el filtro también los separa.
      //
      // Con los mismos 50 centavos de tolerancia que la celda: pagado en pesos
      // con dólares, el redondeo de la cotización deja unos centavos que no son
      // un faltante. Sin la tolerancia la celda decía "Dinero en cuenta" y el
      // desplegable ofrecía ese gasto bajo el nombre de la socia.
      if (g.montoCaja >= g.monto - 0.5) {
        if (g.cajaArs > 0 && g.cajaUsd > 0) return "Dinero en cuenta (mixto)";
        if (g.cajaUsd > 0) return "Dinero en cuenta (dólares)";
        if (g.cajaArs > 0) return "Dinero en cuenta (pesos)";
        return "Dinero en cuenta";
      }
      // La cuenta puso una parte y una socia el resto. La celda muestra las dos
      // cosas, así que el valor también: si no, estos gastos caían bajo el
      // nombre de la socia y no había forma de pedirle al filtro todo lo que
      // salió de la cuenta.
      if (g.montoCaja > 0) return `${g.pagadora ?? "—"} + dinero en cuenta`;
      return g.pagadora ?? "—";
  }
}

/**
 * Los atajos de las tarjetas de Economía: se llega al listado con la columna
 * Comprobante ya filtrada, en vez de tener que armar el filtro a mano.
 *
 * Se expresa como una intención ("efectivo", "facturado") y no como una lista
 * de valores porque los valores reales dependen de los datos de cada obra —una
 * puede no tener ninguna factura C—: acá se resuelven contra los que existen.
 */
/**
 * Un gasto que se empezó a cargar y no se terminó. No es un gasto: no suma, no
 * se filtra ni se busca, y va arriba de todo para que no se olvide.
 */
export type BorradorFila = {
  id: string;
  fecha: string | null;
  rubro: string | null;
  tipoGasto: string | null;
  destino: string | null;
  concepto: string | null;
  montos: { valor: number; moneda: "ARS" | "USD" }[];
};

export type VistaGastos = "todos" | "efectivo" | "facturado" | "credito-fiscal";

function filtroDe(ver: VistaGastos | undefined, comprobantes: string[]) {
  // "todos" no filtra nada: existe para que la tarjeta de Total gastado también
  // se reconozca como una entrada desde el Balance y ofrezca la vuelta.
  if (!ver || ver === "todos") return {};

  const valores = comprobantes.filter((v) =>
    ver === "efectivo"
      ? v === "Efectivo"
      : ver === "facturado"
        ? v.startsWith("Factura")
        : // El crédito fiscal lo da sólo la factura A: es la única que
          // discrimina el IVA.
          v === "Factura A"
  );

  return valores.length > 0 ? { comprobante: new Set(valores) } : {};
}

type PropsLista = {
  gastos: GastoFila[];
  slug: string;
  /** Arranque de la obra: con eso cada fecha sabe en qué semana cae. */
  inicioObra: string | null;
  /** Con qué filtro arranca la pantalla, si se entró por un atajo. */
  ver?: VistaGastos;
  /** Las socias de la obra, para el desglose de comprobantes por empresa. */
  socias: { id: string; nombre: string }[];
  /** Los gastos a medio cargar, del más reciente al más viejo. */
  borradores?: BorradorFila[];
};

/**
 * Los filtros sobreviven a editar o cargar un gasto: al volver, el listado
 * abre como se lo dejó (pedido del usuario, 09/12/2026). Se guardan en el
 * sessionStorage, por obra, y duran lo que la pestaña del navegador. Entrando
 * por una tarjeta del Balance (`ver`) manda la tarjeta: ni se recupera ni se
 * guarda nada.
 *
 * El servidor no ve el sessionStorage, así que la primera pasada sale sin
 * filtros; ya en el navegador la lista se vuelve a montar leyéndolos. Llegando
 * desde un formulario (navegación del cliente) sale filtrada de entrada.
 */
export default function GastosLista(props: PropsLista) {
  const enNavegador = useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false
  );
  const usar = enNavegador && !props.ver;

  return (
    <ListaGastos
      key={enNavegador ? "navegador" : "servidor"}
      {...props}
      guardado={usar ? leerFiltros(props.slug) : null}
      guardar={usar}
    />
  );
}

const sinSuscripcion = () => () => {};

const claveFiltros = (slug: string) => `gestion-desarrollo:gastos-filtros:${slug}`;

function leerFiltros(slug: string): FiltrosGuardados | null {
  try {
    const crudo = window.sessionStorage.getItem(claveFiltros(slug));
    return crudo ? (JSON.parse(crudo) as FiltrosGuardados) : null;
  } catch {
    // Sin almacenamiento (ventana privada, bloqueado) o roto: arranca limpio.
    return null;
  }
}

function ListaGastos({
  gastos,
  slug,
  inicioObra,
  ver,
  socias,
  borradores = [],
  guardado,
  guardar,
}: PropsLista & {
  /** Los filtros con que se dejó la pantalla, si hay. */
  guardado: FiltrosGuardados | null;
  /** Si se guardan los filtros al cambiar. */
  guardar: boolean;
}) {
  const [busqueda, setBusqueda] = useState(guardado?.busqueda ?? "");
  const [ocultarAnulados, setOcultarAnulados] = useState(
    Boolean(guardado?.ocultarAnulados)
  );
  const [filtros, setFiltros] = useState<
    Partial<Record<ColumnaFiltrable, Set<string>>>
  >(() => {
    if (guardado?.filtros) {
      const columnas: Partial<Record<ColumnaFiltrable, Set<string>>> = {};
      for (const col of COLUMNAS_FILTRABLES) {
        const valores = guardado.filtros[col.clave];
        if (Array.isArray(valores)) columnas[col.clave] = new Set(valores);
      }
      return columnas;
    }
    return filtroDe(ver, [
      ...new Set(gastos.map((g) => valorDe(g, "comprobante"))),
    ]);
  });
  const [abierto, setAbierto] = useState<ColumnaFiltrable | null>(null);

  useEffect(() => {
    if (!guardar) return;
    const aGuardar: FiltrosGuardados = {
      busqueda,
      ocultarAnulados,
      filtros: Object.fromEntries(
        Object.entries(filtros).map(([col, valores]) => [col, [...valores]])
      ),
    };
    try {
      window.sessionStorage.setItem(claveFiltros(slug), JSON.stringify(aGuardar));
    } catch {
      // Sin almacenamiento: el filtro vale mientras no se salga de la pantalla.
    }
  }, [guardar, slug, busqueda, ocultarAnulados, filtros]);

  const opciones = useMemo(() => {
    const mapa = {} as Record<ColumnaFiltrable, string[]>;
    for (const col of COLUMNAS_FILTRABLES) {
      mapa[col.clave] = [
        ...new Set(gastos.map((g) => valorDe(g, col.clave))),
      ].sort((a, b) => a.localeCompare(b));
    }
    // Los meses, del más reciente al más viejo, como el listado.
    mapa.mes.reverse();
    return mapa;
  }, [gastos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return gastos.filter((g) => {
      if (ocultarAnulados && g.estado === "Anulado") return false;

      for (const col of COLUMNAS_FILTRABLES) {
        const elegidos = filtros[col.clave];
        if (elegidos && !elegidos.has(valorDe(g, col.clave))) return false;
      }

      if (!q) return true;

      // Un solo texto busca en todo lo que se ve de un gasto, incluida la
      // semana: "semana 11" es como se lo nombra en la obra.
      const semana = semanaDeObra(g.fecha, inicioObra);
      const campos = [
        g.concepto,
        g.rubro,
        g.proveedor,
        valorDe(g, "pago"),
        g.receptora,
        g.tipoGasto,
        g.tipoFactura ? `factura ${g.tipoFactura}` : g.tipoPago,
        g.numeroFactura ?? "",
        formatDate(g.fecha),
        semana !== null ? `semana ${semana}` : null,
        String(g.monto),
      ];

      return campos.some((c) => c?.toLowerCase().includes(q));
    });
  }, [gastos, busqueda, ocultarAnulados, filtros, inicioObra]);

  const hayFiltros = Object.keys(filtros).length > 0;

  // Cuánto suma lo que se está viendo. Es el número que se viene a buscar
  // cuando se entra por una tarjeta de Economía ("¿en qué se fue el efectivo?"),
  // y cuadra con ella: quedan afuera los anulados y los ajustes de saldo, que
  // no son gasto de obra en ninguna otra pantalla.
  const totalFiltrado = filtrados
    .filter((g) => g.estado !== "Anulado" && g.tipoGasto !== "Ajuste de saldo")
    .reduce((acc, g) => acc + g.monto, 0);

  // A nombre de quién salió lo que se está viendo. Se rehace con cada filtro
  // —por eso vive acá y no en la página—, así el desglose siempre habla de las
  // filas de abajo y no de la obra entera. Es el mismo cálculo del Balance.
  const reparto = useMemo(
    () =>
      repartirComprobantes(
        filtrados
          .filter(
            (g) => g.estado !== "Anulado" && g.tipoGasto !== "Ajuste de saldo"
          )
          .map((g) => ({
            monto: g.monto,
            iva: g.iva,
            tipoPago: g.tipoPago,
            empresaFacturaId: g.empresaFacturaId,
            empresaPagadoraId: g.empresaPagadoraId,
            compartido: g.compartido,
            facturas: g.facturas,
          })),
        socias.map((s) => s.id)
      ),
    [filtrados, socias]
  );

  const porEmpresa = socias.map((s) => ({
    nombre: s.nombre,
    ...(reparto.porEmpresa.get(s.id) ?? {
      facturado: 0,
      efectivo: 0,
      creditoFiscal: 0,
    }),
  }));

  // Cada columna aparece sólo si hay algo que mostrar: entrando por Facturado
  // no hay efectivo que poner, y entrando por Efectivo no hay crédito fiscal.
  const hayFacturado = porEmpresa.some((e) => e.facturado > 0);
  const hayEfectivo = porEmpresa.some((e) => e.efectivo > 0);
  const hayCredito = porEmpresa.some((e) => e.creditoFiscal > 0);

  // El desglose es la respuesta a "¿cuánto de esto es de cada una?", que es lo
  // que se viene a buscar al entrar por una tarjeta del Balance. En la solapa
  // Gastos, que se abre para cargar y revisar movimientos, sobra.
  const mostrarPorEmpresa =
    Boolean(ver) &&
    socias.length > 1 &&
    (hayFacturado || hayEfectivo || hayCredito);

  const sinAsignar =
    reparto.facturadoSinAsignar + reparto.efectivoSinAsignar;

  // Sin filtro guardado, todas las casillas están tildadas. Destildar una crea
  // el filtro con el resto; volver a tildarlas todas lo borra, así "sin
  // filtro" queda como el estado natural de la columna.
  const alternar = (col: ColumnaFiltrable, valor: string) => {
    setFiltros((prev) => {
      const nuevo = new Set(prev[col] ?? opciones[col]);
      if (nuevo.has(valor)) {
        nuevo.delete(valor);
      } else {
        nuevo.add(valor);
      }

      const copia = { ...prev };
      if (nuevo.size === opciones[col].length) {
        delete copia[col];
      } else {
        copia[col] = nuevo;
      }
      return copia;
    });
  };

  const limpiar = (col: ColumnaFiltrable) => {
    setFiltros((prev) => {
      const copia = { ...prev };
      delete copia[col];
      return copia;
    });
  };

  // Vaciar y tildar a mano las dos o tres que interesan es más rápido que
  // destildar todas las demás una por una, que era la única forma de acotar
  // antes de esto.
  const vaciar = (col: ColumnaFiltrable) => {
    setFiltros((prev) => ({ ...prev, [col]: new Set<string>() }));
  };

  // El año tilda o destilda todos sus meses de una: si estaban todos, los
  // saca; si faltaba alguno, los pone todos.
  const alternarAnio = (anio: string) => {
    setFiltros((prev) => {
      const meses = opciones.mes.filter((m) => m.startsWith(anio));
      const nuevo = new Set(prev.mes ?? opciones.mes);
      const todos = meses.every((m) => nuevo.has(m));
      for (const m of meses) {
        if (todos) nuevo.delete(m);
        else nuevo.add(m);
      }

      const copia = { ...prev };
      if (nuevo.size === opciones.mes.length) {
        delete copia.mes;
      } else {
        copia.mes = nuevo;
      }
      return copia;
    });
  };

  const casillasMeses = () => {
    const anios = [...new Set(opciones.mes.map((m) => m.slice(0, 4)))];
    const tildado = (m: string) => !filtros.mes || filtros.mes.has(m);

    return anios.map((anio) => {
      const meses = opciones.mes.filter((m) => m.startsWith(anio));
      const cuantos = meses.filter(tildado).length;

      return (
        <div key={anio}>
          <label style={{ ...opcionFiltro, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={cuantos === meses.length}
              // A medias cuando el año tiene unos meses sí y otros no.
              ref={(el) => {
                if (el) el.indeterminate = cuantos > 0 && cuantos < meses.length;
              }}
              onChange={() => alternarAnio(anio)}
            />
            {anio}
          </label>
          {meses.map((m) => (
            <label key={m} style={{ ...opcionFiltro, paddingLeft: "22px" }}>
              <input
                type="checkbox"
                checked={tildado(m)}
                onChange={() => alternar("mes", m)}
              />
              {NOMBRES_MES[Number(m.slice(5, 7)) - 1]}
            </label>
          ))}
        </div>
      );
    });
  };

  const thFiltrable = (clave: ColumnaFiltrable) => {
    const col = COLUMNAS_FILTRABLES.find((c) => c.clave === clave)!;
    const activo = Boolean(filtros[clave]);

    return (
      <th style={{ ...ui.th, position: "relative" }}>
        <span style={contenidoTh}>
          {col.rotulo}
          <button
            type="button"
            onClick={() => setAbierto(abierto === clave ? null : clave)}
            style={ui.botonFiltro}
            title={`Filtrar por ${col.rotulo.toLowerCase()}`}
          >
            {activo ? ui.FILTRO_PUESTO : ui.FILTRO_SIN_PONER}
          </button>
        </span>

        {abierto === clave && (
          <>
            {/* Capa invisible que cierra el desplegable al tocar afuera. */}
            <div style={fondoCerrar} onClick={() => setAbierto(null)} />

            <div style={popover}>
              <div style={accionesPopover}>
                <button
                  type="button"
                  onClick={() => limpiar(clave)}
                  style={enlacePopover}
                >
                  Todos
                </button>
                <span style={separadorPopover}>·</span>
                <button
                  type="button"
                  onClick={() => vaciar(clave)}
                  style={enlacePopover}
                >
                  Ninguno
                </button>
              </div>

              {clave === "mes"
                ? casillasMeses()
                : opciones[clave].map((valor) => (
                    <label key={valor} style={opcionFiltro}>
                      <input
                        type="checkbox"
                        checked={!filtros[clave] || filtros[clave].has(valor)}
                        onChange={() => alternar(clave, valor)}
                      />
                      {valor}
                    </label>
                  ))}
            </div>
          </>
        )}
      </th>
    );
  };

  return (
    <section style={ui.panel}>
      {gastos.length > 0 && (
        <div style={barra}>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por detalle, destino, quién pagó…"
            style={{ ...ui.input, flex: "1 1 240px" }}
          />

          <label style={toggle}>
            <input
              type="checkbox"
              checked={ocultarAnulados}
              onChange={(e) => setOcultarAnulados(e.target.checked)}
            />
            Ocultar anulados
          </label>
        </div>
      )}

      {gastos.length === 0 && borradores.length === 0 ? (
        <p style={ui.vacio}>Todavía no hay gastos cargados en esta obra.</p>
      ) : (
        <>
          <p style={contador}>
            {filtrados.length}{" "}
            {filtrados.length === 1 ? "gasto" : "gastos"}
            {(busqueda || ocultarAnulados || hayFiltros) &&
              ` de ${gastos.length}`}
            {totalFiltrado > 0 && (
              <span style={totalContador}>{formatMoney(totalFiltrado)}</span>
            )}
          </p>

          {mostrarPorEmpresa && (
            <div style={desglose}>
              <p style={desgloseTitulo}>A nombre de quién</p>

              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>Empresa</th>
                    {hayFacturado && <th style={ui.thRight}>Facturado</th>}
                    {hayEfectivo && <th style={ui.thRight}>Efectivo</th>}
                    {hayCredito && <th style={ui.thRight}>Crédito fiscal</th>}
                  </tr>
                </thead>
                <tbody>
                  {porEmpresa.map((e) => (
                    <tr key={e.nombre}>
                      <td style={ui.td}>{e.nombre}</td>
                      {hayFacturado && (
                        <td style={ui.tdRight}>
                          {e.facturado > 0 ? formatMoney(e.facturado) : "—"}
                        </td>
                      )}
                      {hayEfectivo && (
                        <td style={ui.tdRight}>
                          {e.efectivo > 0 ? formatMoney(e.efectivo) : "—"}
                        </td>
                      )}
                      {hayCredito && (
                        <td style={ui.tdRight}>
                          {e.creditoFiscal > 0
                            ? formatMoney(e.creditoFiscal)
                            : "—"}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* El crédito fiscal es del CUIT de la factura y no hereda de
                  quien pagó: sin ese dato no hay a quién dárselo, y la columna
                  queda corta contra la tarjeta de la que se vino. */}
              {hayCredito && (
                <p style={ui.note}>
                  El crédito fiscal lo computa sólo la empresa que figura en la
                  factura A. Las B y C son consumidor final: cuentan como
                  facturado, pero no dan crédito.
                </p>
              )}

              {sinAsignar > 0 && (
                <p style={ui.note}>
                  {formatMoney(sinAsignar)} sin atribuir a ninguna empresa —se
                  pagaron enteros con el dinero en cuenta y no llevan factura a
                  nombre de una socia—.
                </p>
              )}
            </div>
          )}

          {/* La tabla —con los desplegables de filtro en el encabezado— se
              queda siempre, aunque el filtro deje 0 resultados: si desaparece
              con la tabla, "Ninguno" no deja forma de volver a tildar nada. */}
          <table style={ui.table} className="tabla-de-gastos">
            <thead>
              {/* "Destino" y no "Proveedor / Contratista": es adónde fue la
                  plata, valga quien valga. El comprobante va en una sola
                  columna (tipo + archivo), así el detalle —que es lo que se
                  escribe largo— se queda con el ancho libre. */}
              <tr>
                {thFiltrable("mes")}
                {thFiltrable("rubro")}
                {thFiltrable("tipo")}
                {thFiltrable("destino")}
                <th style={ui.th}>Detalle</th>
                {thFiltrable("comprobante")}
                {thFiltrable("pago")}
                <th style={ui.thRight}>Monto</th>
                <th style={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {/* Los borradores van primero y fuera de los filtros: no son
                  gastos todavía, y lo que importa de ellos es que se vean
                  para terminarlos. Llevan a seguir cargando, no a una ficha. */}
              {borradores.map((b) => (
                <tr key={b.id} style={filaBorrador}>
                  <td style={{ ...tdBorrador, ...compacta }}>
                    {b.fecha ? formatDate(b.fecha) : "—"}
                  </td>
                  <td style={{ ...tdBorrador, ...compacta }}>{b.rubro ?? "—"}</td>
                  <td style={{ ...tdBorrador, ...compacta }}>{b.tipoGasto ?? "—"}</td>
                  <td style={{ ...tdBorrador, ...compacta }}>{b.destino ?? "—"}</td>
                  <td style={tdBorrador}>
                    {b.concepto}
                    <span style={tagBorrador}>Borrador</span>
                  </td>
                  <td style={{ ...tdBorrador, ...compacta }}>—</td>
                  <td style={{ ...tdBorrador, ...compacta }}>—</td>
                  <td style={{ ...tdBorrador, textAlign: "right" }}>
                    {b.montos.length === 0
                      ? "—"
                      : b.montos
                          .map((m) => (m.moneda === "USD" ? formatUSD(m.valor) : formatMoney(m.valor)))
                          .join(" + ")}
                  </td>
                  <td style={tdBorrador}>
                    <Link
                      href={`/obras/${slug}/gastos/nuevo?borrador=${b.id}`}
                      style={editarLink}
                    >
                      Seguir
                    </Link>
                  </td>
                </tr>
              ))}

              {filtrados.length === 0 && gastos.length > 0 && (
                <tr>
                  <td colSpan={9} style={celdaVacia}>
                    Ningún gasto coincide con la búsqueda o los filtros.
                  </td>
                </tr>
              )}

              {filtrados.map((gasto) => {
                const anulado = gasto.estado === "Anulado";
                const ajuste = gasto.tipoGasto === "Ajuste de saldo";
                const celda = anulado ? tdAnulado : ajuste ? tdAjuste : ui.td;

                return (
                  <tr
                    key={gasto.id}
                    style={ajuste && !anulado ? filaAjuste : undefined}
                  >
                    {/* Sólo la fecha: la semana sale de ella y se muestra en
                        Detalle, que es donde se nombra el pago. Tenerla en los
                        dos lugares era decir dos veces lo mismo. */}
                    <td style={{ ...celda, ...compacta }}>
                      {formatDate(gasto.fecha)}
                    </td>
                    <td style={{ ...celda, ...compacta }}>
                      {gasto.rubro ?? "—"}
                    </td>
                    <td style={{ ...celda, ...compacta }}>
                      {ajuste ? (
                        <span style={tagAjuste}>Ajuste de saldo</span>
                      ) : (
                        gasto.tipoGasto
                      )}
                    </td>
                    <td style={{ ...celda, ...compacta }}>
                      {/* El destino es la puerta al detalle de pagos a ese
                          proveedor. Los que se cargaron sin destino (o el
                          ajuste, que va hacia una socia) no llevan a ningún
                          lado. */}
                      {ajuste ? (
                        `→ ${gasto.receptora ?? "—"}`
                      ) : gasto.proveedorId ? (
                        <Link
                          href={`/obras/${slug}/proveedor/${gasto.proveedorId}`}
                          style={destinoLink}
                        >
                          {gasto.proveedor ?? "—"}
                        </Link>
                      ) : (
                        (gasto.proveedor ?? "—")
                      )}
                    </td>
                    {/* Sólo lo que se escribió, y si no se escribió nada la
                        celda queda vacía. La semana no se muestra: sale de la
                        fecha y su trabajo es agrupar en el flujo, no ocupar
                        lugar acá. El buscador sí la encuentra ("semana 11"). */}
                    <td style={celda}>
                      {gasto.concepto}
                      {gasto.esAcopio && <span style={tagAcopio}>Acopio</span>}
                      {anulado && <span style={tagAnulado}>Anulado</span>}
                    </td>
                    <td style={{ ...celda, ...compacta }}>
                      {ajuste ? (
                        "—"
                      ) : (
                        <EtiquetaComprobante
                          tipoFactura={gasto.tipoFactura}
                          numero={
                            gasto.facturas.length > 0
                              ? gasto.facturas
                                  .map((f) => f.numero)
                                  .filter(Boolean)
                                  .join(" + ") || `${gasto.facturas.length} facturas`
                              : gasto.numeroFactura
                          }
                          driveId={gasto.comprobanteDriveId}
                          volver={`/obras/${slug}/gastos`}
                        />
                      )}
                    </td>
                    <td style={{ ...celda, ...compacta }}>
                      {gasto.compartido ? (
                        "Entre las socias"
                      ) : gasto.montoCaja >= gasto.monto - 0.5 ? (
                        "Dinero en cuenta"
                      ) : gasto.montoCaja > 0 ? (
                        <>
                          {gasto.pagadora ?? "—"}
                          <div style={aporteCuenta}>
                            + {formatMoney(gasto.montoCaja)} de la cuenta
                          </div>
                        </>
                      ) : (
                        (gasto.pagadora ?? "—")
                      )}
                    </td>
                    {/* Sin el IVA abajo del monto: "Factura A" ya dice que lo
                        tiene, y el renglón extra ensuciaba la columna. */}
                    <td style={anulado ? tdAnuladoRight : ui.tdRight}>
                      <strong>{formatMoney(gasto.monto)}</strong>
                    </td>
                    {/* El lápiz va directo a la edición. Hubo un "Ver" a la
                        ficha, pero pasar por ella para corregir un dato era
                        un paso de más y se sacó (pedido del usuario,
                        09/12/2026): la factura se abre desde Comprobante, y
                        la ficha de un acopio, con sus retiros, desde
                        Materiales. */}
                    <td style={celda}>
                      <span style={accionesFila}>
                        <Link
                          href={`/obras/${slug}/gastos/${gasto.id}/editar`}
                          style={repetirLink}
                          title="Editar este gasto"
                          aria-label="Editar este gasto"
                        >
                          ✎
                        </Link>
                        {/* Los que vuelven todos los meses —impuestos,
                            honorarios— se cargan de nuevo desde acá, sin
                            pasar por la ficha. Abre el alta precargada: no
                            escribe nada hasta que se guarde. */}
                        <Link
                          href={`/obras/${slug}/gastos/nuevo?repetir=${gasto.id}`}
                          style={repetirLink}
                          title="Repetir este gasto"
                          aria-label="Repetir este gasto"
                        >
                          ↻
                        </Link>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

const barra = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: "12px",
  alignItems: "center",
  marginBottom: "20px",
};

const toggle = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "14px",
  color: "#4A525D",
  whiteSpace: "nowrap" as const,
};

const contador = {
  fontSize: "13px",
  color: "#8B939E",
  margin: "0 0 12px",
};

const celdaVacia = {
  ...ui.td,
  textAlign: "center" as const,
  color: "#8B939E",
  padding: "24px 12px",
};

// El total va en negro al lado de la cuenta de gastos: es el dato, no el
// pie de página.
const totalContador = {
  color: "#1C2026",
  marginLeft: "10px",
};

// El desglose por empresa va encerrado y con fondo: es un resumen de lo que se
// está viendo, no una fila más del listado que sigue abajo.
const desglose = {
  border: "1px solid #E3E6EA",
  background: "#F7F8F9",
  padding: "16px 20px",
  marginBottom: "24px",
};

const desgloseTitulo = {
  fontSize: "13px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
  color: "#4A525D",
  margin: "0 0 6px",
};

const contenidoTh = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
};

const fondoCerrar = {
  position: "fixed" as const,
  inset: 0,
  zIndex: 10,
};

// El th escribe en mayúsculas espaciadas; el desplegable vuelve al texto
// normal. La sombra es la única de la app: sin ella el recuadro se funde con
// las filas que tapa.
const popover = {
  position: "absolute" as const,
  top: "calc(100% - 6px)",
  left: "8px",
  zIndex: 20,
  background: "#ffffff",
  border: "1px solid #D9DDE3",
  padding: "10px 12px",
  minWidth: "210px",
  maxHeight: "300px",
  overflowY: "auto" as const,
  boxShadow: "0 6px 16px rgba(0, 0, 0, 0.08)",
  textTransform: "none" as const,
  letterSpacing: "normal",
  fontWeight: 400,
  textAlign: "left" as const,
};

const accionesPopover = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  paddingBottom: "8px",
  marginBottom: "4px",
  borderBottom: "1px solid #E3E6EA",
};

const separadorPopover = {
  color: "#C4CAD2",
};

const enlacePopover = {
  background: "none",
  border: "none",
  padding: 0,
  color: "#1C2026",
  textDecoration: "underline",
  fontSize: "13px",
  cursor: "pointer",
};

const opcionFiltro = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "5px 0",
  fontSize: "13px",
  color: "#2E343C",
  cursor: "pointer",
  whiteSpace: "nowrap" as const,
};

const filaAjuste = { background: "#F7F8F9" };

// Violeta, un color que no usa nada más en la pantalla: el gris es del ajuste
// y del anulado, el ámbar del acopio y el celeste de los comprobantes. Un
// borrador es otra cosa que todos ellos.
const filaBorrador = { background: "#f5f3ff" };

const tdBorrador = { ...ui.td, borderBottom: "1px solid #e4defc", color: "#4b5563" };

const tagBorrador = {
  display: "inline-block",
  marginLeft: "8px",
  borderRadius: "6px",
  padding: "2px 7px",
  fontSize: "11px",
  background: "#ede9fe",
  color: "#5b21b6",
  whiteSpace: "nowrap" as const,
};

const tdAjuste = { ...ui.td, borderBottom: "1px solid #e0e0e0" };

const tagAjuste = {
  border: "1px solid #1C2026",
  background: "#1C2026",
  color: "#ffffff",
  padding: "3px 8px",
  fontSize: "12px",
  whiteSpace: "nowrap" as const,
};

const aporteCuenta = {
  fontSize: "13px",
  color: "#8B939E",
  marginTop: "4px",
};



// Las columnas cortas no se parten: el ancho que sobra se lo queda el detalle,
// que es lo único que se escribe largo.
const compacta = { whiteSpace: "nowrap" as const };

const destinoLink = {
  color: "#2E343C",
  textDecoration: "underline",
};

const tdAnulado = {
  ...ui.td,
  color: "#8B939E",
  textDecoration: "line-through" as const,
};

const tdAnuladoRight = { ...tdAnulado, textAlign: "right" as const };

// Ámbar y no celeste: no es un comprobante, es un estado de la compra —se pagó
// y el material todavía no entró—.
const tagAcopio = {
  display: "inline-block",
  marginLeft: "8px",
  borderRadius: "6px",
  padding: "2px 7px",
  fontSize: "11px",
  background: "#fdf3e3",
  color: "#92400e",
  whiteSpace: "nowrap" as const,
};

const tagAnulado = {
  marginLeft: "8px",
  border: "1px solid #8B939E",
  color: "#8B939E",
  padding: "2px 6px",
  fontSize: "11px",
  textDecoration: "none" as const,
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
};

const editarLink = {
  color: "#1C2026",
  fontSize: "14px",
  textDecoration: "underline",
};

const accionesFila = {
  display: "inline-flex",
  alignItems: "baseline",
  gap: "10px",
};

// Sin subrayar y más grande que el texto: es un ícono, y al lado de "Ver" los
// dos subrayados se leían como un solo enlace partido.
const repetirLink = {
  color: "#1C2026",
  fontSize: "17px",
  lineHeight: 1,
  textDecoration: "none",
};
