# AGENTS.md — Portal TechLed (Grupo Cave)

Lineamientos para cualquier agente (Claude, Codex, Copilot, etc.) o persona que trabaje en esta carpeta.
Leer siempre [MEMORY.md](MEMORY.md) (decisiones, supuestos y pendientes). [PLAN.md](PLAN.md) (en qué fase vamos y el diseño de las tablas) se lee cuando la tarea toca una fase del plan, la base de datos o hay que marcar una casilla.

## 1. Qué es este proyecto

Un **portal web interno** con usuarios y permisos. Tiene dos módulos:

1. **Garantías**: los equipos en garantía que antes se llevaban en un Excel. Se ven, agregan y editan, con un estado de lista y observaciones libres.
2. **Importaciones**: los contenedores pedidos, con su estado (En tránsito, En aduana, En bodega), marca, monto, descripción, fecha de salida y fecha de llegada. Se ingresan a mano.

No todos ven todo ni pueden editar todo: un administrador define los permisos de cada persona.

## 2. Piezas y dónde vive cada una

| Pieza | Dónde |
|---|---|
| Portal (Vite + React) | `src/`, se publica en Netlify |
| Crear cuentas y cambiar contraseñas de otros | `netlify/functions/usuarios.mts` (única pieza con la clave secreta) |
| Datos, usuarios y permisos | Supabase, proyecto `soporte_pruebas`, esquema **`portal`** |
| SQL de la base | `supabase/portal/` |

```
src/App.tsx                    ← sesión, barra y qué módulos ve cada persona
src/paginas/                   ← Acceso, CambiarClave, Garantias, Importaciones, Usuarios
src/componentes/Panel.tsx      ← panel lateral con formulario (agregar, editar o solo ver)
src/componentes/Lista.tsx      ← lista desplegable con buscador dentro (formularios y tabla)
src/componentes/Logo.tsx       ← logo de TechLed en vector
src/componentes/Ruta.tsx       ← tira de LEDs con el avance de una importación
src/componentes/Historial.tsx  ← quién cambió qué en un registro
src/lib/tipos.ts               ← tipos y listas de estados
src/lib/supabase.ts            ← conexión, lectura de más de 1000 filas y mensajes de error
src/lib/formato.ts             ← fechas, montos y textos (funciones puras)
src/index.css                  ← todos los estilos y variables de color
supabase/portal/01_esquema.sql ← tablas, permisos e historial
supabase/portal/02_primer_admin.sql ← convierte en administrador al primer usuario
```

## 3. Stack y comandos

Vite + React 19 + TypeScript, CSS plano y `@supabase/supabase-js`. Gestor de paquetes: **pnpm** (no usar npm ni yarn).

```
pnpm dev      # portal + función de usuarios en http://localhost:5173 (necesita .env.local)
netlify dev   # lo mismo en http://localhost:8888, con el entorno de Netlify
pnpm build    # tipos + build de producción (dist/)
pnpm lint     # eslint
```

Las variables están en `.env.example`. Copiarlo como `.env.local`, que git ignora.

## 4. Reglas de trabajo

### Generales
- **Idioma**: interfaz, comentarios y nombres de dominio en **español**.
- Mantener el alcance. Si algo no está en [PLAN.md](PLAN.md), proponerlo antes de hacerlo.
- Cambios pequeños. No agregar dependencias sin consultarlo.
- Antes de dar algo por terminado: `pnpm lint` y `pnpm build` sin errores, y probarlo en el navegador en escritorio y en móvil (375 px).
- Al terminar: marcar la casilla en PLAN.md y anotar en MEMORY.md toda decisión nueva, con fecha.

### Base de datos (Supabase)
- **La base es compartida** con el bot de `bots_whatsapp/soporte_tecnico`, que usa el esquema `soporte`. No leer, cambiar ni borrar nada fuera de `portal`.
- **No usar `supabase db push`, `supabase migration repair` ni `supabase config push` desde esta carpeta.** El historial de migraciones de esa base es del bot, y `config push` cambiaría la configuración de los dos proyectos.
- Todo cambio de estructura es un archivo SQL nuevo y numerado en `supabase/portal/`. No cambiar tablas a mano en el panel de Supabase. Un archivo ya aplicado en la base real no se edita.
- Probar cada cambio primero en la base local (Docker) y aplicarlo a la real solo con el visto bueno del usuario.
- Las cuentas (`auth.users`) también son compartidas: tener cuenta no da acceso. Entra al portal solo quien tiene fila en `portal.perfiles`.

### Permisos
- **Los permisos se aplican en la base (RLS)**, no en la pantalla. Ocultar un botón es comodidad, no seguridad.
- Toda tabla nueva lleva RLS, políticas para `authenticated` y nada para `anon`.
- El monto vive aparte, en `importacion_montos`, porque RLS filtra filas y no columnas. No moverlo a `importaciones` ni mostrarlo en otra consulta.
- Las importaciones se guardan con la función `guardar_importacion`, que no toca el monto si la persona no puede verlo.
- Nadie puede borrar registros. Los usuarios se desactivan, no se borran.

### Estados
- Las listas están en dos lugares que deben coincidir: `src/lib/tipos.ts` y los `check` de `supabase/portal/`. Cambiar uno obliga a cambiar el otro.

### Interfaz
- Colores de marca, tomados del logo: negro `#000`, blanco y menta `#00ffad`. La menta es fondo (con texto negro) o luz, nunca texto sobre blanco: para eso está `--menta-tinta`.
- El logo (`Logo.tsx`) va siempre sobre negro y no se cambian sus colores ni proporciones.
- Los títulos van en Barlow cursiva 700, por la inclinación del logo.
- Usar las variables de color de `src/index.css`. Los puntos de color (LED) siempre indican un estado, no son adorno, y van acompañados de texto.
- Las listas de los paneles de Garantías e Importaciones usan `CampoLista`, no `select` ni `datalist`. En los paneles la etiqueta va sobre el borde del campo.
- Textos cortos y claros. Los errores dicen qué pasó y qué hacer.

### Datos y secretos
- **`SUPABASE_SECRET_KEY` nunca lleva el prefijo `VITE_`** ni se usa en `src/`: quedaría visible en el navegador. La pone el usuario en Netlify.
- No subir `.env.local`, claves ni contraseñas, ni escribirlas en MEMORY.md.
- No subir al repositorio el Excel de garantías ni SQL con sus filas: tienen nombres de clientes.

### Git
- Rama principal `main`. El repositorio es la carpeta `TechLed` y el proyecto está en `rastreo_web/`.
- Las pruebas se hacen en la rama `dev`. Netlify solo publica `main` (regla `ignore` de `netlify.toml`): un push a `dev` no gasta créditos. Para publicar, se fusiona `dev` en `main` y se sube `main`.
- Commits en español, pequeños y descriptivos, solo cuando el usuario los pida.

## 5. Documentos del proyecto

- [PLAN.md](PLAN.md): fases, tareas y diseño de las tablas.
- [MEMORY.md](MEMORY.md): decisiones, supuestos y pendientes por confirmar.
