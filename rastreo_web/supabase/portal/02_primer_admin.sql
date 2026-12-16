-- Convierte en administrador a un usuario ya creado en Authentication > Users.
-- Cambia el correo y el nombre antes de ejecutarlo. Solo hace falta una vez:
-- los demás usuarios se crean desde el propio portal.
insert into portal.perfiles (id, nombre, correo, es_admin)
select id, 'NOMBRE', email, true from auth.users where email = 'CORREO'
on conflict (id) do update set es_admin = true, activo = true;
