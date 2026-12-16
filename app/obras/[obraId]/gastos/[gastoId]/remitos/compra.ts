import { textoDeComprobante } from "@/lib/entregas-calculo";
import { createClient } from "@/lib/supabase/server";

/** La compra a la que se le carga un remito, con lo que va en el encabezado. */
export async function leerCompra(obraId: string, gastoId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("gastos")
    .select(
      "id, concepto, es_acopio, tipo_gasto, tipo_factura, numero_factura, proveedores(nombre), rubros(nombre), gasto_facturas(numero)"
    )
    .eq("id", gastoId)
    .eq("obra_id", obraId)
    .maybeSingle();
  if (!data || data.tipo_gasto !== "Materiales") return null;
  return {
    id: data.id,
    esAcopio: data.es_acopio,
    rubro: data.rubros?.nombre ?? "",
    titulo: `${data.proveedores?.nombre ?? data.concepto ?? "Compra"} · ${textoDeComprobante(data)}`,
  };
}
