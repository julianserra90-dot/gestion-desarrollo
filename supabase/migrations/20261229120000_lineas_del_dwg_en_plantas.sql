-- ============================================================================
-- Las líneas del DWG de una planta.
--
-- Una planta puede salir de un DWG o un DXF (además de un PDF o una imagen).
-- La imagen se sigue guardando igual; lo nuevo son sus líneas, en píxeles de
-- esa imagen, para que el imán del editor se pegue a ellas. Van en un archivo
-- aparte en Drive —un JSON comprimido— y no en la fila: son decenas de miles
-- de números que no cambian, y el dibujo se vuelve a guardar en cada cambio.
--
-- Null en las plantas que salieron de un PDF o una imagen.
-- ============================================================================

alter table plantas add column lineas_drive_id text;

comment on column plantas.lineas_drive_id is
  'Las líneas del DWG o DXF del que salió el plano (JSON comprimido en Drive), en píxeles de la imagen. Null si salió de un PDF o una imagen.';
