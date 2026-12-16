import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !clave) {
  throw new Error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Revisa .env.example.')
}

export const supabase = createClient(url, clave, { db: { schema: 'portal' } })

const POR_PAGINA = 1000

/** La API entrega como máximo 1000 filas por consulta; esto las trae todas. */
export async function traerTodo<T>(tabla: string, columnas: string): Promise<T[]> {
  const filas: T[] = []
  for (;;) {
    const { data, error } = await supabase
      .from(tabla)
      .select(columnas)
      .order('id', { ascending: false })
      .range(filas.length, filas.length + POR_PAGINA - 1)
    if (error) throw error
    filas.push(...(data as T[]))
    if (data.length < POR_PAGINA) return filas
  }
}

export function mensajeError(e: unknown): string {
  const { code, message } = (e ?? {}) as { code?: string; message?: string }
  if (code === '42501') return 'Tu usuario no tiene permiso para hacer este cambio.'
  if (code === '23514' && message?.includes('llegada_despues_de_salida'))
    return 'La fecha de llegada no puede ser anterior a la de salida.'
  if (code === 'PGRST106') return 'Falta exponer el esquema "portal" en la configuración de la API de Supabase.'
  if (message?.includes('Failed to fetch')) return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.'
  return message || 'Algo falló. Intenta de nuevo.'
}
