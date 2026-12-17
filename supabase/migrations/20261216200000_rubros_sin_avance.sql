-- ============================================================================
-- Rubros que no llevan avance físico.
--
-- Gastos Administrativos, Impuestos, Asesor Estructural, los trámites y
-- gestiones municipales, el estudio de suelos y el terreno se pagan, pero no
-- se construyen: no hay nada que medir en obra. Aparecían en la solapa
-- Avances siempre en 0 % y, peor, entraban al avance general con su costo
-- como peso, así que una obra con el terreno cotizado parecía mucho más
-- atrasada de lo que estaba.
--
-- `lleva_avance` los saca de las dos cosas. Es una propiedad del rubro, no de
-- la obra —un trámite es trámite en cualquier obra—, así que se marca en
-- Rubros y Tareas y se guarda en todas las filas con ese nombre: la plantilla
-- y cada obra. Las cargas de avance que tuvieran quedan guardadas, como pasa
-- con un rubro desmarcado.
-- ============================================================================

alter table rubros add column lleva_avance boolean not null default true;

comment on column rubros.lleva_avance is
  'Si el rubro se sigue en Avances y pesa en el avance físico. Los trámites, impuestos y honorarios no.';

-- Comparando sin mayúsculas ni acentos: hay obras con "Tramites Municipales"
-- y el catálogo podría tenerlo con tilde.
update rubros
set lleva_avance = false
where translate(lower(nombre), 'áéíóú', 'aeiou') in (
  'gastos administrativos',
  'impuestos',
  'asesor estructural',
  'tramites municipales',
  'gestiones municipales',
  'estudio de suelos',
  'terreno'
);

-- ===================== Las obras nuevas lo heredan ==========================

create or replace function sembrar_rubros_de_obra()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into rubros (
    nombre, orden, obra_id, activo,
    usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo,
    lleva_avance
  )
  select
    nombre, orden, new.id, false,
    usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo,
    lleva_avance
  from rubros
  where obra_id is null;

  return new;
end;
$$;

-- ================ El avance del listado de obras, sin ellos =================
-- Igual que en 20261120120000, con un filtro más: `r.lleva_avance`. La misma
-- regla vive en `getAvancePorRubro` (lib/avances.ts).

create or replace view obra_resumen
with (security_invoker = on) as
select
  o.id                                as obra_id,
  o.slug,
  o.nombre,
  o.presupuesto,
  coalesce(g.total_gastado, 0)        as total_gastado,
  coalesce(a.avance_fisico, 0)        as avance_fisico,
  case when o.presupuesto > 0
       then round(coalesce(g.total_gastado, 0) * 100 / o.presupuesto)
       else 0 end                     as avance_financiero,
  coalesce(s.cant_socios, 0)          as cant_socios,
  coalesce(f.cant_fotos, 0)           as cant_fotos,
  coalesce(d.cant_documentos, 0)      as cant_documentos,
  coalesce(g.total_facturado, 0)      as total_facturado,
  coalesce(g.total_efectivo, 0)       as total_efectivo,
  coalesce(pr.aprobado, 0)            as presupuesto_aprobado
from obras o
left join lateral (
  select
    sum(monto)                                        as total_gastado,
    sum(monto) filter (where tipo_pago = 'Facturado') as total_facturado,
    sum(monto) filter (where tipo_pago = 'Efectivo')  as total_efectivo
  from gastos
  where obra_id = o.id
    and estado <> 'Anulado'
    and tipo_gasto <> 'Ajuste de saldo'
) g on true
left join lateral (
  select sum(monto) as aprobado
  from presupuestos
  where obra_id = o.id and estado = 'Aprobado'
) pr on true
left join lateral (
  select round(
           case when sum(x.peso) > 0
                then sum(x.acumulado * x.peso) / sum(x.peso)
                else avg(x.acumulado) end
         ) as avance_fisico
  from (
    select r.id,
           -- Un rubro pasado de 100 no infla el general: se corta ahí.
           least(coalesce(sum(av.porcentaje), 0), 100) as acumulado,
           -- La cotización aprobada si hay; si no, el cómputo estimado.
           case when coalesce(cot.aprobado, 0) > 0
                then cot.aprobado
                else coalesce(est.estimado, 0) end     as peso
    from rubros r
    left join avances av
      on av.rubro_id = r.id and av.obra_id = o.id
    left join lateral (
      select sum(p.monto) as aprobado
      from presupuestos p
      where p.rubro_id = r.id and p.obra_id = o.id and p.estado = 'Aprobado'
    ) cot on true
    left join lateral (
      select sum(
               ci.cantidad * (
                 ci.precio_materiales + ci.precio_mano_obra + ci.precio_integrado
               )
             ) as estimado
      from computo_items ci
      where ci.rubro_id = r.id and ci.obra_id = o.id
    ) est on true
    where r.obra_id = o.id and r.activo and r.lleva_avance
    group by r.id, cot.aprobado, est.estimado
  ) x
) a on true
left join lateral (
  select count(*) as cant_socios from obra_socios where obra_id = o.id
) s on true
left join lateral (
  select count(*) as cant_fotos
  from fotos f join foto_registros r on r.id = f.registro_id
  where r.obra_id = o.id
) f on true
left join lateral (
  select count(*) as cant_documentos from documentos where obra_id = o.id
) d on true;
