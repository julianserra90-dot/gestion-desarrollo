-- Una unidad vendida al costo (pedido del usuario, 15/12/2026: "podría estar
-- la posibilidad que ese comprador adquiera una unidad al costo"). Su valor no
-- se guarda: sale del costo estimado de la obra (terreno + m² de construcción
-- por el costo del m²) repartido según sus m² de venta, y se mueve solo si
-- cambian el plano o los valores de la obra.
alter table unidades add column if not exists al_costo boolean not null default false;

comment on column unidades.al_costo is
  'Vendida al costo: su valor es el costo estimado de la obra prorrateado por sus m² de venta; precio_usd no se usa.';
