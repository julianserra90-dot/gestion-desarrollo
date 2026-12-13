-- ============================================================================
-- Las unidades funcionales: departamentos, cocheras, locales.
--
-- Pedido del usuario el 13/12/2026: una administración de desarrollos "tipo
-- BIM, que todo esté vinculado". Las unidades **salen del plano**: cada
-- superficie de venta dice de qué unidad es ("A", en `dibujo.superficies`) y
-- una planta tipo la repite en cada piso que la usa. Lo que mide cada una se
-- calcula de los dibujos, no se guarda acá.
--
-- Acá va lo que no sale del plano: qué es, en qué estado está, el precio si
-- no es el calculado y quién la compró. Una fila por unidad que se tocó,
-- reconocida por su piso y su nombre: si el plano cambia y la unidad sigue,
-- encuentra su fila; si desaparece, la fila queda a la vista para decidir.
-- ============================================================================

create table unidades (
  id            uuid primary key default gen_random_uuid(),
  obra_id       uuid not null references obras(id) on delete cascade,
  -- El número de piso (0 la planta baja), o null si su planta no está en la
  -- definición de pisos.
  piso          integer,
  -- Como se escribió en el plano: "A", "Cochera 3".
  nombre        text not null check (btrim(nombre) <> ''),
  tipo          text not null default 'Departamento'
    check (tipo in ('Departamento', 'Cochera', 'Local', 'Oficina', 'Baulera', 'Otro')),
  estado        text not null default 'Disponible'
    check (estado in ('Disponible', 'Reservada', 'Vendida', 'No a la venta')),
  -- Null: el que sale de sus m² de venta por el valor del m² de la obra.
  precio_usd    numeric(14, 2) check (precio_usd is null or precio_usd >= 0),
  -- La ficha del comprador, con sus pagos. Si se borra la ficha, la unidad
  -- queda sin comprador, no se borra.
  comprador_id  uuid references inversores(id) on delete set null,
  observaciones text,
  creado_en     timestamptz not null default now()
);

-- Una fila por unidad: el mismo piso y el mismo nombre, sin mirar mayúsculas
-- ni espacios, son la misma ("A" y "a ").
create unique index unidades_sin_repetir
  on unidades (obra_id, coalesce(piso, -100000), lower(btrim(nombre)));

create index on unidades (comprador_id);

comment on table unidades is
  'Lo cargado de cada unidad funcional (estado, precio, comprador). Las unidades y sus m² salen de las superficies de venta de las plantas.';

alter table unidades enable row level security;

-- Como los inversores: se ve si se puede ver la obra, lo toca el administrador.
create policy unidades_select on unidades for select to authenticated
  using (puede_ver_obra(obra_id));

create policy unidades_admin on unidades for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
