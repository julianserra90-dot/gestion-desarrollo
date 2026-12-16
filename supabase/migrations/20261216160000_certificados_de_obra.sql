-- ============================================================================
-- Certificados de obra (pedido del usuario, 16/12/2026: "las certificaciones
-- de obra vinculadas con los avances de los gremios para ir armando los pagos,
-- y ese valor del certificado vincularlo con el gasto").
--
-- Un certificado es de un contratista en una obra y de un período. Lleva un
-- renglón por cada rubro que el contratista tiene cotizado (mano de obra), con
-- cuánto se certifica en el período. El monto sale de lo cotizado por ese
-- porcentaje; los descuentos (fondo de reparo, anticipos) van en el
-- certificado. Lo pagado no se guarda: son los gastos que apuntan a él.
--
-- Borrador → Aprobado. "Pagado" no es un estado: se deriva de los gastos, como
-- todo total de la app. Aprobado queda fijo (lo cuidan los triggers de abajo):
-- es el papel que se le dio al contratista.
-- ============================================================================

create table certificados (
  id                uuid primary key default gen_random_uuid(),
  obra_id           uuid not null references obras(id) on delete cascade,
  proveedor_id      uuid not null references proveedores(id) on delete restrict,
  -- Correlativo por contratista en la obra: Certificado N.° 1, 2, 3...
  numero            int  not null check (numero > 0),
  desde             date not null,
  hasta             date not null,
  estado            text not null default 'Borrador'
                    check (estado in ('Borrador', 'Aprobado')),
  -- Lo que se le retiene de cada certificado y se le devuelve al terminar.
  -- Arranca en 0: sólo si se usa.
  fondo_reparo_pct  numeric(5, 2) not null default 0
                    check (fondo_reparo_pct between 0 and 100),
  -- Lo que se le había pagado sin certificado (un anticipo) y se descuenta acá,
  -- para que no se le pague dos veces.
  anticipo_descontado numeric(14, 2) not null default 0
                    check (anticipo_descontado >= 0),
  observaciones     text,
  aprobado_en       timestamptz,
  creado_por        uuid references perfiles(id) on delete set null,
  creado_en         timestamptz not null default now(),
  unique (obra_id, proveedor_id, numero),
  check (hasta >= desde)
);

create index on certificados (obra_id, proveedor_id);

create table certificado_rubros (
  id                uuid primary key default gen_random_uuid(),
  certificado_id    uuid not null references certificados(id) on delete cascade,
  rubro_id          uuid not null references rubros(id) on delete restrict,
  -- Lo cotizado al momento de certificar. Se copia, no se lee al vuelo: si
  -- después se aprueba otra cotización, el certificado ya entregado no cambia.
  cotizado          numeric(14, 2) not null check (cotizado >= 0),
  -- Lo certificado en los anteriores de este contratista en este rubro.
  avance_anterior   numeric(6, 2) not null default 0
                    check (avance_anterior between 0 and 100),
  -- Lo que se certifica en este período. Arranca con lo que dice Avances y se
  -- puede corregir: a veces se certifica menos de lo que el gremio dice.
  avance_periodo    numeric(6, 2) not null default 0
                    check (avance_periodo between 0 and 100),
  -- El acumulado que decía Avances a la fecha de cierre, para comparar.
  avance_cargado    numeric(6, 2),
  unique (certificado_id, rubro_id),
  check (avance_anterior + avance_periodo <= 100)
);

create index on certificado_rubros (rubro_id);

-- El pago de un certificado es un gasto común que dice cuál paga. Que uno con
-- pagos no se borre lo cuidan los triggers (sólo se paga un aprobado, y un
-- aprobado no se borra); `set null` es para que borrar la obra entera no se
-- trabe en el orden en que caen gastos y certificados.
alter table gastos
  add column certificado_id uuid references certificados(id) on delete set null;

create index on gastos (certificado_id);

-- ================================ Reglas ====================================

-- Un gasto sólo paga un certificado aprobado, de esa obra y de ese contratista.
create or replace function chequear_pago_de_certificado()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  c certificados%rowtype;
begin
  if new.certificado_id is null then
    return new;
  end if;

  select * into c from certificados where id = new.certificado_id;

  if not found then
    raise exception 'El certificado no existe.';
  end if;
  if c.obra_id <> new.obra_id or c.proveedor_id is distinct from new.proveedor_id then
    raise exception 'El certificado es de otro contratista o de otra obra.';
  end if;
  if c.estado <> 'Aprobado' then
    raise exception 'Sólo se paga un certificado aprobado.';
  end if;

  return new;
end;
$$;

create trigger gastos_pago_de_certificado
  before insert or update of certificado_id, obra_id, proveedor_id on gastos
  for each row execute function chequear_pago_de_certificado();

-- Aprobado queda fijo. Lo único que se puede hacer es volverlo a borrador, y
-- sólo si todavía no tiene pagos.
create or replace function chequear_certificado_fijo()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.estado = 'Aprobado' then
    if new.estado = 'Borrador' then
      if exists (select 1 from gastos where certificado_id = old.id) then
        raise exception 'El certificado ya tiene pagos: no puede volver a borrador.';
      end if;
    elsif (new.desde, new.hasta, new.fondo_reparo_pct, new.anticipo_descontado,
           new.numero, new.proveedor_id, new.obra_id)
       is distinct from
          (old.desde, old.hasta, old.fondo_reparo_pct, old.anticipo_descontado,
           old.numero, old.proveedor_id, old.obra_id) then
      raise exception 'Un certificado aprobado no se modifica. Volvelo a borrador primero.';
    end if;
  end if;
  return new;
end;
$$;

create trigger certificados_fijos
  before update on certificados
  for each row execute function chequear_certificado_fijo();

-- Un aprobado tampoco se borra: se vuelve a borrador (si no tiene pagos) y
-- recién ahí.
create or replace function chequear_certificado_no_se_borra()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Se está borrando la obra entera: ahí se va todo.
  if not exists (select 1 from obras where id = old.obra_id) then
    return old;
  end if;
  if old.estado = 'Aprobado' then
    raise exception 'Un certificado aprobado no se borra. Volvelo a borrador primero.';
  end if;
  return old;
end;
$$;

create trigger certificados_no_se_borran
  before delete on certificados
  for each row execute function chequear_certificado_no_se_borra();

create or replace function chequear_renglon_fijo()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  id_cert uuid := coalesce(new.certificado_id, old.certificado_id);
begin
  if exists (select 1 from certificados where id = id_cert and estado = 'Aprobado') then
    raise exception 'Un certificado aprobado no se modifica. Volvelo a borrador primero.';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger certificado_rubros_fijos
  before insert or update or delete on certificado_rubros
  for each row execute function chequear_renglon_fijo();

-- ================================== RLS =====================================
-- Como todo lo de una obra: lo lee quien ve la obra, lo escribe el admin. La
-- restrictiva de "sólo asignados" se agrega a mano: la migración que la puso
-- en todas las tablas corrió antes de que éstas existieran.

alter table certificados       enable row level security;
alter table certificado_rubros enable row level security;

create policy certificados_select on certificados for select to authenticated
  using (puede_ver_obra(obra_id));
create policy certificados_admin  on certificados for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
create policy certificados_solo_asignados on certificados
  as restrictive for all to authenticated
  using ((select auth_tiene_acceso())) with check ((select auth_tiene_acceso()));

create policy certificado_rubros_select on certificado_rubros for select to authenticated
  using (exists (
    select 1 from certificados c
    where c.id = certificado_rubros.certificado_id and puede_ver_obra(c.obra_id)
  ));
create policy certificado_rubros_admin on certificado_rubros for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
create policy certificado_rubros_solo_asignados on certificado_rubros
  as restrictive for all to authenticated
  using ((select auth_tiene_acceso())) with check ((select auth_tiene_acceso()));
