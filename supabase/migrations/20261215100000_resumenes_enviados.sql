-- =============================================================================
-- El registro de los resúmenes que se le mandan a un inversor o comprador
-- (pedido del usuario, 15/12/2026: "de cada ficha se pueda ir armando un
-- resumen en 3D para enviarle, y que se pueda tener un registro también. Lo
-- mismo para los contratistas de las obras o proveedores").
--
-- Cada fila es una foto de cómo estaba la cuenta el día que se generó: los
-- datos tal cual (`datos`) y la imagen del 3D con su unidad (`imagen`). Así
-- se vuelve a abrir igual que se mandó, aunque después la cuenta cambie.
-- =============================================================================

create table resumenes_enviados (
  id           uuid primary key default gen_random_uuid(),
  obra_id      uuid not null references obras(id) on delete cascade,
  -- De quién es: una ficha de inversores o un proveedor (contratista o
  -- proveedor del catálogo), una de las dos.
  inversor_id  uuid references inversores(id) on delete cascade,
  proveedor_id uuid references proveedores(id) on delete cascade,
  -- La cuenta, las cuotas, las unidades y los cobros de ese día.
  datos        jsonb not null,
  -- El 3D, como imagen (data URL). Null si sus unidades no están en el plano.
  imagen       text,
  creado_por   uuid default auth.uid(),
  creado_en    timestamptz not null default now(),
  check (num_nonnulls(inversor_id, proveedor_id) = 1)
);

create index on resumenes_enviados (inversor_id, creado_en desc);
create index on resumenes_enviados (proveedor_id, creado_en desc);
create index on resumenes_enviados (obra_id);

comment on table resumenes_enviados is
  'Resúmenes de cuenta generados para un inversor, comprador, contratista o proveedor: la foto de ese día, para tener registro de lo enviado.';

alter table resumenes_enviados enable row level security;

create policy resumenes_enviados_select on resumenes_enviados for select to authenticated
  using (puede_ver_obra(obra_id));

create policy resumenes_enviados_admin on resumenes_enviados for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
