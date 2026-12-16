-- La superficie del lote, dibujada en una planta (pedido del usuario,
-- 16/12/2026): el modo Venta del editor pasa a llamarse Superficies y cada
-- contorno es de venta, de construcción o del lote. El del lote se cuenta una
-- vez, aunque la planta se repita en varios pisos.
--
-- Como los m² de venta y de obra: lo dibujado manda y lo cargado a mano en la
-- solapa Lote (`lote_superficie_m2`) queda guardado, sin pisarse; vuelve a
-- valer si se borra el contorno. Lo escribe `recalcularSuperficiesDeLasPlantas`.

alter table obras
  add column sup_lote_plantas_m2 numeric(12, 2) check (sup_lote_plantas_m2 > 0);

notify pgrst, 'reload schema';
