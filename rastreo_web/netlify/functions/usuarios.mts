import { createClient } from '@supabase/supabase-js'

// Única pieza que usa la clave secreta de Supabase: crear cuentas y cambiar contraseñas.
// Los permisos se guardan con la sesión de quien llama, así la base también los valida.

const ACCESOS = ['ninguno', 'ver', 'editar']
const CLAVE_MINIMA = 8

const responder = (status: number, error?: string) => Response.json(error ? { error } : { ok: true }, { status })
const claveValida = (c: unknown): c is string => typeof c === 'string' && c.length >= CLAVE_MINIMA

export default async (req: Request) => {
  const url = process.env.VITE_SUPABASE_URL
  const publica = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const secreta = process.env.SUPABASE_SECRET_KEY
  if (!url || !publica || !secreta) return responder(500, 'Falta configurar SUPABASE_SECRET_KEY en Netlify.')

  const token = req.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return responder(401, 'Inicia sesión de nuevo.')

  const sinSesion = { persistSession: false, autoRefreshToken: false }
  const comoUsuario = createClient(url, publica, {
    db: { schema: 'portal' },
    auth: sinSesion,
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: esAdmin, error: errorAdmin } = await comoUsuario.rpc('soy_admin')
  if (errorAdmin) return responder(401, 'No se pudo comprobar tu sesión. Inicia sesión de nuevo.')
  if (esAdmin !== true) return responder(403, 'Solo un administrador puede gestionar usuarios.')

  const datos = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!datos) return responder(400, 'Datos no válidos.')
  if (!claveValida(datos.clave)) return responder(400, `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`)

  const { admin } = createClient(url, secreta, { auth: sinSesion }).auth

  if (req.method === 'PATCH') {
    // La base de cuentas es compartida: solo se tocan las que pertenecen a este portal.
    const { data: perfil } = await comoUsuario.from('perfiles').select('id').eq('id', String(datos.id)).maybeSingle()
    if (!perfil) return responder(404, 'Ese usuario no existe en el portal.')
    // Si la cambia para otra persona, esa persona deberá elegir una propia al entrar.
    const { data: quien } = await comoUsuario.auth.getUser(token)
    const { error } = await admin.updateUserById(perfil.id as string, {
      password: datos.clave,
      user_metadata: { debe_cambiar_clave: quien.user?.id !== perfil.id },
    })
    return error ? responder(400, error.message) : responder(200)
  }

  const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : ''
  const correo = typeof datos.correo === 'string' ? datos.correo.trim().toLowerCase() : ''
  if (!nombre || !correo.includes('@')) return responder(400, 'Escribe el nombre y un correo válido.')
  if (!ACCESOS.includes(String(datos.garantias)) || !ACCESOS.includes(String(datos.importaciones)))
    return responder(400, 'Permisos no válidos.')

  const { data, error } = await admin.createUser({
    email: correo,
    password: datos.clave,
    email_confirm: true,
    user_metadata: { debe_cambiar_clave: true }, // el portal pide una contraseña propia al entrar
  })
  if (error) return responder(400, error.code === 'email_exists' ? 'Ya existe una cuenta con ese correo.' : error.message)

  const { error: errorPerfil } = await comoUsuario.from('perfiles').insert({
    id: data.user.id,
    nombre,
    correo,
    es_admin: datos.es_admin === true,
    garantias: datos.garantias,
    importaciones: datos.importaciones,
    ver_montos: datos.ver_montos === true,
  })
  if (errorPerfil) {
    await admin.deleteUser(data.user.id) // recién creada: no dejar una cuenta a medias
    return responder(500, 'No se pudieron guardar los permisos. Intenta de nuevo.')
  }
  return responder(201)
}

export const config = { path: '/api/usuarios', method: ['POST', 'PATCH'] }
