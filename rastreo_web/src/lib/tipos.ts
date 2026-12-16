export type Acceso = 'ninguno' | 'ver' | 'editar'

export interface Perfil {
  id: string
  nombre: string
  correo: string
  es_admin: boolean
  activo: boolean
  garantias: Acceso
  importaciones: Acceso
  ver_montos: boolean
}

// Deben coincidir con los "check" de supabase/portal/01_esquema.sql.
export const ESTADOS_GARANTIA = ['Ingreso reciente', 'Por retirar', 'Retirada', 'Cambio de producto'] as const
export const ESTADOS_IMPORTACION = ['En tránsito', 'En aduana', 'En bodega'] as const

export type EstadoGarantia = (typeof ESTADOS_GARANTIA)[number]
export type EstadoImportacion = (typeof ESTADOS_IMPORTACION)[number]

/** Una fila de una lista desplegable. Con `color` muestra su LED. */
export interface Opcion {
  valor: string
  texto: string
  color?: string
}

export interface Garantia {
  id: number
  marca: string
  modelo: string
  numero_serie: string | null
  rrnn: string | null
  fecha_ingreso: string | null
  estado: EstadoGarantia | null
  metodo: string | null
  vendedor: string | null
  cliente: string | null
  observaciones: string | null
}

export interface Importacion {
  id: number
  estado: EstadoImportacion
  marca: string
  descripcion: string | null
  fecha_salida: string | null
  fecha_llegada: string | null
  importacion_montos: { monto: number | null } | null
}

export interface Cambio {
  id: number
  tabla: string
  accion: string
  cambios: Record<string, { antes: unknown; despues: unknown }>
  usuario_nombre: string
  fecha: string
}
