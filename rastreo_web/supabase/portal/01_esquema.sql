-- Portal TechLed: garantías e importaciones.
--
-- Vive en su propio esquema ("portal") dentro de un proyecto Supabase compartido.
-- NO es una migración de la CLI a propósito: el historial de migraciones de esa base
-- pertenece al proyecto de soporte. Ver AGENTS.md, sección "Base de datos".

begin;

create schema portal;
revoke all on schema portal from public;
grant usage on schema portal to authenticated;

create type portal.acceso as enum ('ninguno', 'ver', 'editar');

-- ---------------------------------------------------------------- Tablas

create table portal.perfiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  nombre        text not null check (btrim(nombre) <> ''),
  correo        text not null,
  es_admin      boolean not null default false,
  activo        boolean not null default true,
  garantias     portal.acceso not null default 'ninguno',
  importaciones portal.acceso not null default 'ninguno',
  ver_montos    boolean not null default false,
  creado_en     timestamptz not null default now()
);

create table portal.garantias (
  id              bigint generated always as identity primary key,
  marca           text not null check (btrim(marca) <> ''),
  modelo          text not null check (btrim(modelo) <> ''),
  numero_serie    text,
  rrnn            text,
  fecha_ingreso   date,
  estado          text check (estado in ('Ingreso reciente', 'Por retirar', 'Retirada', 'Cambio de producto')),
  metodo          text,
  vendedor        text,
  cliente         text,
  observaciones   text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users (id) on delete set null,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid references auth.users (id) on delete set null
);

create table portal.importaciones (
  id              bigint generated always as identity primary key,
  estado          text not null default 'En tránsito' check (estado in ('En tránsito', 'En aduana', 'En bodega')),
  marca           text not null check (btrim(marca) <> ''),
  descripcion     text,
  fecha_salida    date,
  fecha_llegada   date,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references auth.users (id) on delete set null,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid references auth.users (id) on delete set null,
  constraint llegada_despues_de_salida check (fecha_llegada >= fecha_salida)
);

-- El monto va en tabla aparte porque RLS filtra filas, no columnas: así la base
-- nunca lo entrega a quien no tiene permiso, aunque consulte la API directamente.
create table portal.importacion_montos (
  importacion_id bigint primary key references portal.importaciones (id) on delete cascade,
  monto          numeric(14, 2) check (monto >= 0)
);

create table portal.historial (
  id             bigint generated always as identity primary key,
  tabla          text not null,
  registro_id    bigint not null,
  accion         text not null check (accion in ('creó', 'editó')),
  cambios        jsonb not null,
  usuario_id     uuid references auth.users (id) on delete set null,
  usuario_nombre text not null,
  fecha          timestamptz not null default now()
);
create index historial_registro on portal.historial (tabla, registro_id, fecha desc);

-- ---------------------------------------------------------------- Permisos del usuario actual

create function portal.soy_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from portal.perfiles p
                 where p.id = (select auth.uid()) and p.activo and p.es_admin);
$$;

create function portal.nivel(modulo text) returns portal.acceso
language sql stable security definer set search_path = '' as $$
  select case
           when p.es_admin then 'editar'::portal.acceso
           when modulo = 'garantias' then p.garantias
           when modulo = 'importaciones' then p.importaciones
         end
  from portal.perfiles p
  where p.id = (select auth.uid()) and p.activo;
$$;

create function portal.ve_montos() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from portal.perfiles p
                 where p.id = (select auth.uid()) and p.activo
                   and (p.es_admin or (p.ver_montos and p.importaciones <> 'ninguno')));
$$;

-- ---------------------------------------------------------------- Triggers

create function portal.sellar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.creado_en := now();
    new.creado_por := (select auth.uid());
  else
    new.creado_en := old.creado_en;
    new.creado_por := old.creado_por;
  end if;
  new.actualizado_en := now();
  new.actualizado_por := (select auth.uid());
  return new;
end $$;

create trigger sellar before insert or update on portal.garantias
  for each row execute function portal.sellar();
create trigger sellar before insert or update on portal.importaciones
  for each row execute function portal.sellar();

create function portal.registrar_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ocultos constant text[] := array['id', 'importacion_id', 'creado_en', 'creado_por', 'actualizado_en', 'actualizado_por'];
  nuevo  jsonb := to_jsonb(new);
  viejo  jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  difs   jsonb;
begin
  select jsonb_object_agg(n.key, jsonb_build_object('antes', viejo -> n.key, 'despues', n.value))
    into difs
    from jsonb_each(nuevo - ocultos) n
   where n.value is distinct from coalesce(viejo -> n.key, 'null'::jsonb);

  if difs is null then return null; end if;

  insert into portal.historial (tabla, registro_id, accion, cambios, usuario_id, usuario_nombre)
  values (
    tg_table_name,
    coalesce(nuevo ->> 'importacion_id', nuevo ->> 'id')::bigint,
    case when tg_op = 'INSERT' then 'creó' else 'editó' end,
    difs,
    (select auth.uid()),
    coalesce((select p.nombre from portal.perfiles p where p.id = (select auth.uid())), 'Carga inicial')
  );
  return null;
end $$;

create trigger historial after insert or update on portal.garantias
  for each row execute function portal.registrar_cambio();
create trigger historial after insert or update on portal.importaciones
  for each row execute function portal.registrar_cambio();
create trigger historial after insert or update on portal.importacion_montos
  for each row execute function portal.registrar_cambio();

-- Evita que el portal se quede sin nadie que pueda administrarlo.
create function portal.proteger_ultimo_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.es_admin and old.activo and not (new.es_admin and new.activo)
     and not exists (select 1 from portal.perfiles p
                     where p.id <> old.id and p.es_admin and p.activo) then
    raise exception 'Debe quedar al menos un administrador activo.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger proteger_ultimo_admin before update on portal.perfiles
  for each row execute function portal.proteger_ultimo_admin();

-- ---------------------------------------------------------------- Guardar importación y monto juntos

create function portal.guardar_importacion(
  p_id bigint, p_estado text, p_marca text, p_descripcion text,
  p_fecha_salida date, p_fecha_llegada date, p_monto numeric
) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  v_id bigint;
begin
  if p_id is null then
    insert into portal.importaciones (estado, marca, descripcion, fecha_salida, fecha_llegada)
    values (p_estado, p_marca, p_descripcion, p_fecha_salida, p_fecha_llegada)
    returning id into v_id;
  else
    update portal.importaciones
       set estado = p_estado, marca = p_marca, descripcion = p_descripcion,
           fecha_salida = p_fecha_salida, fecha_llegada = p_fecha_llegada
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Sin permiso para editar esta importación.' using errcode = '42501';
    end if;
  end if;

  -- Quien no ve montos puede editar el resto sin borrar el monto existente.
  if portal.ve_montos() then
    insert into portal.importacion_montos (importacion_id, monto) values (v_id, p_monto)
    on conflict (importacion_id) do update set monto = excluded.monto;
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------- Seguridad

alter table portal.perfiles           enable row level security;
alter table portal.garantias          enable row level security;
alter table portal.importaciones      enable row level security;
alter table portal.importacion_montos enable row level security;
alter table portal.historial          enable row level security;

create policy ver on portal.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select portal.soy_admin()));
create policy crear on portal.perfiles for insert to authenticated
  with check ((select portal.soy_admin()));
create policy editar on portal.perfiles for update to authenticated
  using ((select portal.soy_admin())) with check ((select portal.soy_admin()));

create policy ver on portal.garantias for select to authenticated
  using ((select portal.nivel('garantias')) in ('ver', 'editar'));
create policy crear on portal.garantias for insert to authenticated
  with check ((select portal.nivel('garantias')) = 'editar');
create policy editar on portal.garantias for update to authenticated
  using ((select portal.nivel('garantias')) = 'editar')
  with check ((select portal.nivel('garantias')) = 'editar');

create policy ver on portal.importaciones for select to authenticated
  using ((select portal.nivel('importaciones')) in ('ver', 'editar'));
create policy crear on portal.importaciones for insert to authenticated
  with check ((select portal.nivel('importaciones')) = 'editar');
create policy editar on portal.importaciones for update to authenticated
  using ((select portal.nivel('importaciones')) = 'editar')
  with check ((select portal.nivel('importaciones')) = 'editar');

create policy ver on portal.importacion_montos for select to authenticated
  using ((select portal.ve_montos()));
create policy crear on portal.importacion_montos for insert to authenticated
  with check ((select portal.ve_montos()) and (select portal.nivel('importaciones')) = 'editar');
create policy editar on portal.importacion_montos for update to authenticated
  using ((select portal.ve_montos()) and (select portal.nivel('importaciones')) = 'editar')
  with check ((select portal.ve_montos()) and (select portal.nivel('importaciones')) = 'editar');

create policy ver on portal.historial for select to authenticated
  using (case tabla
           when 'garantias' then (select portal.nivel('garantias')) in ('ver', 'editar')
           when 'importaciones' then (select portal.nivel('importaciones')) in ('ver', 'editar')
           when 'importacion_montos' then (select portal.ve_montos())
           else false
         end);

-- Sin permiso de borrado para nadie, y nada para "anon" (visitantes sin sesión).
revoke all on all tables in schema portal from public, anon, authenticated;
grant select, insert, update on portal.perfiles, portal.garantias, portal.importaciones,
  portal.importacion_montos to authenticated;
grant select on portal.historial to authenticated;

revoke all on all functions in schema portal from public, anon, authenticated;
grant execute on function portal.soy_admin(), portal.nivel(text), portal.ve_montos(),
  portal.guardar_importacion(bigint, text, text, text, date, date, numeric) to authenticated;

commit;

notify pgrst, 'reload schema';
