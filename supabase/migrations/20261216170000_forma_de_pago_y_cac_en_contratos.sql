-- Forma de pago de una cotización de mano de obra, y ajuste por CAC
-- (pedido del usuario, 16/12/2026).
--
-- Un contratista se paga de dos maneras:
--
-- - **Por avance**: certificados que miden el avance físico (lo que ya había).
-- - **Por cuota**: un monto fijo cada semana (o quincena, o mes), sin atarlo al
--   avance. El avance queda como control: si lo pagado va por delante o por
--   detrás de lo hecho. La cuota se renegocia (en 3 De Febrero pasó de
--   $1.300.000 a $1.500.000), así que va en tramos "desde tal día". No lleva
--   certificado: cada cuota es un gasto común.
--
-- Las dos pueden ajustarse por CAC, siempre contra el mes base (nunca
-- encadenado): factor = índice del mes que toca / índice del mes base. El que
-- toca es el del pago o certificado, o —si se actualiza cada N meses— el
-- último aniversario del mes base. Si ese índice todavía no salió, el último
-- publicado. La forma de pago va en la cotización: un mismo contratista puede
-- tener un rubro por avance y otro por cuota.

alter table presupuestos
  add column pago_modalidad text not null default 'Avance'
    check (pago_modalidad in ('Avance', 'Cuota')),
  add column cuota_cada text not null default 'Semanal'
    check (cuota_cada in ('Semanal', 'Quincenal', 'Mensual')),
  add column cac_ajusta boolean not null default false,
  -- Primer día del mes al que está el monto cotizado.
  add column cac_mes_base date,
  -- Cada cuántos meses se actualiza el factor; null = en cada pago o certificado.
  add column cac_cada_meses int check (cac_cada_meses in (1, 2, 3, 6)),
  add constraint presupuestos_cac_con_mes_base
    check (not cac_ajusta or cac_mes_base is not null);

-- Los tramos de la cuota: desde qué día rige cada monto. El monto está a
-- valores de su propio mes base (una renegociación se acuerda en pesos de ese
-- momento); null usa el de la cotización.
create table presupuesto_cuotas (
  id              uuid primary key default gen_random_uuid(),
  presupuesto_id  uuid not null references presupuestos(id) on delete cascade,
  desde           date not null,
  monto           numeric(14, 2) not null check (monto > 0),
  cac_mes_base    date,
  creado_en       timestamptz not null default now(),
  unique (presupuesto_id, desde)
);

-- El ajuste que se le aplicó a cada renglón de un certificado por avance:
-- queda fijo con el certificado (el trigger `chequear_renglon_fijo` ya impide
-- tocar los renglones de uno aprobado). 1 = sin ajuste.
alter table certificado_rubros
  add column cac_factor numeric(12, 6) not null default 1 check (cac_factor > 0),
  -- El mes del índice que se usó (null sin ajuste).
  add column cac_mes date;

-- ================================== RLS =====================================

alter table presupuesto_cuotas enable row level security;

create policy presupuesto_cuotas_select on presupuesto_cuotas for select to authenticated
  using (exists (
    select 1 from presupuestos p
    where p.id = presupuesto_cuotas.presupuesto_id and puede_ver_obra(p.obra_id)
  ));
create policy presupuesto_cuotas_admin on presupuesto_cuotas for all to authenticated
  using (auth_es_admin()) with check (auth_es_admin());
create policy presupuesto_cuotas_solo_asignados on presupuesto_cuotas
  as restrictive for all to authenticated
  using ((select auth_tiene_acceso())) with check ((select auth_tiene_acceso()));

notify pgrst, 'reload schema';
