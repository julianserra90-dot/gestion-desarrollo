-- =============================================================================
-- El plan de pago de una ficha de inversor o comprador (pedido del usuario,
-- 14/12/2026): "el inversor se compromete con una unidad que sale a valor
-- inversor X; ese valor se puede pagar en pesos o dólares; si es en pesos,
-- con ajuste CAC; pueden ser cuotas… debería tener cierta flexibilidad".
--
-- La flexibilidad está en los **tramos**: cada uno es un pago o una tira de
-- cuotas iguales, en su moneda, con o sin CAC. Un anticipo en dólares y 24
-- cuotas en pesos ajustadas son dos tramos. Lo que la ficha tenía
-- comprometido (`comprometido_ars`, `comprometido_usd`) pasa a ser la suma de
-- sus tramos, a valores de la firma; el ajuste se calcula al mirar.
-- =============================================================================

create table pagos_pactados (
  id           uuid primary key default gen_random_uuid(),
  obra_id      uuid not null references obras(id) on delete cascade,
  inversor_id  uuid not null references inversores(id) on delete cascade,
  orden        int not null default 0,
  -- "Anticipo", "Cuotas", "Saldo a la posesión": lo que se quiera anotar.
  concepto     text not null default '',
  moneda       text not null check (moneda in ('ARS', 'USD')),
  -- Lo de **una** cuota, a valores de la firma.
  monto        numeric(14, 2) not null check (monto > 0),
  cuotas       int not null default 1 check (cuotas between 1 and 600),
  -- El mes de la primera, como su día 1.
  desde        date not null check (extract(day from desde) = 1),
  -- Cada cuántos meses: 1 mensual, 3 trimestral…
  cada_meses   int not null default 1 check (cada_meses between 1 and 24),
  -- El CAC sólo tiene sentido en pesos.
  ajuste       text not null default 'ninguno' check (ajuste in ('ninguno', 'CAC')),
  -- El mes del índice al que está el monto: el de la firma.
  mes_base     date check (mes_base is null or extract(day from mes_base) = 1),
  observaciones text,
  creado_en    timestamptz not null default now(),
  check (ajuste = 'ninguno' or (moneda = 'ARS' and mes_base is not null))
);

create index on pagos_pactados (inversor_id, orden);
create index on pagos_pactados (obra_id);

comment on table pagos_pactados is
  'Plan de pago de una ficha de inversores: tramos de cuotas iguales, en pesos (con o sin CAC) o dólares.';

alter table pagos_pactados enable row level security;

create policy pagos_pactados_select on pagos_pactados for select to authenticated
  using (puede_ver_obra(obra_id));

create policy pagos_pactados_admin on pagos_pactados for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
