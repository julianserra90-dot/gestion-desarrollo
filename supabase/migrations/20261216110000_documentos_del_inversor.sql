-- =============================================================================
-- Los documentos de un inversor o comprador (pedido del usuario, 15/12/2026:
-- "en cada solapa de comprador hay que armar en la ficha una sección donde
-- cargar por ejemplo el boleto de compraventa, quizás factura de compra y
-- escritura. Eso para comprador o inversor").
--
-- Cada fila es un archivo en Drive (carpeta "Inversores y compradores /
-- <nombre>") con qué documento es. Puede haber más de uno del mismo tipo:
-- un boleto con anexos, varias facturas.
-- =============================================================================

create table inversor_documentos (
  id              uuid primary key default gen_random_uuid(),
  obra_id         uuid not null references obras(id) on delete cascade,
  inversor_id     uuid not null references inversores(id) on delete cascade,
  tipo            text not null
    check (tipo in ('Boleto de compraventa', 'Factura de compra', 'Escritura', 'Otro')),
  drive_file_id   text not null,
  nombre          text not null,
  mime_type       text,
  tamano          bigint,
  creado_por      uuid default auth.uid(),
  creado_en       timestamptz not null default now()
);

create index on inversor_documentos (inversor_id, creado_en);
create index on inversor_documentos (obra_id);
create unique index on inversor_documentos (drive_file_id);

comment on table inversor_documentos is
  'Documentos de la ficha de un inversor o comprador (boleto, factura, escritura), guardados en Drive.';

alter table inversor_documentos enable row level security;

create policy inversor_documentos_select on inversor_documentos for select to authenticated
  using (puede_ver_obra(obra_id));

create policy inversor_documentos_admin on inversor_documentos for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
