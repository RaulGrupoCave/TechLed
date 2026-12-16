import { useEffect, useRef, useState, type ReactNode } from 'react'
import { mensajeError } from '../lib/supabase'

interface Props {
  titulo: string
  children: ReactNode
  /** Contenido bajo el formulario, por ejemplo el historial. */
  extra?: ReactNode
  /** Sin esta función el panel es de solo lectura. */
  alGuardar?: (datos: FormData) => Promise<void>
  textoGuardar?: string
  alCerrar: () => void
}

export function Panel({ titulo, children, extra, alGuardar, textoGuardar = 'Guardar cambios', alCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const modificado = useRef(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  function cerrar() {
    if (modificado.current && !confirm('Hay cambios sin guardar. ¿Cerrar de todas formas?')) return
    alCerrar()
  }

  async function enviar(form: HTMLFormElement) {
    if (!alGuardar || guardando) return
    setGuardando(true)
    setError('')
    try {
      await alGuardar(new FormData(form))
      alCerrar()
    } catch (e) {
      setError(mensajeError(e))
      setGuardando(false)
    }
  }

  return (
    <dialog
      ref={ref}
      className="panel"
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault()
        cerrar()
      }}
    >
      <form
        onInput={() => {
          modificado.current = true
        }}
        onSubmit={(e) => {
          e.preventDefault()
          void enviar(e.currentTarget)
        }}
      >
        <header className="panel-cabeza">
          <h2>{titulo}</h2>
          <button type="button" className="boton-plano" onClick={cerrar}>
            Cerrar
          </button>
        </header>
        <div className="panel-cuerpo">
          <fieldset disabled={!alGuardar || guardando} className="campos">
            {children}
          </fieldset>
          {extra}
        </div>
        {alGuardar && (
          <footer className="panel-pie">
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="boton" disabled={guardando}>
              {guardando ? 'Guardando…' : textoGuardar}
            </button>
          </footer>
        )}
      </form>
    </dialog>
  )
}
