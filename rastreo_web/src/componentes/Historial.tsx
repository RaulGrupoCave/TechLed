import { useEffect, useState } from 'react'
import { formatoFecha, formatoFechaHora, formatoMonto } from '../lib/formato'
import { mensajeError, supabase } from '../lib/supabase'
import type { Cambio } from '../lib/tipos'

const NOMBRES: Record<string, string> = {
  marca: 'Marca',
  modelo: 'Modelo',
  numero_serie: 'Número de serie',
  rrnn: 'RRNN',
  fecha_ingreso: 'Fecha de ingreso',
  estado: 'Estado',
  metodo: 'Método',
  vendedor: 'Vendedor',
  cliente: 'Cliente',
  observaciones: 'Observaciones',
  descripcion: 'Descripción',
  fecha_salida: 'Fecha de salida',
  fecha_llegada: 'Fecha de llegada',
  monto: 'Monto',
}

function valor(campo: string, v: unknown) {
  if (v === null || v === undefined) return 'vacío'
  if (campo.startsWith('fecha_')) return formatoFecha(String(v))
  if (campo === 'monto') return formatoMonto(Number(v))
  return String(v)
}

export function Historial({ tablas, registroId }: { tablas: string[]; registroId: number }) {
  const [cambios, setCambios] = useState<Cambio[] | null>(null)
  const [error, setError] = useState('')
  const clave = tablas.join(',')

  useEffect(() => {
    let vigente = true
    void supabase
      .from('historial')
      .select('id, tabla, accion, cambios, usuario_nombre, fecha')
      .in('tabla', clave.split(','))
      .eq('registro_id', registroId)
      .order('id', { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (!vigente) return
        if (error) setError(mensajeError(error))
        else setCambios(data as Cambio[])
      })
    return () => {
      vigente = false
    }
  }, [clave, registroId])

  return (
    <section className="historial">
      <h3>Historial</h3>
      {error && <p className="error">{error}</p>}
      {!cambios && !error && <p className="ayuda">Cargando historial…</p>}
      <ol>
        {cambios?.map((c) => (
          <li key={c.id}>
            <p>
              <strong>{c.usuario_nombre}</strong>, {formatoFechaHora(c.fecha)}
            </p>
            {c.accion === 'creó' ? (
              <p className="ayuda">{c.tabla === 'importacion_montos' ? 'Registró el monto' : 'Creó el registro'}</p>
            ) : (
              <ul>
                {Object.entries(c.cambios).map(([k, { antes, despues }]) => (
                  <li key={k}>
                    {NOMBRES[k] ?? k}: <del>{valor(k, antes)}</del> <ins>{valor(k, despues)}</ins>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
