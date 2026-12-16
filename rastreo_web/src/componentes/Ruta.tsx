import { dias, diasEntre, formatoFecha, hoy } from '../lib/formato'
import type { Importacion } from '../lib/tipos'

const PUNTOS = 24

function resumen({ estado, fecha_salida, fecha_llegada }: Importacion): { texto: string; atrasada?: boolean } {
  if (estado === 'En aduana') return { texto: 'En aduana, pagando aranceles' }
  if (estado === 'En bodega') return { texto: 'Recibida en bodega' }
  if (!fecha_llegada) return { texto: 'Sin fecha de llegada' }
  const hoyStr = hoy()
  if (fecha_salida && fecha_salida > hoyStr) return { texto: `Sale en ${dias(diasEntre(hoyStr, fecha_salida))}` }
  const faltan = diasEntre(hoyStr, fecha_llegada)
  if (faltan < 0) return { texto: `Debía llegar hace ${dias(-faltan)}`, atrasada: true }
  return { texto: faltan === 0 ? 'Llega hoy al puerto' : `Llega al puerto en ${dias(faltan)}` }
}

function avance({ estado, fecha_salida, fecha_llegada }: Importacion): number {
  if (estado !== 'En tránsito') return PUNTOS
  if (!fecha_salida || !fecha_llegada) return 0
  const total = diasEntre(fecha_salida, fecha_llegada)
  const van = diasEntre(fecha_salida, hoy())
  if (van < 0) return 0
  return total === 0 ? PUNTOS : Math.min(PUNTOS, Math.max(1, Math.round((van / total) * PUNTOS)))
}

/** Tira de LEDs: se enciende según el avance del viaje, y luego aduana y bodega. */
export function Ruta({ importacion: i }: { importacion: Importacion }) {
  const encendidos = avance(i)
  const { texto, atrasada } = resumen(i)
  const viaje = i.fecha_salida && i.fecha_llegada ? diasEntre(i.fecha_salida, i.fecha_llegada) : null
  return (
    <div className="ruta">
      <p className={atrasada ? 'ruta-resumen atrasada' : 'ruta-resumen'}>
        {texto}
        {viaje !== null && <span> Viaje de {dias(viaje)}</span>}
      </p>
      <div className="tira" aria-hidden="true">
        <div className="tira-viaje">
          {Array.from({ length: PUNTOS }, (_, n) => (
            <i key={n} className={n < encendidos ? 'led menta' : 'led'} />
          ))}
        </div>
        <i className={i.estado !== 'En tránsito' ? 'led grande ambar' : 'led grande'} />
        <i className={i.estado === 'En bodega' ? 'led grande menta' : 'led grande'} />
      </div>
      <div className="tira-textos">
        <div className="tira-viaje">
          <span>{i.fecha_salida ? `Salida ${formatoFecha(i.fecha_salida)}` : 'Salida sin fecha'}</span>
          <span>{i.fecha_llegada ? `Llegada ${formatoFecha(i.fecha_llegada)}` : 'Llegada sin fecha'}</span>
        </div>
        <span>Aduana</span>
        <span>Bodega</span>
      </div>
    </div>
  )
}
