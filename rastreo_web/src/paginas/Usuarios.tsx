import { useCallback, useEffect, useState } from 'react'
import { Campo } from '../componentes/Campo'
import { Panel } from '../componentes/Panel'
import { campo } from '../lib/formato'
import { mensajeError, supabase } from '../lib/supabase'
import type { Acceso, Perfil } from '../lib/tipos'

const ACCESO: Record<Acceso, string> = { ninguno: 'Sin acceso', ver: 'Solo ver', editar: 'Ver y editar' }

async function llamarFuncion(metodo: 'POST' | 'PATCH', cuerpo: object) {
  const { data } = await supabase.auth.getSession()
  const r = await fetch('/api/usuarios', {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: JSON.stringify(cuerpo),
  })
  if (r.ok) return
  const respuesta = (await r.json().catch(() => null)) as { error?: string } | null
  throw new Error(respuesta?.error ?? 'El servicio de usuarios no respondió. Intenta de nuevo.')
}

function ElegirAcceso({ nombre, etiqueta, valor }: { nombre: string; etiqueta: string; valor: Acceso }) {
  return (
    <div className="campo">
      <label htmlFor={nombre}>{etiqueta}</label>
      <select id={nombre} name={nombre} defaultValue={valor}>
        {Object.entries(ACCESO).map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </div>
  )
}

export function Usuarios({ alCambiarPermisos }: { alCambiarPermisos: () => void }) {
  const [filas, setFilas] = useState<Perfil[] | null>(null)
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState<Perfil | 'nuevo' | null>(null)
  const [esAdmin, setEsAdmin] = useState(false)

  const cargar = useCallback(
    () =>
      supabase
        .from('perfiles')
        .select('id, nombre, correo, es_admin, activo, garantias, importaciones, ver_montos')
        .order('nombre')
        .then(({ data, error }) => {
          if (data) setFilas(data as Perfil[])
          setError(error ? mensajeError(error) : '')
        }),
    [],
  )
  useEffect(() => {
    void cargar()
  }, [cargar])

  function abrir(u: Perfil | 'nuevo') {
    setEsAdmin(u !== 'nuevo' && u.es_admin)
    setAbierto(u)
  }

  const u = abierto === 'nuevo' ? null : abierto

  async function guardar(datos: FormData) {
    const clave = datos.get('clave')
    const admin = datos.has('es_admin')
    const permisos = {
      nombre: campo(datos, 'nombre'),
      es_admin: admin,
      // Con "administrador" marcado estos campos no se muestran: se conserva lo que hubiera.
      garantias: campo(datos, 'garantias') ?? u?.garantias ?? 'ninguno',
      importaciones: campo(datos, 'importaciones') ?? u?.importaciones ?? 'ninguno',
      ver_montos: admin ? (u?.ver_montos ?? false) : datos.has('ver_montos'),
    }
    if (u) {
      const { error } = await supabase
        .from('perfiles')
        .update({ ...permisos, activo: datos.has('activo') })
        .eq('id', u.id)
        .select('id')
        .single()
      if (error) throw error
      if (clave) await llamarFuncion('PATCH', { id: u.id, clave })
    } else {
      await llamarFuncion('POST', { ...permisos, correo: campo(datos, 'correo'), clave })
    }
    await cargar()
    alCambiarPermisos()
  }

  return (
    <main>
      <header className="titulo">
        <h1>Usuarios</h1>
        <button className="boton" onClick={() => abrir('nuevo')}>
          Agregar usuario
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      {!filas && !error && <p className="vacio">Cargando usuarios…</p>}
      {filas && (
        <div className="tabla-marco">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Garantías</th>
                <th>Importaciones</th>
                <th>Montos</th>
                <th>Cuenta</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((p) => (
                <tr key={p.id} onClick={() => abrir(p)}>
                  <td data-titulo="Nombre">
                    <button className="enlace">{p.nombre}</button>
                  </td>
                  <td data-titulo="Correo">{p.correo}</td>
                  <td data-titulo="Garantías">{ACCESO[p.es_admin ? 'editar' : p.garantias]}</td>
                  <td data-titulo="Importaciones">{ACCESO[p.es_admin ? 'editar' : p.importaciones]}</td>
                  <td data-titulo="Montos">
                    {p.es_admin || (p.ver_montos && p.importaciones !== 'ninguno') ? 'Visibles' : 'Ocultos'}
                  </td>
                  <td data-titulo="Cuenta">
                    <span className="estado">
                      <i className={p.activo ? 'led verde' : 'led'} />
                      {!p.activo ? 'Desactivada' : p.es_admin ? 'Administrador' : 'Activa'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {abierto && (
        <Panel
          titulo={u ? u.nombre : 'Agregar usuario'}
          textoGuardar={u ? 'Guardar cambios' : 'Agregar usuario'}
          alGuardar={guardar}
          alCerrar={() => setAbierto(null)}
        >
          <Campo etiqueta="Nombre" name="nombre" required defaultValue={u?.nombre} />
          {u ? (
            <Campo etiqueta="Correo" value={u.correo} readOnly />
          ) : (
            <Campo etiqueta="Correo" name="correo" type="email" required />
          )}
          <div className="ancho">
            <Campo
              etiqueta={u ? 'Nueva contraseña' : 'Contraseña inicial'}
              name="clave"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required={!u}
              ayuda={u ? 'Déjala vacía para no cambiarla. Si la cambias, la persona elegirá una propia al entrar.' : 'Mínimo 8 caracteres. La persona la cambiará al entrar por primera vez.'}
            />
          </div>
          <label className="casilla ancho">
            <input type="checkbox" name="es_admin" checked={esAdmin} onChange={(e) => setEsAdmin(e.target.checked)} />
            Administrador: ve y edita todo, y gestiona usuarios
          </label>
          {!esAdmin && (
            <>
              <ElegirAcceso nombre="garantias" etiqueta="Garantías" valor={u?.garantias ?? 'ninguno'} />
              <ElegirAcceso nombre="importaciones" etiqueta="Importaciones" valor={u?.importaciones ?? 'ninguno'} />
              <label className="casilla ancho">
                <input type="checkbox" name="ver_montos" defaultChecked={u?.ver_montos} />
                Puede ver los montos de las importaciones
              </label>
            </>
          )}
          {u && (
            <label className="casilla ancho">
              <input type="checkbox" name="activo" defaultChecked={u.activo} />
              Cuenta activa
            </label>
          )}
        </Panel>
      )}
    </main>
  )
}
