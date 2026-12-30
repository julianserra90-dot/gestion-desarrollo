import AppShell from "@/components/AppShell";
import EditorPlanta from "@/components/EditorPlanta";
import ObraHeader from "@/components/ObraHeader";
import ObraSidebar from "@/components/ObraSidebar";
import { getObraPorSlug } from "@/lib/obras";
import { metrosPorPixel } from "@/lib/planta-dibujo";
import { vigasDelPisoDeArriba } from "@/lib/planta-estructura";
import { medirSuperficies, porcentajesDeLaObra, sumarMedidas } from "@/lib/planta-superficies";
import {
  getCapasDisponibles,
  getPisos,
  getPlanta,
  getPlantas,
  getTareasPorMetro,
  getTareasDelCatalogo,
  getTiposDeAberturaDeObra,
  getTiposDeMuro,
  getTiposDeMuroDeObra,
} from "@/lib/plantas";
import {
  eliminarPlanta,
  eliminarTipoDeMuro,
  girarPlano,
  guardarPisos,
  guardarPlanta,
  guardarTipoDeAbertura,
  guardarTipoDeMuro,
  pasarCapasAlDibujo,
  sumarColumnaAPlanta,
} from "../actions";

export default async function PlantaPage({
  params,
}: {
  params: Promise<{ obraId: string; plantaId: string }>;
}) {
  const { obraId, plantaId } = await params;
  const obra = await getObraPorSlug(obraId);

  if (!obra) {
    return <AppShell>Obra no encontrada</AppShell>;
  }

  // El id llega por la URL y no tiene por qué ser de esta obra.
  const [
    planta,
    capasDisponibles,
    tiposDeMuro,
    pisos,
    plantas,
    tiposDeLaObra,
    tareasPorMetro,
    tiposDeAbertura,
    tareasDelCatalogo,
  ] = await Promise.all([
    getPlanta(plantaId),
    getCapasDisponibles(),
    getTiposDeMuro(),
    getPisos(obra.id),
    getPlantas(obra.id),
    getTiposDeMuroDeObra(obra.id),
    getTareasPorMetro(),
    getTiposDeAberturaDeObra(obra.id),
    getTareasDelCatalogo(),
  ]);

  if (!planta || planta.obraId !== obra.id) {
    return (
      <AppShell
        sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="plantas" />}
      >
        <ObraHeader obra={obra} activeSection="plantas" ocultarNav />
        Planta no encontrada
      </AppShell>
    );
  }

  // Lo que se vende en las otras plantas, por sus pisos iguales: con lo de
  // ésta, que el editor mide en vivo, da el total de la obra.
  const porcentajes = porcentajesDeLaObra(obra);
  const otras = plantas.filter(
    (p) => p.id !== planta.id && p.dibujo.superficies.length > 0 && metrosPorPixel(p.escala) !== null
  );
  const deLasOtras = sumarMedidas(
    otras.map((p) => medirSuperficies(p.dibujo.superficies, metrosPorPixel(p.escala)!, porcentajes, p.repeticiones))
  );

  // Sin la cabecera de la obra: el editor es una mesa de trabajo y ocupa la
  // ventana entera. El "← Volver" y el nombre de la planta van en su barra.
  return (
    <AppShell
      pantallaCompleta
      sidebar={<ObraSidebar obraSlug={obra.slug} activeSection="plantas" />}
    >
      <EditorPlanta
        planta={{
          id: planta.id,
          nombre: planta.nombre,
          altura: planta.altura,
          repeticiones: planta.repeticiones,
          // El editor no sabe de Drive: pide la imagen por la ruta que
          // verifica el permiso sobre la obra, como cualquier archivo.
          imagen: {
            url: `/archivos/${planta.imagen.driveId}`,
            ancho: planta.imagen.ancho,
            alto: planta.imagen.alto,
            pxPorPunto: planta.imagen.pxPorPunto,
          },
          lineas: planta.lineasDriveId ? `/archivos/${planta.lineasDriveId}` : null,
          escala: planta.escala,
          dibujo: planta.dibujo,
        }}
        slug={obra.slug}
        guardar={guardarPlanta}
        girarPlano={girarPlano.bind(null, obra.slug, planta.id)}
        eliminar={eliminarPlanta}
        capasDisponibles={capasDisponibles}
        tiposDeMuro={tiposDeMuro}
        pisosDeObra={pisos}
        plantasDeObra={plantas.map((p) => ({
          id: p.id,
          nombre: p.nombre,
          conGuia: p.dibujo.guia !== null,
          escala: p.escala,
          ancho: p.imagen.ancho,
          alto: p.imagen.alto,
          pxPorPunto: p.imagen.pxPorPunto,
          // Para calcar contra ella hace falta su escala y su punto guía: con
          // eso se la superpone a ésta en metros, por el punto guía.
          calco:
            p.id !== planta.id && p.escala && p.dibujo.guia
              ? {
                  muros: p.dibujo.muros,
                  ambientes: p.dibujo.ambientes.map((a) => a.puntos),
                  guia: p.dibujo.guia,
                  giro: p.dibujo.giro,
                  imagen: { url: `/archivos/${p.imagen.driveId}`, ancho: p.imagen.ancho, alto: p.imagen.alto },
                  lineas: p.lineasDriveId ? `/archivos/${p.lineasDriveId}` : null,
                }
              : null,
        }))}
        // Las vigas del piso de arriba, en el edificio: el editor las lleva a
        // su plano con el punto guía y la escala que tenga en ese momento, y
        // ahí cortan los troncos de las bases.
        vigasDeArriba={vigasDelPisoDeArriba(planta.id, plantas, pisos)}
        sumarColumnaA={sumarColumnaAPlanta.bind(null, planta.id)}
        guardarPisos={guardarPisos.bind(null, obra.slug, obra.id)}
        tiposDeLaObra={tiposDeLaObra}
        tareasPorMetro={tareasPorMetro}
        guardarTipo={guardarTipoDeMuro.bind(null, obra.id)}
        eliminarTipo={eliminarTipoDeMuro.bind(null, obra.id)}
        pasarCapas={pasarCapasAlDibujo.bind(null, obra.id)}
        tiposDeAberturaDeLaObra={tiposDeAbertura}
        guardarTipoDeAberturaEnLaObra={guardarTipoDeAbertura.bind(null, obra.id)}
        tareasDelCatalogo={tareasDelCatalogo}
        venta={{
          porcentajes,
          otras: { venta: deLasOtras.venta, obra: deLasOtras.obra, lote: deLasOtras.lote },
          hayEnOtras: otras.length > 0,
          // Una casa en dúplex es la misma unidad en planta baja y alta: las
          // de las otras plantas se ofrecen para elegir sin tipear.
          unidades: plantas
            .filter((p) => p.id !== planta.id)
            .flatMap((p) => p.dibujo.superficies.map((s) => s.unidad.trim()))
            .filter(Boolean),
          manual: {
            venta: obra.sup_venta_m2 ? Number(obra.sup_venta_m2) : null,
            obra: obra.sup_construccion_m2 ? Number(obra.sup_construccion_m2) : null,
          },
        }}
      />
    </AppShell>
  );
}
