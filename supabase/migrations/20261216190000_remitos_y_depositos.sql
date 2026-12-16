-- ===========================================================================
-- Remitos y depósitos: qué entró de cada compra, y dónde está
-- ===========================================================================
--
-- Hasta acá cada compra de materiales cargaba la factura y su detalle, y sólo
-- los acopios registraban lo que iba entrando (retiros con fecha). Faltaba el
-- control de toda compra: de esta factura, qué llegó y qué quedó pendiente; y
-- lo que se compra, se recibe y queda guardado en un depósito antes de ir a la
-- obra (los artefactos sanitarios, por ejemplo).
--
-- 1. **Depósitos** (`depositos`): una lista para todas las obras, como el
--    catálogo de proveedores. Lo guardado sigue siendo de la obra que lo pagó.
--
-- 2. **Remitos**: los retiros del acopio pasan a ser los remitos de cualquier
--    compra. La tabla conserva su nombre (`acopio_retiros`, con sus items en
--    `acopio_retiro_items`) para no romper nada de lo cargado; ahora lleva el
--    número del remito, su archivo y dónde se entregó (`deposito_id`; null =
--    en la obra). `automatico` marca el que crea la app cuando el gasto se
--    carga con "Entró todo": se rehace cada vez que se guarda el gasto.
--
-- 3. **Traslados** (`traslados`, `traslado_items`): de un depósito a la obra.
--    Cada item dice de qué compra sale (`gasto_id`), para que todo lo que
--    entra a la obra se pueda seguir hasta su factura.
--
-- Las compras de materiales ya cargadas (no acopios) se dan por entregadas en
-- la obra el día de la compra, con un remito automático: es lo que se venía
-- dando por hecho. Si alguna no llegó entera, se corrige desde su ficha.

create table depositos (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null unique check (btrim(nombre) <> ''),
  direccion  text,
  creado_en  timestamptz not null default now()
);

comment on table depositos is
  'Dónde se guarda material antes de llevarlo a la obra. Uno para todas las obras.';

alter table acopio_retiros
  add column numero           text,
  add column deposito_id      uuid references depositos(id) on delete restrict,
  add column automatico       boolean not null default false,
  add column archivo_drive_id text,
  add column archivo_nombre   text,
  add column archivo_mime     text,
  add column archivo_tamano   bigint;

comment on table acopio_retiros is
  'Los remitos de una compra de materiales (antes, sólo los retiros de un acopio).';
comment on column acopio_retiros.deposito_id is
  'Dónde se entregó: un depósito, o null si fue en la obra.';
comment on column acopio_retiros.automatico is
  'Lo creó la app al cargar el gasto con "Entró todo"; se rehace al guardarlo.';

create index on acopio_retiros (deposito_id);

create table traslados (
  id               uuid primary key default gen_random_uuid(),
  obra_id          uuid not null references obras(id) on delete cascade,
  deposito_id      uuid not null references depositos(id) on delete restrict,
  fecha            date not null,
  numero           text,
  observaciones    text,
  archivo_drive_id text,
  archivo_nombre   text,
  archivo_mime     text,
  archivo_tamano   bigint,
  creado_en        timestamptz not null default now()
);

create index on traslados (obra_id, fecha);
create index on traslados (deposito_id);

create table traslado_items (
  id           uuid primary key default gen_random_uuid(),
  traslado_id  uuid not null references traslados(id) on delete cascade,
  -- De qué compra sale lo que se lleva. Borrar la compra se lleva el renglón.
  gasto_id     uuid not null references gastos(id) on delete cascade,
  material_id  uuid not null references materiales(id) on delete restrict,
  cantidad     numeric(14, 3) not null check (cantidad > 0),
  orden        integer not null default 0
);

create index on traslado_items (traslado_id);
create index on traslado_items (gasto_id);

-- ============================ Lo ya cargado =================================

with nuevos as (
  insert into acopio_retiros (gasto_id, fecha, automatico)
  select g.id, g.fecha, true
  from gastos g
  where g.tipo_gasto = 'Materiales'
    and not g.es_acopio
    and exists (select 1 from gasto_materiales m where m.gasto_id = g.id)
    and not exists (select 1 from acopio_retiros r where r.gasto_id = g.id)
  returning id, gasto_id
)
insert into acopio_retiro_items (retiro_id, material_id, cantidad, orden)
select n.id, m.material_id, m.cantidad, m.orden
from nuevos n
join gasto_materiales m on m.gasto_id = n.gasto_id;

-- ================================== RLS =====================================

alter table depositos enable row level security;
alter table traslados enable row level security;
alter table traslado_items enable row level security;

-- Depósitos: como los proveedores, todos los leen; los carga el administrador.
create policy depositos_select on depositos for select to authenticated
  using (true);
create policy depositos_admin on depositos for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
create policy depositos_solo_asignados on depositos
  as restrictive for all to authenticated
  using ((select auth_tiene_acceso())) with check ((select auth_tiene_acceso()));

create policy traslados_select on traslados for select to authenticated
  using (puede_ver_obra(obra_id));
create policy traslados_admin on traslados for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
create policy traslados_solo_asignados on traslados
  as restrictive for all to authenticated
  using ((select auth_tiene_acceso())) with check ((select auth_tiene_acceso()));

create policy traslado_items_select on traslado_items for select to authenticated
  using (exists (
    select 1 from traslados t
    where t.id = traslado_items.traslado_id and puede_ver_obra(t.obra_id)
  ));
create policy traslado_items_admin on traslado_items for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
create policy traslado_items_solo_asignados on traslado_items
  as restrictive for all to authenticated
  using ((select auth_tiene_acceso())) with check ((select auth_tiene_acceso()));

notify pgrst, 'reload schema';
