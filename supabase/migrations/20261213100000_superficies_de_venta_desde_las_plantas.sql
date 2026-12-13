-- ============================================================================
-- Las superficies de venta y de obra salen de las plantas.
--
-- Pedido del usuario el 13/12/2026: marcar sobre el PDF de cada planta lo que
-- se vende, como un contorno, diciendo si es cubierto, semicubierto o
-- descubierto, y que cada tipo se venda a un porcentaje (cubierto 100 %,
-- semicubierto 50 %…). Cada superficie arranca con el de su tipo y se puede
-- corregir una en particular. De ahí salen los m² de venta y los de obra, y
-- con ellos el valor del m² de venta y la incidencia del lote.
--
-- Los contornos van en el dibujo de cada planta (`dibujo.superficies`), sin
-- columna propia, como todo lo dibujado. Acá van:
--
-- - Los porcentajes de cada tipo, que son de la obra y no de una planta.
-- - Los totales que salen de sumar todas las plantas (con sus pisos
--   iguales). Se guardan al guardar una planta, sus pisos, la obra, o al
--   borrar una planta (`recalcularSuperficiesDeLasPlantas`): sin esto, cada
--   pantalla que usa la superficie de venta —Beneficio, Lote, Estado— tendría
--   que leer los dibujos de todas las plantas para sumarlos.
--
-- Null en los totales: ninguna planta tiene superficies marcadas, y valen
-- las que se cargaron a mano en la obra. Con algo marcado, las de las plantas
-- mandan; las de a mano quedan guardadas y vuelven si se borra todo lo
-- marcado.
-- ============================================================================

alter table obras
  add column venta_pct_cubierta numeric(5, 2) not null default 100
    check (venta_pct_cubierta >= 0 and venta_pct_cubierta <= 100),
  add column venta_pct_semicubierta numeric(5, 2) not null default 50
    check (venta_pct_semicubierta >= 0 and venta_pct_semicubierta <= 100),
  add column venta_pct_descubierta numeric(5, 2) not null default 25
    check (venta_pct_descubierta >= 0 and venta_pct_descubierta <= 100),
  add column sup_venta_plantas_m2 numeric(12, 2)
    check (sup_venta_plantas_m2 is null or sup_venta_plantas_m2 >= 0),
  add column sup_construccion_plantas_m2 numeric(12, 2)
    check (sup_construccion_plantas_m2 is null or sup_construccion_plantas_m2 >= 0);

comment on column obras.venta_pct_cubierta is
  'A qué porcentaje se vende la superficie cubierta marcada en las plantas, salvo la que tenga uno propio.';
comment on column obras.venta_pct_semicubierta is
  'A qué porcentaje se vende la superficie semicubierta marcada en las plantas, salvo la que tenga uno propio.';
comment on column obras.venta_pct_descubierta is
  'A qué porcentaje se vende la superficie descubierta marcada en las plantas, salvo la que tenga uno propio.';
comment on column obras.sup_venta_plantas_m2 is
  'Los m² de venta que salen de las superficies marcadas en las plantas, cada una por su porcentaje y por sus pisos iguales. Null si no hay ninguna marcada: vale sup_venta_m2.';
comment on column obras.sup_construccion_plantas_m2 is
  'Los m² de obra que salen de las superficies marcadas en las plantas: la cubierta y la semicubierta enteras, por sus pisos iguales. Null si no hay ninguna marcada: vale sup_construccion_m2.';
