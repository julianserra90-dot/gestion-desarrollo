import AppShell from "@/components/AppShell";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import TablaDeUnidades from "@/components/TablaDeUnidades";
import Ventas3D from "@/components/Ventas3D";
import * as ui from "@/components/ui";
import { getCostoDelM2DeVenta } from "@/lib/beneficio-de-la-obra";
import { formatM2, formatUSD } from "@/lib/format";
import { getObraPorSlug } from "@/lib/obras";
import { getEdificioDeVenta, getUnidadesDeLaObra } from "@/lib/unidades-de-la-obra";
import { formaDePrecio, pisoCorto, precioDeUnidad } from "@/lib/unidades-funcionales";
import { borrarUnidad, guardarUnidad, subirImagenDeUnidad } from "./actions";

/**
 * Las unidades funcionales de la obra: cada departamento, cochera o local con
 * lo que mide, su precio, su estado y su comprador.
 *
 * Las unidades y sus m² **salen del plano** (las superficies de venta de cada
 * planta dicen de qué unidad son); acá se carga lo que el plano no sabe. El
 * comprador es su ficha de Inversores, con sus pagos: lo cobrado sale de ahí.
 */
export default async function UnidadesPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string }>;
  /** `unidad`: la que se abre elegida en el 3D, desde la ficha de su comprador. */
  searchParams: Promise<{ unidad?: string }>;
}) {
  const { obraId } = await params;
  const { unidad } = await searchParams;
  const obra = await getObraPorSlug(obraId);
  if (!obra) return <AppShell>Obra no encontrada</AppShell>;

  const [{ enElPlano, fueraDelPlano, compradores, pisos, plantas }, costoM2Venta] = await Promise.all([
    getUnidadesDeLaObra(obra),
    getCostoDelM2DeVenta(obra),
  ]);
  const edificio = await getEdificioDeVenta(obra, plantas, pisos);
  const valorM2 = obra.valor_venta_m2_usd === null ? null : Number(obra.valor_venta_m2_usd);

  const precioDe = (f: (typeof enElPlano)[number]) =>
    precioDeUnidad(f.datos, f.delPlano?.medida ?? null, valorM2, costoM2Venta);
  const vendidas = enElPlano.filter((f) => f.datos.estado === "Vendida");
  const aVender = enElPlano.filter((f) => f.datos.estado === "Disponible" || f.datos.estado === "Reservada");
  const suma = (lista: typeof enElPlano) => lista.reduce((t, f) => t + (precioDe(f) ?? 0), 0);
  const compradoresDeVendidas = new Set(vendidas.map((f) => f.datos.compradorId).filter(Boolean));
  const cobrado = compradores
    .filter((c) => compradoresDeVendidas.has(c.id))
    .reduce((t, c) => t + c.aportadoUsd, 0);
  const m2Venta = enElPlano.reduce((t, f) => t + (f.delPlano?.medida.venta ?? 0), 0);

  const hay3D = edificio.pisos.length > 0 && enElPlano.some((f) => f.delPlano?.piso !== null);

  return (
    <AppShell sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="unidades" />}>
      <ObraHeader obra={obra} activeSection="unidades" ocultarNav />

      <section style={ui.sectionHeader}>
        <p style={ui.eyebrow}>Control de obra</p>
        <h2 style={ui.pageTitle}>Unidades</h2>
      </section>

      {/* Con el 3D, estos números van en su panel: así se ve entero al entrar. */}
      {!hay3D && (
        <section style={ui.statsGrid}>
          <div style={ui.statCard}>
            <p style={ui.label}>Vendidas</p>
            <h3 style={ui.statNumber}>
              {vendidas.length} de {enElPlano.length}
            </h3>
            <p style={ui.note}>{formatM2(m2Venta)} de venta</p>
          </div>
          <div style={ui.statCard}>
            <p style={ui.label}>Vendido</p>
            <h3 style={ui.statNumber}>{formatUSD(suma(vendidas))}</h3>
          </div>
          <div style={ui.statCard}>
            <p style={ui.label}>Cobrado de lo vendido</p>
            <h3 style={ui.statNumber}>{formatUSD(cobrado)}</h3>
          </div>
          <div style={ui.statCard}>
            <p style={ui.label}>Por vender</p>
            <h3 style={ui.statNumber}>{formatUSD(suma(aVender))}</h3>
            <p style={ui.note}>
              {aVender.length} {aVender.length === 1 ? "unidad" : "unidades"}
            </p>
          </div>
        </section>
      )}

      {hay3D && (
        <Ventas3D
          edificio={edificio}
          resumen={{
            vendidas: vendidas.length,
            total: enElPlano.length,
            m2Venta,
            vendidoUsd: suma(vendidas),
            cobradoUsd: cobrado,
            porVenderUsd: suma(aVender),
            aVender: aVender.length,
          }}
          obraSlug={obra.slug}
          inicial={unidad ?? null}
          unidades={enElPlano.flatMap((f) => {
            const u = f.delPlano;
            if (!u) return [];
            const comprador = compradores.find((c) => c.id === f.datos.compradorId) ?? null;
            return [
              {
                clave: f.clave,
                rotulo: u.rotulo,
                piso: u.piso,
                plantaId: u.plantaId,
                superficies: u.superficies,
                tipo: f.datos.tipo,
                estado: f.datos.estado,
                medida: u.medida,
                precio: precioDe(f),
                forma: formaDePrecio(f.datos),
                comprador: comprador && {
                  id: comprador.id,
                  nombre: comprador.nombreCompleto,
                  aportadoUsd: comprador.aportadoUsd,
                  restaUsd: comprador.restaUsd,
                  sinCompromiso: comprador.sinCompromiso,
                },
              },
            ];
          })}
        />
      )}

      <TablaDeUnidades
        obraId={obra.id}
        obraSlug={obra.slug}
        valorM2={valorM2}
        costoM2Venta={costoM2Venta}
        filas={enElPlano.map((f) => ({ clave: f.clave, rotulo: f.delPlano!.rotulo, medida: f.delPlano!.medida, datos: f.datos }))}
        fuera={fueraDelPlano.map((f) => ({
          clave: f.clave,
          rotulo: [pisoCorto(pisos.find((p) => p.numero === f.datos.piso) ?? null), f.datos.nombre]
            .filter(Boolean)
            .join(" "),
          medida: null,
          datos: f.datos,
        }))}
        compradores={compradores.map((c) => ({
          id: c.id,
          nombre: c.nombreCompleto,
          tipo: c.tipo,
          aportadoUsd: c.aportadoUsd,
          restaUsd: c.restaUsd,
          sinCompromiso: c.sinCompromiso,
        }))}
        guardar={guardarUnidad}
        borrar={borrarUnidad}
        subirImagen={subirImagenDeUnidad}
      />
    </AppShell>
  );
}
