-- =============================================================================
-- El documento de una ficha lleva el nombre que se le ponga (pedido del
-- usuario, 15/12/2026: "que se pueda agregar un nombre porque puede ser que
-- suba otro archivo y en ese listado no me corresponde ningún nombre, por
-- ejemplo documento de identidad").
--
-- `tipo` deja de ser una lista cerrada (boleto, factura, escritura, otro): es
-- el nombre del documento. Sólo se pide que no esté vacío.
-- =============================================================================

alter table inversor_documentos drop constraint if exists inversor_documentos_tipo_check;

alter table inversor_documentos
  add constraint inversor_documentos_tipo_check check (btrim(tipo) <> '' and length(tipo) <= 120);

comment on column inversor_documentos.tipo is
  'El nombre del documento: "Boleto de compraventa", "Escritura", "Documento de identidad"…';
