import { useState } from 'react'
import { Campo } from '../componentes/Campo'
import { Logo } from '../componentes/Logo'
import { mensajeError, supabase } from '../lib/supabase'

/** La contraseña actual la puso un administrador (cuenta nueva o cambio) y la persona debe elegir la suya. */
export function CambiarClave({ correo }: { correo?: string }) {
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(datos: FormData) {
    const clave = String(datos.get('clave'))
    if (clave !== datos.get('repetida')) return setError('Las dos contraseñas no son iguales.')
    setGuardando(true)
    setError('')
    // Al quitar la marca cambia la sesión y App muestra el portal.
    const { error } = await supabase.auth.updateUser({ password: clave, data: { debe_cambiar_clave: false } })
    if (error) {
      setError(
        error.code === 'same_password' ? 'La nueva contraseña debe ser distinta a la que te dieron.' : mensajeError(error),
      )
      setGuardando(false)
    }
  }

  return (
    <div className="acceso">
      <h1>
        <Logo />
      </h1>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void guardar(new FormData(e.currentTarget))
        }}
      >
        <h2>Crea tu contraseña</h2>
        <p className="ayuda">Entraste con una contraseña que te dio el administrador. Cámbiala por una tuya para continuar.</p>
        {/* Para que el navegador guarde la contraseña nueva con el correo correcto. */}
        <input type="email" name="correo" autoComplete="username" value={correo ?? ''} readOnly hidden />
        <Campo
          etiqueta="Nueva contraseña"
          name="clave"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          autoFocus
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
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar y continuar'}
        </button>
        <button type="button" className="boton-plano" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>
          Salir
        </button>
      </form>
    </div>
  )
}
