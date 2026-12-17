# MEMORY.md — Lo que todo agente debe saber

Memoria compartida del proyecto. Leer siempre al empezar y mantenerla corta. **Agregar aquí** cada decisión nueva (con fecha) y mover los pendientes a "Decisiones" cuando se resuelvan. Lo que ya se entiende leyendo el código no va aquí.

## Contexto esencial

- Proyecto: **Portal TechLed** de **Grupo Cave**. Portal interno de garantías e importaciones.
- Carpeta: `TechLed/rastreo_web/`. El repositorio git es `TechLed`.
- Las garantías venían de un Excel (`Garantia.xlsx`, 10 registros, casi todo marca LG). Tiene nombres de clientes, así que no se sube al repositorio.
- La base `soporte_pruebas` también la usa el bot de `bots_whatsapp/soporte_tecnico` (esquema `soporte`, con datos).
- El usuario quiere `AGENTS.md`, `PLAN.md` y `MEMORY.md` al día, como en sus otros proyectos.

## Pedido por el usuario

| Fecha | Qué pidió |
|---|---|
| 2026-12-16 | Dos módulos, garantías e importaciones. En garantías se ve todo lo del Excel, se agrega y se edita, con lista de estados y un campo libre de observaciones. |
| 2026-12-16 | Importaciones lleva estado, marca (a quién se le compró), monto (valor del contenedor), descripción (productos), **fecha de salida y fecha de llegada**. Se ingresan a mano por ahora. |
| 2026-12-16 | Usuarios con permisos: no todos ven todo ni pueden editar todo. |
| 2026-12-16 | El portal se aloja en **Netlify** y los datos en **Supabase**, en la base ya creada `soporte_pruebas`, dentro de un **esquema nuevo**. |
| 2026-12-16 | En la tabla de garantías el estado se cambia ahí mismo, sin abrir el panel, y las columnas Cliente y Estado intercambian posición. Las listas llevan el buscador **dentro** de la caja y la etiqueta sobre el borde, salvo la de estado en la tabla, que va **sin buscador**. |
| 2026-12-16 | Usar el logo de TechLed (negro, blanco y menta) y adaptar todo el portal a sus colores. |

## Decisiones tomadas

| Fecha | Decisión |
|---|---|
| 2026-12-16 | El esquema se llama **`portal`**. |
| 2026-12-16 | El SQL va en `supabase/portal/` y **no** en `supabase/migrations/`: el historial de migraciones de esa base es del bot (4 migraciones) y mezclarlos rompería el `db push` de uno u otro. |
| 2026-12-16 | El Excel tenía dos columnas de estado. `Estado actual` pasó a ser la lista de estados y el texto de `STATUS` pasó a observaciones. |
| 2026-12-16 | Al pasar el Excel se corrigió "Retitar" a "Por retirar", "NC" se unificó con "N/C" y se quitaron espacios sobrantes. Método, vendedor, cliente y marca son texto libre con sugerencias. |
| 2026-12-16 | Cada cambio queda en `historial`. Quien no ve montos tampoco los ve ahí. |
| 2026-12-16 | `pnpm-workspace.yaml` usa `nodeLinker: hoisted`. Con los enlaces simbólicos de pnpm, `netlify dev` falla en Windows (`EPERM: symlink`). |
| 2026-12-16 | El usuario confirmó `soporte_pruebas` como la base del portal. Ahí ya están aplicado `01_esquema.sql` (no se edita más: los cambios van en un archivo nuevo) y cargados los 10 registros. |
| 2026-12-16 | En marca, modelo, método, vendedor y cliente la lista también acepta un texto nuevo: se escribe en el buscador y se elige «Usar “…”». |
| 2026-12-16 | Al agregar una garantía la marca empieza vacía, sin LG predeterminado: el usuario agregará más marcas en producción. |
| 2026-12-16 | Los usuarios se crean desde la web, en la pantalla Usuarios y solo por un administrador. `pnpm dev` también atiende `/api/usuarios` (complemento en `vite.config.ts` que usa la misma función de Netlify): antes solo lo hacía `netlify dev` y fallaba con 404. |
| 2026-12-16 | El usuario pidió que la persona elija su propia contraseña al entrar, tanto en una cuenta nueva como cuando un administrador se la cambia. La marca es `debe_cambiar_clave` en `user_metadata` de la cuenta, así no hizo falta cambiar las tablas. Es una ayuda de la pantalla, no un control de seguridad: la base no la comprueba. No se aplica a cuentas anteriores ni al administrador que cambia la suya. |
| 2026-12-16 | El logo se redibujó en vector a partir de una imagen de 310×85 px. Si aparece el archivo original, reemplazar los trazos de `Logo.tsx` y `public/favicon.svg`. |
| 2026-12-16 | Los colores de estado (azul, ámbar, verde, rojo) no son de marca y se mantienen. La tira de Importaciones es negra con LEDs menta, como una tira LED real. |

## Supuestos (hechos por el agente, sin confirmar)

- Los nombres de los tres estados de importación los puso el agente, como pidió el usuario.
- **Fecha de llegada** es una sola: se ingresa la estimada y se corrige al llegar al puerto. Con ella se calculan los días de viaje y los que faltan.
- El monto está en dólares.
- Nadie borra registros, porque solo se pidió agregar y editar.

## Pendientes por confirmar con el usuario

- ¿En qué plan de Supabase está? El gratis se pausa tras una semana sin uso y no incluye los respaldos diarios del plan Pro.
- Garantía con serie `301KCJZKJ692`: ingreso 2026-09-19, pero su RRNN parece indicar 2026-10-14.
- Garantía con serie `404MXBP6P12`: estado "Ingreso reciente", pero sus observaciones dicen que ya fue retirada e instalada.
- Tres registros `IDB 75"` no tienen estado, RRNN ni número de serie confirmado.
- Quiénes usarán el portal y con qué permisos.

## Notas para agentes

- **Base real, solo lectura**: `supabase db query --linked -f archivo.sql`. La carpeta ya está enlazada a `soporte_pruebas`. El esquema `portal` existe ahí desde el 2026-12-16.
- **Base local**: `supabase db query --local` no acepta varios comandos en un archivo. Usar `psql` en el puerto 54322.
- En la base local la API expone `portal` con un ajuste hecho en la propia base (`pgrst.db_schemas` en el rol `authenticator`). `supabase/config.toml` también lo tiene, pero solo se lee al reiniciar Supabase.
- `.env.local` apunta a la base **real** desde el 2026-12-16: lo que se guarde en el portal local queda en la real. Para hacer pruebas, copiar antes `.env.base-local.local` sobre `.env.local`. El administrador de prueba `admin@techled.test` solo existe en la base local.
- Para probar sin tocar la base real está `portal-base-local` en `.claude/launch.json` (puerto 5199, incluye la función de usuarios). Pone la dirección de Supabase a mano porque `.env.base-local.local` tiene mal `VITE_SUPABASE_URL`: dice `localhost:5173` y debe ser `localhost:54321`.
- `soporte` no da acceso a `anon` ni `authenticated` (comprobado el 2026-12-16), así que la clave pública del portal no abre los datos del bot. No cambiar eso.
- `netlify dev` falla si ya hay un `pnpm dev` abierto en esta carpeta (Vite no permite dos). Cerrar uno antes de abrir el otro.
- El navegador integrado de Claude busca `.claude/launch.json` en la carpeta donde se abrió la sesión: hay uno en `TechLed/` y otro en `rastreo_web/`.
- `netlify dev` tarda cerca de un minuto en responder la primera vez y crea un `.gitignore` en la raíz del repositorio.
