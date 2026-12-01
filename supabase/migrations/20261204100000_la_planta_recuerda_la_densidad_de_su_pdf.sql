-- ============================================================================
-- La planta recuerda con qué densidad se pasó su PDF a imagen.
--
-- Pedido del usuario el 01/12/2026: al agregar el plano de otro piso, que
-- llegue con la misma escala que los que ya están, sin marcarla de nuevo.
--
-- Un PDF se dibuja en el navegador con su lado mayor a 4.000 px
-- (`NuevaPlantaForm`). Así, dos planos a 1:100 en hojas de distinto tamaño
-- —un A1 y un A3— no quedan con los mismos metros por píxel: copiar la escala
-- de uno al otro daría mal. Lo que sí comparten es lo que mide un punto de la
-- hoja (1/72"), que depende sólo de la escala del dibujo. Guardando cuántos
-- píxeles salieron por punto, la escala de una planta se pasa a otra haciendo
-- la cuenta.
--
-- Null: un plano subido como imagen, o uno de antes de esta columna. Entre
-- esos, la escala sólo se pasa si las dos imágenes tienen el mismo tamaño
-- (la misma hoja dibujada igual).
-- ============================================================================

alter table plantas
  add column imagen_px_por_punto numeric(12, 6)
  check (imagen_px_por_punto is null or imagen_px_por_punto > 0);

comment on column plantas.imagen_px_por_punto is
  'Píxeles de la imagen por punto de la hoja del PDF (1/72"), si salió de un PDF. Sirve para pasar la escala de una planta a otra dibujada a la misma escala en otra hoja.';
