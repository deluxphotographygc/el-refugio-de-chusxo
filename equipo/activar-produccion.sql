-- Ejecutar como administrador en el SQL Editor del proyecto Supabase del equipo.
-- Migración aditiva: no altera ni elimina las tablas existentes.
begin;
create table if not exists public.refugio_recordatorios (
 id uuid primary key default gen_random_uuid(),
 titulo text not null check (length(btrim(titulo)) between 1 and 180),
 fecha date not null, hora time, responsable text not null default '' check (length(responsable)<=100),
 prioridad text not null default 'Normal' check (prioridad in ('Normal','Alta','Baja')),
 notas text not null default '' check (length(notas)<=1500), hecho boolean not null default false
);
create table if not exists public.refugio_material (
 id uuid primary key default gen_random_uuid(),
 titulo text not null check (length(btrim(titulo)) between 1 and 180),
 categoria text not null check (categoria in ('Cámaras','Audio','Iluminación','Set y documentación','Comprobaciones','Otros')),
 fijo boolean not null default false, hecho boolean not null default false, orden integer not null default 1000,
 clave_fija text unique
);
alter table public.refugio_recordatorios enable row level security;
alter table public.refugio_material enable row level security;
revoke all on public.refugio_recordatorios,public.refugio_material from anon,authenticated;
grant select,insert,update,delete on public.refugio_recordatorios to authenticated;
grant select,delete on public.refugio_material to authenticated;
grant insert (titulo,categoria),update (hecho) on public.refugio_material to authenticated;
drop policy if exists equipo_recordatorios on public.refugio_recordatorios;
create policy equipo_recordatorios on public.refugio_recordatorios for all to authenticated
 using (exists(select 1 from public.refugio_miembros where usuario=(select auth.uid())))
 with check (exists(select 1 from public.refugio_miembros where usuario=(select auth.uid())));
drop policy if exists equipo_material_select on public.refugio_material;
create policy equipo_material_select on public.refugio_material for select to authenticated
 using (exists(select 1 from public.refugio_miembros where usuario=(select auth.uid())));
drop policy if exists equipo_material_insert on public.refugio_material;
create policy equipo_material_insert on public.refugio_material for insert to authenticated
 with check (not fijo and clave_fija is null and exists(select 1 from public.refugio_miembros where usuario=(select auth.uid())));
drop policy if exists equipo_material_update on public.refugio_material;
create policy equipo_material_update on public.refugio_material for update to authenticated
 using (exists(select 1 from public.refugio_miembros where usuario=(select auth.uid())))
 with check (exists(select 1 from public.refugio_miembros where usuario=(select auth.uid())));
drop policy if exists equipo_material_delete on public.refugio_material;
create policy equipo_material_delete on public.refugio_material for delete to authenticated
 using (not fijo and exists(select 1 from public.refugio_miembros where usuario=(select auth.uid())));
insert into public.refugio_material (clave_fija,categoria,titulo,fijo,orden) values
('base-1','Cámaras','Sony A7 III',true,1),
('base-2','Cámaras','DJI Osmo Pocket 3',true,2),
('base-3','Cámaras','DJI Osmo Action 5',true,3),
('base-4','Cámaras','Objetivos y tapas',true,4),
('base-5','Cámaras','Tarjetas de memoria vacías y comprobadas',true,5),
('base-6','Cámaras','Baterías cargadas y cargadores',true,6),
('base-7','Cámaras','Trípodes y soportes',true,7),
('base-8','Audio','4 micrófonos Hollyland Lark M2 y receptores',true,8),
('base-9','Audio','Micrófonos y receptores cargados',true,9),
('base-10','Audio','Cables y adaptadores de audio',true,10),
('base-11','Audio','Auriculares y prueba de sonido',true,11),
('base-12','Iluminación','Paneles LED y soportes',true,12),
('base-13','Iluminación','Cables, regletas y alargadores',true,13),
('base-14','Iluminación','Neón y luces del set',true,14),
('base-15','Set y documentación','Mesa, sillones y decoración preparados',true,15),
('base-16','Set y documentación','Agua para invitados',true,16),
('base-17','Set y documentación','Escaletas y preguntas',true,17),
('base-18','Set y documentación','Formularios de consentimiento',true,18),
('base-19','Set y documentación','Juegos y tarjetas del podcast',true,19),
('base-20','Comprobaciones','Confirmar invitados y horarios',true,20),
('base-21','Comprobaciones','Comprobar encuadres, enfoque y exposición',true,21),
('base-22','Comprobaciones','Comprobar niveles de audio y eco',true,22),
('base-23','Comprobaciones','Prueba de grabación de todas las cámaras',true,23),
('base-24','Comprobaciones','Preparar menciones de patrocinadores',true,24),
('base-25','Comprobaciones','Comprobar espacio disponible y copias de seguridad',true,25)
on conflict (clave_fija) do nothing;
commit;
notify pgrst, 'reload schema';
