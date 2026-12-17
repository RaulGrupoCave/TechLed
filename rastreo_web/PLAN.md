# PLAN.md — Portal TechLed

Estado actual (2026-12-16): **Fases 1, 2 y 3 completas en la base local. Fase 4 en curso: el esquema y los 10 registros ya están en la base real; también el primer administrador y la API; falta probar el bot de soporte.**

Marcar `[x]` al completar cada tarea. Lineamientos en [AGENTS.md](AGENTS.md); decisiones y pendientes en [MEMORY.md](MEMORY.md).

## Objetivo

Que el equipo lleve las garantías y las importaciones en un portal en vez de un Excel, y que cada persona vea y edite solo lo que le corresponde.

## Fuera de alcance por ahora

- Borrar registros.
- Cargar importaciones desde un archivo (por ahora se ingresan a mano).
- Adjuntar fotos o documentos, enviar avisos por correo y hacer reportes.
- Recuperar la contraseña por correo: la cambia un administrador.

---

## Diseño de la base de datos

Esquema `portal`. El detalle está en `supabase/portal/01_esquema.sql`.

| Tabla | Qué guarda |
|---|---|
| `perfiles` | Una fila por persona con acceso: nombre, correo, administrador, activo y sus permisos |
| `garantias` | Marca, modelo, número de serie, RRNN, fecha de ingreso, estado, método, vendedor, cliente y observaciones |
| `importaciones` | Estado, marca, descripción, fecha de salida y fecha de llegada |
| `importacion_montos` | El monto de cada importación, aparte para poder ocultarlo |
| `historial` | Quién creó o editó cada registro, cuándo, y el valor de antes y después. Lo llenan los triggers |

### Permisos por persona

| Permiso | Opciones |
|---|---|
| Garantías | Sin acceso, solo ver, ver y editar |
| Importaciones | Sin acceso, solo ver, ver y editar |
| Montos de importaciones | Visibles u ocultos |
| Administrador | Ve y edita todo, y gestiona usuarios. Siempre debe quedar al menos uno activo |

### Estados

| Módulo | Estados |
|---|---|
| Garantías | Ingreso reciente, Por retirar, Retirada, Cambio de producto (o sin estado) |
| Importaciones | **En tránsito**: viaja hacia el puerto. **En aduana**: se pagan los aranceles. **En bodega**: salió de aduana y ya está en bodega |

---

## Fase 1 — Base de datos en local

- [x] Escribir el esquema `portal` con permisos e historial
- [x] Aplicarlo en la base local (Docker)
- [x] Probar los permisos con SQL: administrador, usuario limitado, desactivado, sin perfil y visitante sin sesión
- [x] Cargar en local los 10 registros del Excel

## Fase 2 — Portal

- [x] Inicio de sesión, barra de módulos y cambio de la propia contraseña
- [x] Garantías: tabla, filtro por estado, búsqueda, agregar y editar
- [x] Importaciones: lista con avance del viaje, agregar y editar
- [x] Usuarios: agregar, editar permisos, desactivar y cambiar contraseña
- [x] Cambiar el estado de una garantía desde la tabla, sin abrir el panel
- [x] Listas con el buscador dentro, en los paneles de Garantías e Importaciones
- [x] Logo y colores de TechLed en todo el portal
- [x] `pnpm build` y `pnpm lint` sin errores
- [x] Comprobar que la función de usuarios rechaza llamadas sin sesión o con sesión falsa
- [x] Crear usuarios y cambiar contraseñas también con `pnpm dev`, no solo con `netlify dev`
- [x] Pedir a la persona que cambie la contraseña que le dio un administrador (cuenta nueva o cambio) al entrar

## Fase 3 — Pruebas en el navegador (base local)

Probado el 2026-12-16 con cuentas y datos de prueba, ya borrados. Se corrigió la tira de LEDs de Importaciones, que en móvil se salía de la tarjeta.

- [x] Entrar como administrador
- [x] Agregar y editar una garantía, y ver el cambio en el historial
- [x] Agregar y editar una importación, con fechas y monto
- [x] Crear un usuario limitado y comprobar qué ve y qué puede editar
- [x] Comprobar que un usuario desactivado no ve nada
- [x] Revisar el diseño en escritorio y en móvil (375 px)

## Fase 4 — Base real (`soporte_pruebas`) (en curso)

- [x] Visto bueno del usuario para crear el esquema
- [x] Aplicar `supabase/portal/01_esquema.sql` (2026-12-16)
- [x] Usuario: agregar `portal` en Supabase > Settings > API > *Exposed schemas*, **sin quitar `soporte`**
- [x] Cargar los 10 registros del Excel
- [x] Usuario: crear su cuenta en Authentication > Users
- [x] Convertirla en administrador con `02_primer_admin.sql`
- [ ] Comprobar que el bot de soporte sigue funcionando

## Fase 5 — Publicar en Netlify

- [x] Crear el sitio con *Base directory* = `rastreo_web` (https://techled.netlify.app, 2026-12-17)
- [x] Usuario: poner las tres variables de `.env.example` en Netlify
- [ ] Probar el sitio publicado con un usuario administrador y uno limitado
- [ ] Reemplazar el README de la plantilla por uno del proyecto
- [ ] Crear los usuarios del equipo
