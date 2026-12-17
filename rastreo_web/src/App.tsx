import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Campo } from './componentes/Campo'
import { Logo } from './componentes/Logo'
import { Panel } from './componentes/Panel'
import { mensajeError, supabase } from './lib/supabase'
import type { Perfil } from './lib/tipos'
import { Acceso } from './paginas/Acceso'
import { CambiarClave } from './paginas/CambiarClave'
import { Garantias } from './paginas/Garantias'
import { Importaciones } from './paginas/Importaciones'
import { Usuarios } from './paginas/Usuarios'

function suscribirHash(avisar: () => void) {
  window.addEventListener('hashchange', avisar)
  return () => window.removeEventListener('hashchange', avisar)
}

export default function App() {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (sesion === undefined) return null
  if (!sesion) return <Acceso />
  if (sesion.user.user_metadata.debe_cambiar_clave === true) return <CambiarClave correo={sesion.user.email} />
  return <Portal key={sesion.user.id} usuarioId={sesion.user.id} />
}

function Portal({ usuarioId }: { usuarioId: string }) {
  // undefined: cargando. null: tiene cuenta pero no acceso a este portal.
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined)
  const [error, setError] = useState('')
  const [verCuenta, setVerCuenta] = useState(false)
  const hash = useSyncExternalStore(suscribirHash, () => window.location.hash)

  const cargarPerfil = useCallback(
    () =>
      supabase
        .from('perfiles')
        .select('id, nombre, correo, es_admin, activo, garantias, importaciones, ver_montos')
        .eq('id', usuarioId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) setError(mensajeError(error))
          else setPerfil(data as Perfil | null)
        }),
    [usuarioId],
  )
  useEffect(() => {
    void cargarPerfil()
  }, [cargarPerfil])

  const salir = () => void supabase.auth.signOut({ scope: 'local' })

  if (perfil === undefined && !error) return <p className="vacio">Cargando…</p>

  const admin = perfil?.es_admin ?? false
  const garantias = admin ? 'editar' : (perfil?.garantias ?? 'ninguno')
  const importaciones = admin ? 'editar' : (perfil?.importaciones ?? 'ninguno')
  const paginas = perfil?.activo
    ? [
        garantias !== 'ninguno' && {
          ruta: '#/garantias',
          nombre: 'Garantías',
          vista: <Garantias puedeEditar={garantias === 'editar'} />,
        },
        importaciones !== 'ninguno' && {
          ruta: '#/importaciones',
          nombre: 'Importaciones',
          vista: <Importaciones puedeEditar={importaciones === 'editar'} veMontos={admin || perfil.ver_montos} />,
        },
        admin && {
          ruta: '#/usuarios',
          nombre: 'Usuarios',
          vista: <Usuarios alCambiarPermisos={() => void cargarPerfil()} />,
        },
      ].filter((p) => p !== false)
    : []
  const actual = paginas.find((p) => p.ruta === hash) ?? paginas[0]

  return (
    <>
      <header className="barra">
        <Logo />
        <nav aria-label="Módulos">
          {paginas.map((p) => (
            <a key={p.ruta} href={p.ruta} aria-current={p === actual ? 'page' : undefined}>
              {p.nombre}
            </a>
          ))}
        </nav>
        <div className="cuenta">
          {perfil && (
            <button className="boton-plano" onClick={() => setVerCuenta(true)}>
              Mi cuenta
            </button>
          )}
          <button className="boton-plano" onClick={salir}>
            Salir
          </button>
        </div>
      </header>

      {actual ? (
        actual.vista
      ) : (
        <p className={error ? 'error aviso' : 'vacio'}>
          {error ||
            (perfil && !perfil.activo
              ? 'Tu cuenta está desactivada. Habla con el administrador del portal.'
              : 'Tu cuenta todavía no tiene acceso a ningún módulo. Pídeselo al administrador del portal.')}
        </p>
      )}

      {verCuenta && perfil && (
        <Panel
          titulo={perfil.nombre}
          textoGuardar="Cambiar contraseña"
          alCerrar={() => setVerCuenta(false)}
          alGuardar={async (datos) => {
            if (datos.get('clave') !== datos.get('repetida')) throw new Error('Las dos contraseñas no son iguales.')
            const { error } = await supabase.auth.updateUser({ password: String(datos.get('clave')) })
            if (error)
              throw error.code === 'same_password' ? new Error('La nueva contraseña debe ser distinta a la actual.') : error
          }}
        >
          <p className="ancho ayuda">{perfil.correo}</p>
          <Campo
            etiqueta="Nueva contraseña"
            name="clave"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            ayuda="Mínimo 8 caracteres"
          />
          <Campo
            etiqueta="Repite la contraseña"
            name="repetida"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Panel>
      )}
    </>
  )
}
