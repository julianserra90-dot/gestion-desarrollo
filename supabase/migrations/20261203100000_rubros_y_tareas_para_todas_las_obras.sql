-- ============================================================================
-- Lo que se crea en una obra queda para todas.
--
-- Decidido con el usuario el 01/12/2026: un rubro o una tarea creados en una
-- obra tienen que aparecer en las demás. No para usarlos —entran sin marcar—
-- sino para que estén en la lista el día que hagan falta. Así se va armando
-- una sola base de rubros y tareas en vez de una por obra.
--
-- Hasta ahora:
--   * Rubros: cada obra tiene su copia de la plantilla (obra_id null). Uno
--     creado a mano quedaba "sólo en esta obra", y las obras nuevas no lo
--     recibían.
--   * Tareas: el catálogo (`tareas`) ya era común, pero el "ítem propio" del
--     cómputo era una fila de `computo_items` con `tarea_id` null: vivía en
--     una sola obra.
--
-- Ahora:
--   1. Un rubro nuevo en una obra se suma a la plantilla y, sin marcar, a
--      todas las demás obras. Las obras nuevas lo reciben por la plantilla.
--   2. Una tarea nueva del cómputo entra al catálogo con el rubro de la obra
--      por nombre, y la fila de la obra queda enganchada a ella. Las demás
--      obras la ven en "Agregar tareas" para tildarla.
--   3. Lo que ya existía se reparte igual: rubros de cada obra a todas, e
--      ítems propios al catálogo con su desglose como composición.
--
-- Va en la base, con disparadores `security definer`, y no en el código: el
-- catálogo de tareas y la plantilla de rubros sólo los escribe un
-- administrador, y quien carga el cómputo de una obra puede no serlo. Además
-- cubre todos los caminos que crean rubros (la solapa Rubros, el tilde de una
-- tarea cuyo rubro la obra no tenía) sin repetir la regla en cada uno.
--
-- Lo que sigue siendo de cada obra: marcar o desmarcar, renombrar y borrar un
-- rubro; el nombre, la unidad, la cantidad y el desglose de una tarea en su
-- cómputo.
-- ============================================================================


-- ======================== 1. Rubros que ya existen =========================

-- a) A la plantilla, los nombres que alguna obra tiene y la plantilla no.
--    Se compara sin mayúsculas para no sumar "Instalación sanitaria" al lado de
--    "Instalación Sanitaria"; de los que se escriben distinto queda uno.
with nuevos as (
  select distinct on (lower(r.nombre))
    r.nombre, r.orden, r.usa_materiales, r.usa_mano_obra, r.usa_mano_obra_y_materiales, r.usa_administrativo
  from rubros r
  where r.obra_id is not null
    and not exists (
      select 1 from rubros c
      where c.obra_id is null and lower(c.nombre) = lower(r.nombre)
    )
  order by lower(r.nombre), r.activo desc, r.orden
),
ultimo as (
  select coalesce(max(orden), 0) as orden from rubros where obra_id is null
)
insert into rubros (
  nombre, orden, obra_id, activo,
  usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo
)
select
  n.nombre,
  u.orden + row_number() over (order by n.orden, n.nombre),
  null, false,
  n.usa_materiales, n.usa_mano_obra, n.usa_mano_obra_y_materiales, n.usa_administrativo
from nuevos n
cross join ultimo u;

-- b) A cada obra, lo de la plantilla que le falta. Entra sin marcar: no
--    aparece en los desplegables hasta que alguien lo elija.
insert into rubros (
  nombre, orden, obra_id, activo,
  usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo
)
select
  c.nombre, c.orden, o.id, false,
  c.usa_materiales, c.usa_mano_obra, c.usa_mano_obra_y_materiales, c.usa_administrativo
from rubros c
cross join obras o
where c.obra_id is null
  and not exists (
    select 1 from rubros r
    where r.obra_id = o.id and lower(r.nombre) = lower(c.nombre)
  );

-- c) El sembrado de las obras nuevas copiaba los tipos sin `usa_administrativo`.
--    Un rubro que lleva sólo eso —"Gastos Administrativos"— rompía
--    `rubros_algun_tipo` y, con él, el alta de la obra. Hasta ahora no pasaba
--    porque la plantilla no tenía ninguno así; con el reparto de arriba, sí.
create or replace function sembrar_rubros_de_obra()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into rubros (
    nombre, orden, obra_id, activo,
    usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo
  )
  select
    nombre, orden, new.id, false,
    usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo
  from rubros
  where obra_id is null;

  return new;
end;
$$;


-- ===================== 2. Ítems propios que ya existen =====================
-- Cada ítem propio pasa al catálogo. Dos obras con "Cartel de obra" en el
-- mismo rubro dan una sola tarea, y si el catálogo ya tenía una con ese
-- nombre en ese rubro se usa ésa.

create temporary table propias on commit drop as
select
  ci.id                       as item_id,
  ci.obra_id,
  ci.creado_en,
  lower(r.nombre)             as k_rubro,
  lower(btrim(ci.nombre))     as k_nombre,
  r.nombre                    as rubro,
  ci.subrubro,
  btrim(ci.nombre)            as nombre,
  ci.unidad
from computo_items ci
join rubros r on r.id = ci.rubro_id
where ci.tarea_id is null;

-- Uno por tarea: el más viejo es el que pone nombre, unidad y composición.
create temporary table grupos on commit drop as
select distinct on (k_rubro, k_nombre)
  k_rubro, k_nombre, item_id as representante, rubro, subrubro, nombre, unidad,
  null::uuid as tarea_id
from propias
order by k_rubro, k_nombre, creado_en, item_id;

update grupos g
set tarea_id = (
  select t.id from tareas t
  where lower(t.rubro) = g.k_rubro and lower(btrim(t.nombre)) = g.k_nombre
  order by t.madre_id nulls first, t.orden
  limit 1
);

do $$
declare
  g         record;
  v_rubro   text;
  v_orden   integer;
  v_tarea   uuid;
begin
  for g in select * from grupos where tarea_id is null order by rubro, nombre loop
    -- El rubro se escribe como ya está en el catálogo, si está.
    select t.rubro, max(t.orden)
      into v_rubro, v_orden
    from tareas t
    where lower(t.rubro) = g.k_rubro
    group by t.rubro
    order by count(*) desc
    limit 1;

    insert into tareas (rubro, subrubro, nombre, unidad, orden)
    values (coalesce(v_rubro, g.rubro), g.subrubro, g.nombre, g.unidad, coalesce(v_orden, 0) + 1)
    returning id into v_tarea;

    -- Su desglose en la obra pasa a ser la composición de modelo, así las
    -- demás obras la tildan con precio y no en cero.
    insert into tarea_desglose (
      tarea_id, tipo, descripcion, unidad, cantidad, precio_unitario,
      consumo, consumo_unidad, material_id, orden
    )
    select
      v_tarea, d.tipo, d.descripcion, d.unidad, d.cantidad, d.precio_unitario,
      d.consumo, d.consumo_unidad, d.material_id, d.orden
    from computo_item_desglose d
    where d.item_id = g.representante;

    update grupos
    set tarea_id = v_tarea
    where k_rubro = g.k_rubro and k_nombre = g.k_nombre;
  end loop;
end;
$$;

-- Cada ítem queda enganchado a su tarea. Una obra entra una sola vez por tarea
-- (`computo_items_tarea_unica`): si tenía dos ítems propios con el mismo
-- nombre en el mismo rubro, o ya tenía tildada la del catálogo, el que sobra
-- queda como estaba, propio.
update computo_items ci
set tarea_id = x.tarea_id
from (
  select distinct on (p.obra_id, g.tarea_id) p.item_id, g.tarea_id
  from propias p
  join grupos g using (k_rubro, k_nombre)
  where not exists (
    select 1 from computo_items c2
    where c2.obra_id = p.obra_id and c2.tarea_id = g.tarea_id
  )
  order by p.obra_id, g.tarea_id, p.creado_en, p.item_id
) x
where ci.id = x.item_id;


-- ====================== 3. Rubros nuevos, de acá en más =====================

create or replace function repartir_rubro_nuevo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_orden integer;
begin
  -- Sólo el rubro que se crea en una obra. Los que inserta esta misma función,
  -- o el sembrado de una obra nueva, vienen anidados y no se reparten de nuevo.
  if new.obra_id is null or pg_trigger_depth() > 1 then
    return null;
  end if;

  select orden into v_orden
  from rubros
  where obra_id is null and lower(nombre) = lower(new.nombre)
  limit 1;

  if v_orden is null then
    select coalesce(max(orden), 0) + 1 into v_orden from rubros where obra_id is null;

    insert into rubros (
      nombre, orden, obra_id, activo,
      usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo
    )
    values (
      new.nombre, v_orden, null, false,
      new.usa_materiales, new.usa_mano_obra, new.usa_mano_obra_y_materiales, new.usa_administrativo
    );
  end if;

  insert into rubros (
    nombre, orden, obra_id, activo,
    usa_materiales, usa_mano_obra, usa_mano_obra_y_materiales, usa_administrativo
  )
  select
    c.nombre, c.orden, o.id, false,
    c.usa_materiales, c.usa_mano_obra, c.usa_mano_obra_y_materiales, c.usa_administrativo
  from rubros c
  cross join obras o
  where c.obra_id is null
    and lower(c.nombre) = lower(new.nombre)
    and o.id <> new.obra_id
    and not exists (
      select 1 from rubros r
      where r.obra_id = o.id and lower(r.nombre) = lower(new.nombre)
    );

  return null;
end;
$$;

comment on function repartir_rubro_nuevo() is
  'Un rubro creado en una obra se suma a la plantilla y, sin marcar, a todas las demás obras.';

create trigger rubros_repartir_a_todas_las_obras
  after insert on rubros
  for each row execute function repartir_rubro_nuevo();


-- ===================== 4. Tareas nuevas, de acá en más ======================

create or replace function sumar_tarea_al_catalogo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rubro          text;
  v_rubro_catalogo text;
  v_orden          integer;
  v_tarea          uuid;
begin
  if new.tarea_id is not null then
    return new;
  end if;

  select nombre into v_rubro from rubros where id = new.rubro_id;
  if v_rubro is null then
    return new;  -- el chequeo de coherencia se ocupa de esto
  end if;

  new.nombre := btrim(new.nombre);

  -- Si el catálogo ya tiene una con ese nombre en ese rubro, es ésa.
  select t.id into v_tarea
  from tareas t
  where lower(t.rubro) = lower(v_rubro)
    and lower(btrim(t.nombre)) = lower(new.nombre)
  order by t.madre_id nulls first, t.orden
  limit 1;

  if v_tarea is not null then
    if exists (
      select 1 from computo_items
      where obra_id = new.obra_id and tarea_id = v_tarea
    ) then
      raise exception 'La tarea "%" ya está en el cómputo de esta obra.', new.nombre
        using errcode = '23505';
    end if;
  else
    select t.rubro, max(t.orden)
      into v_rubro_catalogo, v_orden
    from tareas t
    where lower(t.rubro) = lower(v_rubro)
    group by t.rubro
    order by count(*) desc
    limit 1;

    insert into tareas (rubro, subrubro, nombre, unidad, orden)
    values (coalesce(v_rubro_catalogo, v_rubro), new.subrubro, new.nombre, new.unidad, coalesce(v_orden, 0) + 1)
    returning id into v_tarea;
  end if;

  new.tarea_id := v_tarea;
  return new;
end;
$$;

comment on function sumar_tarea_al_catalogo() is
  'Una tarea creada en el cómputo de una obra entra al catálogo común y la fila de la obra queda enganchada a ella.';

-- Va después de `computo_items_coherentes` (los before se disparan por orden
-- alfabético): primero se confirma que el rubro es de la obra.
create trigger computo_items_suman_al_catalogo
  before insert on computo_items
  for each row execute function sumar_tarea_al_catalogo();
