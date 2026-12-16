-- El tipo de una unidad deja de ser una lista cerrada (pedido del usuario,
-- 15/12/2026: "en tipo agregaría casa, dúplex o la opción de agregar
-- tipologías"). La app ofrece los de siempre más Casa y Dúplex, y se puede
-- escribir una tipología propia.
alter table unidades drop constraint if exists unidades_tipo_check;
alter table unidades
  add constraint unidades_tipo_check check (btrim(tipo) <> '' and length(tipo) <= 60);

comment on column unidades.tipo is
  'La tipología: Departamento, Casa, Dúplex, Cochera… o una propia de la obra.';
