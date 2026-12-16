import { useState } from 'react'
import { Campo } from '../componentes/Campo'
import { Logo } from '../componentes/Logo'
import { mensajeError, supabase } from '../lib/supabase'

export function Acceso() {
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)

  async function entrar(datos: FormData) {
    setEntrando(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({
      email: String(datos.get('correo')).trim(),
      password: String(datos.get('clave')),
    })
    if (error) {
      setError(error.code === 'invalid_credentials' ? 'El correo o la contraseña no coinciden.' : mensajeError(error))
      setEntrando(false)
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
          void entrar(new FormData(e.currentTarget))
        }}
      >
        <h2>Entra al portal</h2>
        <Campo etiqueta="Correo" name="correo" type="email" autoComplete="username" required autoFocus />
        <Campo etiqueta="Contraseña" name="clave" type="password" autoComplete="current-password" required />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="boton" disabled={entrando}>
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="ayuda">Si no tienes cuenta u olvidaste tu contraseña, pídela al administrador del portal.</p>
      </form>
    </div>
  )
}
