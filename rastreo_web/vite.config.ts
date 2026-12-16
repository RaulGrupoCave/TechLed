import { Readable } from 'node:stream'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const VARIABLES = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY']

/** Con `pnpm dev` atiende /api/usuarios usando la misma función que se publica en Netlify. */
function funcionUsuarios(): Plugin {
  return {
    name: 'funcion-usuarios',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '')

      server.middlewares.use('/api/usuarios', async (req, res, next) => {
        if (req.method !== 'POST' && req.method !== 'PATCH') return next()
        try {
          const { default: atender } = (await server.ssrLoadModule('/netlify/functions/usuarios.mts')) as {
            default: (req: Request) => Promise<Response>
          }
          const peticion = new Request('http://localhost/api/usuarios', {
            method: req.method,
            headers: {
              'Content-Type': 'application/json',
              Authorization: req.headers.authorization ?? '',
            },
            body: Readable.toWeb(req) as ReadableStream,
            duplex: 'half',
          } as RequestInit)

          // La función lee las variables apenas empieza. Se quitan enseguida: si quedaran puestas,
          // taparían los cambios que se hagan después en .env.local.
          const antes = VARIABLES.map((v) => [v, process.env[v]] as const)
          for (const v of VARIABLES) if (env[v]) process.env[v] = env[v]
          const pendiente = atender(peticion)
          for (const [v, valor] of antes) {
            if (valor === undefined) delete process.env[v]
            else process.env[v] = valor
          }

          const respuesta = await pendiente
          res.statusCode = respuesta.status
          res.setHeader('Content-Type', 'application/json')
          res.end(await respuesta.text())
        } catch (e) {
          next(e)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), funcionUsuarios()],
})
