-- =============================================================================
-- La imagen de cada unidad funcional (pedido del usuario, 15/12/2026: "el 3D
-- en el resumen del cliente no queda bien; para cada unidad que se vincula con
-- un cliente subamos una imagen de la unidad en JPG, para que se identifique
-- con esa imagen y no con el 3D").
--
-- El archivo va a Drive, como la portada de la obra; acá queda su id. El
-- resumen que se guarda en el registro anota los ids de las imágenes que
-- mostró, así se puede reabrir con ellas aunque después se cambien.
-- =============================================================================

alter table unidades
  add column imagen_drive_id text,
  add column imagen_nombre   text,
  add column imagen_mime     text;

alter table resumenes_enviados
  add column imagenes_drive_ids text[] not null default '{}';

create index on resumenes_enviados using gin (imagenes_drive_ids);
