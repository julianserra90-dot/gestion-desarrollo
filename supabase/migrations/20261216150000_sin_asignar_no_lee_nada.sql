-- ============================================================================
-- Un usuario sin asignar no lee nada, ni los catálogos.
--
-- Las obras y todo lo que cuelga de ellas ya estaban cerradas para él
-- (puede_ver_obra() no le matchea ninguna). Los catálogos no: empresas,
-- proveedores, materiales, rubros, tareas, precios se leían con `using (true)`,
-- es decir, cualquier cuenta logueada. Con el registro público de Supabase
-- abierto, alguien de afuera podía crearse una cuenta con la clave pública y
-- leerlos.
--
-- El registro se apaga en el panel (ver CONTEXTO.md), y los usuarios entran
-- por invitación. Esto es la segunda llave por si alguna vez se vuelve a
-- prender: una cuenta que nadie asignó no lee nada más que su propio perfil.
--
-- "Sin asignar" es lo que deja el trigger de auth.users a toda cuenta nueva
-- que no sea la primera: desarrollador sin empresa. Admin, inversor, comprador
-- y desarrollador con empresa siguen exactamente como estaban.
--
-- Va como policy RESTRICTIVE y no tocando cada `using (true)`: una restrictiva
-- se suma con AND a las que ya están, así que no hay que conocer ni reescribir
-- las de cada tabla, y lo que cada rol puede hacer no cambia.
-- ============================================================================

create or replace function public.auth_tiene_acceso()
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from perfiles
    where id = auth.uid()
      and not (rol = 'desarrollador' and empresa_id is null)
  );
$$;

-- Todas las tablas con RLS menos perfiles: ahí cada uno tiene que poder leer
-- el suyo, también el que está sin asignar, para que la app sepa qué mostrarle.
-- El `(select ...)` hace que Postgres evalúe la función una vez por consulta y
-- no una vez por fila.
do $$
declare
  tabla text;
begin
  for tabla in
    select tablename from pg_tables
    where schemaname = 'public' and rowsecurity and tablename <> 'perfiles'
  loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated
         using ((select public.auth_tiene_acceso()))
         with check ((select public.auth_tiene_acceso()))',
      tabla || '_solo_asignados',
      tabla
    );
  end loop;
end
$$;
