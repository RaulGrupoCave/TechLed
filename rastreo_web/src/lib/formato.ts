const fechaCorta = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const fechaHora = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' })
const dinero = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })

export const formatoFecha = (f: string | null) => (f ? fechaCorta.format(new Date(f)) : '')
export const formatoFechaHora = (f: string) => fechaHora.format(new Date(f))
export const formatoMonto = (n: number) => dinero.format(n)

/** Fecha local de hoy como AAAA-MM-DD. */
export function hoy(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const diasEntre = (desde: string, hasta: string) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000)

export const dias = (n: number) => (n === 1 ? '1 día' : `${n} días`)

/** Minúsculas y sin tildes, para buscar "Perez" y encontrar "Pérez". */
export const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Valores ya usados, sin repetir, para ofrecerlos en una lista y evitar variantes del mismo nombre. */
export const sugerencias = (valores: (string | null)[]) =>
  [...new Set(valores.filter((v): v is string => Boolean(v)))].sort().map((v) => ({ valor: v, texto: v }))

/** Valor de un campo de formulario: sin espacios sobrantes, y null si quedó vacío. */
export function campo(datos: FormData, nombre: string): string | null {
  const v = datos.get(nombre)
  return typeof v === 'string' && v.trim() ? v.trim() : null
}
