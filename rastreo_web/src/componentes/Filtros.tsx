interface Props {
  opciones: { valor: string; texto: string; cantidad: number }[]
  elegido: string
  alElegir: (valor: string) => void
  busqueda: string
  alBuscar: (texto: string) => void
  ejemplo: string
}

export function Filtros({ opciones, elegido, alElegir, busqueda, alBuscar, ejemplo }: Props) {
  return (
    <div className="filtros">
      <div className="filtro-estados" role="group" aria-label="Filtrar por estado">
        {opciones.map((o) => (
          <button key={o.valor} type="button" aria-pressed={elegido === o.valor} onClick={() => alElegir(o.valor)}>
            {o.texto} <span>{o.cantidad}</span>
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Buscar"
        placeholder={ejemplo}
        value={busqueda}
        onChange={(e) => alBuscar(e.target.value)}
      />
    </div>
  )
}
