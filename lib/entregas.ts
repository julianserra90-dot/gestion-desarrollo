/**
 * Remitos, depósitos y traslados de una obra: qué entró de cada compra de
 * materiales y dónde está. Las cuentas viven en `lib/entregas-calculo.ts`.
 *
 * SÓLO SERVIDOR: lee de la base.
 *
 * Los remitos están en `acopio_retiros` (el nombre viene de cuando sólo los
 * acopios los tenían).
 */

import {
  estadoDeCompra,
  textoDeComprobante,
  tienePendiente,
  type EstadoDeMaterial,
} from "@/lib/entregas-calculo";
import { createClient } from "@/lib/supabase/server";

export type Deposito = { id: string; nombre: string; direccion: string | null };

export async function getDepositos(): Promise<Deposito[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("depositos")
    .select("id, nombre, direccion")
    .order("nombre");
  return data ?? [];
}

export type Archivo = { id: string; nombre: string | null } | null;

export type ItemEntregado = {
  materialId: string;
  material: string;
  unidad: string;
  cantidad: number;
};

export type RemitoDeObra = {
  id: string;
  gastoId: string;
  fecha: string;
  numero: string | null;
  depositoId: string | null;
  automatico: boolean;
  observaciones: string | null;
  archivo: Archivo;
  items: ItemEntregado[];
};

export type TrasladoDeObra = {
  id: string;
  depositoId: string;
  fecha: string;
  numero: string | null;
  observaciones: string | null;
  archivo: Archivo;
  items: (ItemEntregado & { gastoId: string })[];
};

export type MaterialDeCompra = EstadoDeMaterial & { material: string; unidad: string };

export type CompraConEntregas = {
  gastoId: string;
  fecha: string;
  proveedor: string | null;
  rubro: string;
  concepto: string | null;
  comprobante: string;
  esAcopio: boolean;
  materiales: MaterialDeCompra[];
  remitos: RemitoDeObra[];
  pendiente: boolean;
};

export type EntregasDeObra = {
  depositos: Deposito[];
  compras: CompraConEntregas[];
  traslados: TrasladoDeObra[];
};

type MaterialLeido = { nombre: string; unidad: string } | null;

function archivoDe(id: string | null, nombre: string | null): Archivo {
  return id ? { id, nombre } : null;
}

/**
 * Todas las compras de materiales de la obra (menos las anuladas) con sus
 * remitos, los traslados y lo que da cada una por material.
 */
export async function getEntregasDeObra(obraId: string): Promise<EntregasDeObra> {
  const supabase = await createClient();

  const [depositos, { data: gastos }, { data: filasTraslados }] = await Promise.all([
    getDepositos(),
    supabase
      .from("gastos")
      .select(
        "id, fecha, concepto, es_acopio, tipo_factura, numero_factura, proveedores(nombre), rubros(nombre), gasto_facturas(numero), gasto_materiales(material_id, cantidad, orden, materiales(nombre, unidad)), acopio_retiros(id, fecha, numero, deposito_id, automatico, observaciones, archivo_drive_id, archivo_nombre, acopio_retiro_items(material_id, cantidad, orden, materiales(nombre, unidad)))"
      )
      .eq("obra_id", obraId)
      .eq("tipo_gasto", "Materiales")
      .neq("estado", "Anulado")
      .order("fecha", { ascending: false }),
    supabase
      .from("traslados")
      .select(
        "id, deposito_id, fecha, numero, observaciones, archivo_drive_id, archivo_nombre, traslado_items(gasto_id, material_id, cantidad, orden, materiales(nombre, unidad))"
      )
      .eq("obra_id", obraId)
      .order("fecha", { ascending: false }),
  ]);

  const nombres = new Map<string, { material: string; unidad: string }>();
  const anotar = (id: string, m: MaterialLeido) => {
    if (m && !nombres.has(id)) nombres.set(id, { material: m.nombre, unidad: m.unidad });
  };

  const traslados: TrasladoDeObra[] = (filasTraslados ?? []).map((t) => ({
    id: t.id,
    depositoId: t.deposito_id,
    fecha: t.fecha,
    numero: t.numero,
    observaciones: t.observaciones,
    archivo: archivoDe(t.archivo_drive_id, t.archivo_nombre),
    items: [...t.traslado_items]
      .sort((a, b) => a.orden - b.orden)
      .map((i) => {
        anotar(i.material_id, i.materiales);
        return {
          gastoId: i.gasto_id,
          materialId: i.material_id,
          material: i.materiales?.nombre ?? "—",
          unidad: i.materiales?.unidad ?? "",
          cantidad: Number(i.cantidad),
        };
      }),
  }));

  const compras: CompraConEntregas[] = (gastos ?? [])
    // Una compra sin detalle ni remitos no tiene nada que seguir.
    .filter((g) => g.gasto_materiales.length > 0 || g.acopio_retiros.length > 0 || g.es_acopio)
    .map((g) => {
      for (const i of g.gasto_materiales) anotar(i.material_id, i.materiales);
      const remitos: RemitoDeObra[] = g.acopio_retiros
        .map((r) => ({
          id: r.id,
          gastoId: g.id,
          fecha: r.fecha,
          numero: r.numero,
          depositoId: r.deposito_id,
          automatico: r.automatico,
          observaciones: r.observaciones,
          archivo: archivoDe(r.archivo_drive_id, r.archivo_nombre),
          items: [...r.acopio_retiro_items]
            .sort((a, b) => a.orden - b.orden)
            .map((i) => {
              anotar(i.material_id, i.materiales);
              return {
                materialId: i.material_id,
                material: i.materiales?.nombre ?? "—",
                unidad: i.materiales?.unidad ?? "",
                cantidad: Number(i.cantidad),
              };
            }),
        }))
        .sort((a, b) => b.fecha.localeCompare(a.fecha));

      const estado = estadoDeCompra(
        g.gasto_materiales.map((i) => ({ materialId: i.material_id, cantidad: Number(i.cantidad) })),
        remitos,
        traslados.map((t) => ({
          depositoId: t.depositoId,
          items: t.items.filter((i) => i.gastoId === g.id),
        }))
      );
      // En un acopio sin detalle no se sabe qué falta: nada queda pendiente.
      const materiales = estado
        .map((e) => ({
          ...e,
          pendiente: g.es_acopio && g.gasto_materiales.length === 0 ? 0 : e.pendiente,
          material: nombres.get(e.materialId)?.material ?? "—",
          unidad: nombres.get(e.materialId)?.unidad ?? "",
        }))
        .sort((a, b) => a.material.localeCompare(b.material));

      return {
        gastoId: g.id,
        fecha: g.fecha,
        proveedor: g.proveedores?.nombre ?? null,
        rubro: g.rubros?.nombre ?? "Sin rubro",
        concepto: g.concepto,
        comprobante: textoDeComprobante(g),
        esAcopio: g.es_acopio,
        materiales,
        remitos,
        pendiente: tienePendiente(materiales),
      };
    });

  return { depositos, compras, traslados };
}

/** Una compra con sus entregas, para su ficha. */
export async function getEntregasDeCompra(obraId: string, gastoId: string) {
  const todo = await getEntregasDeObra(obraId);
  return {
    depositos: todo.depositos,
    compra: todo.compras.find((c) => c.gastoId === gastoId) ?? null,
    traslados: todo.traslados.filter((t) => t.items.some((i) => i.gastoId === gastoId)),
  };
}

export type GuardadoEnDeposito = {
  gastoId: string;
  compra: string;
  materialId: string;
  material: string;
  unidad: string;
  cantidad: number;
};

/** Lo que la obra tiene en un depósito, compra por compra: lo que se puede trasladar. */
export function guardadoEn(todo: EntregasDeObra, depositoId: string): GuardadoEnDeposito[] {
  const lista: GuardadoEnDeposito[] = [];
  for (const c of todo.compras) {
    for (const m of c.materiales) {
      const n = m.enDeposito[depositoId] ?? 0;
      if (n > 0) {
        lista.push({
          gastoId: c.gastoId,
          compra: `${c.proveedor ?? c.concepto ?? "Compra"} · ${c.comprobante}`,
          materialId: m.materialId,
          material: m.material,
          unidad: m.unidad,
          cantidad: n,
        });
      }
    }
  }
  return lista.sort((a, b) => a.material.localeCompare(b.material));
}
