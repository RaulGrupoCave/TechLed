import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { normalizar } from '../lib/formato'
import type { Opcion } from '../lib/tipos'

interface PropsLista {
  opciones: Opcion[]
  valor: string
  alElegir: (valor: string) => void
  /** Id del texto que nombra la lista. */
  etiquetadaPor?: string
  /** Nombre de la lista cuando no hay una etiqueta visible. */
  nombre?: string
  descritaPor?: string
  /** Permite usar un texto que no está en las opciones. */
  libre?: boolean
  /** Versión pequeña y sin buscador, para usar dentro de una tabla. */
  compacta?: boolean
  invalida?: boolean
  /** Se está guardando: no se puede volver a elegir. */
  ocupada?: boolean
}

const ALTO = 340
const ANCHO_MINIMO = 240
const MARGEN = 8

/** Ubica la lista bajo el botón, o encima si abajo no hay espacio. */
function ubicar(boton: HTMLElement): CSSProperties {
  const r = boton.getBoundingClientRect()
  const ventana = document.documentElement.clientWidth
  const width = Math.min(Math.max(r.width, ANCHO_MINIMO), ventana - MARGEN * 2)
  const left = Math.max(MARGEN, Math.min(r.left, ventana - width - MARGEN))
  const abajo = window.innerHeight - r.bottom - MARGEN * 2
  const arriba = r.top - MARGEN * 2
  return abajo < ALTO && arriba > abajo
    ? { left, width, bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(ALTO, arriba) }
    : { left, width, top: r.bottom + 4, maxHeight: Math.min(ALTO, abajo) }
}

/** Lista desplegable, con el buscador dentro salvo en la versión compacta. */
export function Lista({
  opciones,
  valor,
  alElegir,
  etiquetadaPor,
  nombre,
  descritaPor,
  libre,
  compacta,
  invalida,
  ocupada,
}: PropsLista) {
  const id = useId()
  const boton = useRef<HTMLButtonElement>(null)
  const caja = useRef<HTMLDivElement>(null)
  const buscador = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const [abierta, setAbierta] = useState(false)
  const [posicion, setPosicion] = useState<CSSProperties>()
  const [busqueda, setBusqueda] = useState('')
  const [activa, setActiva] = useState(0)

  useEffect(() => {
    if (!abierta) return
    const mover = () => boton.current && setPosicion(ubicar(boton.current))
    window.addEventListener('scroll', mover, true)
    window.addEventListener('resize', mover)
    return () => {
      window.removeEventListener('scroll', mover, true)
      window.removeEventListener('resize', mover)
    }
  }, [abierta])

  const escrito = busqueda.trim()
  const visibles = opciones.filter((o) => normalizar(o.texto).includes(normalizar(escrito)))
  if (libre && escrito && !opciones.some((o) => normalizar(o.texto) === normalizar(escrito))) {
    visibles.push({ valor: escrito, texto: `Usar “${escrito}”` })
  }
  const actual = opciones.find((o) => o.valor === valor) ?? { valor, texto: valor }

  function elegir(o: Opcion) {
    caja.current?.hidePopover()
    if (o.valor !== valor && !ocupada) alElegir(o.valor)
  }

  function mover(a: number) {
    if (!visibles.length) return
    const n = (a + visibles.length) % visibles.length
    setActiva(n)
    document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: 'nearest' })
  }

  function alTeclear(e: KeyboardEvent) {
    const opcion = visibles[activa]
    if (e.key === 'ArrowDown') mover(activa + 1)
    else if (e.key === 'ArrowUp') mover(activa - 1)
    else if (e.key === 'Enter' || (compacta && e.key === ' ')) {
      if (opcion) elegir(opcion)
    } else {
      // Tab conserva lo escrito y sigue al campo siguiente.
      if (e.key === 'Tab') {
        if (escrito && opcion) elegir(opcion)
        else caja.current?.hidePopover()
      }
      return
    }
    e.preventDefault()
  }

  return (
    <>
      <button
        ref={boton}
        type="button"
        className={compacta ? 'lista-boton compacta' : 'lista-boton'}
        popoverTarget={`${id}-caja`}
        aria-haspopup="listbox"
        aria-expanded={abierta}
        aria-label={nombre && `${nombre}: ${actual.texto}`}
        aria-labelledby={etiquetadaPor && `${etiquetadaPor} ${id}-valor`}
        aria-describedby={descritaPor}
        data-invalida={invalida || undefined}
        // No se usa disabled porque haría perder el foco del teclado.
        aria-busy={ocupada}
      >
        {actual.color !== undefined && <i className={`led ${actual.color}`} />}
        <span id={`${id}-valor`} className="lista-valor">
          {actual.texto}
        </span>
        <svg className="lista-flecha" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </button>
      <div
        ref={caja}
        id={`${id}-caja`}
        popover="auto"
        className="lista-caja"
        style={posicion}
        onBeforeToggle={(e) => {
          if (e.newState !== 'open' || !boton.current) return
          setPosicion(ubicar(boton.current))
          setBusqueda('')
          setActiva(Math.max(0, opciones.findIndex((o) => o.valor === valor)))
          setAbierta(true)
        }}
        onToggle={(e) => {
          if (e.newState === 'closed') setAbierta(false)
          else if (compacta) lista.current?.focus()
          // En pantallas táctiles no se enfoca, para que el teclado no tape la lista.
          else if (matchMedia('(pointer: fine)').matches) buscador.current?.focus()
        }}
        // Buscar no cuenta como un cambio en el formulario.
        onInput={(e) => e.stopPropagation()}
      >
        {abierta && (
          <>
            {!compacta && (
              <input
                ref={buscador}
                type="text"
                role="combobox"
                aria-label={libre ? 'Buscar o escribir uno nuevo' : 'Buscar'}
                aria-expanded="true"
                aria-controls={`${id}-opciones`}
                aria-activedescendant={visibles.length ? `${id}-${activa}` : undefined}
                autoComplete="off"
                placeholder={libre ? 'Buscar o escribir…' : 'Buscar…'}
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value)
                  setActiva(0)
                }}
                onKeyDown={alTeclear}
              />
            )}
            <ul
              ref={lista}
              id={`${id}-opciones`}
              role="listbox"
              aria-label={nombre ?? 'Opciones'}
              tabIndex={-1}
              // Sin buscador, el teclado se maneja desde la propia lista.
              aria-activedescendant={compacta ? `${id}-${activa}` : undefined}
              onKeyDown={compacta ? alTeclear : undefined}
            >
              {visibles.map((o, n) => (
                <li
                  key={o.valor}
                  id={`${id}-${n}`}
                  role="option"
                  aria-selected={o.valor === valor}
                  data-activa={n === activa || undefined}
                  onPointerMove={() => setActiva(n)}
                  onClick={() => elegir(o)}
                >
                  {o.color !== undefined && <i className={`led ${o.color}`} />}
                  {o.texto}
                </li>
              ))}
            </ul>
            {!visibles.length && (
              <p className="lista-vacia">{libre && !escrito ? 'Escribe para agregar uno.' : 'Sin resultados.'}</p>
            )}
          </>
        )}
      </div>
    </>
  )
}

interface PropsCampo {
  etiqueta: string
  name: string
  opciones: Opcion[]
  inicial?: string | null
  ayuda?: string
  libre?: boolean
  required?: boolean
}

/** Lista con etiqueta que entrega su valor al formulario, como cualquier campo. */
export function CampoLista({ etiqueta, name, opciones, inicial, ayuda, libre, required }: PropsCampo) {
  const id = useId()
  const contenedor = useRef<HTMLDivElement>(null)
  const oculto = useRef<HTMLInputElement>(null)
  const [valor, setValor] = useState(inicial ?? '')
  const [falta, setFalta] = useState(false)
  const puedeVaciarse = libre && !required && valor !== ''
  const nota = falta ? 'Completa este campo.' : ayuda

  return (
    <div ref={contenedor} className="campo">
      <span id={id} className="etiqueta">
        {etiqueta}
      </span>
      <Lista
        opciones={puedeVaciarse ? [...opciones, { valor: '', texto: 'Dejar vacío' }] : opciones}
        valor={valor}
        etiquetadaPor={id}
        descritaPor={nota ? `${id}-nota` : undefined}
        libre={libre}
        invalida={falta}
        alElegir={(v) => {
          setValor(v)
          setFalta(false)
          // Avisa al panel que hay cambios sin guardar.
          oculto.current?.dispatchEvent(new Event('input', { bubbles: true }))
        }}
      />
      <input
        ref={oculto}
        className="lista-oculta"
        name={name}
        value={valor}
        required={required}
        tabIndex={-1}
        aria-hidden="true"
        onChange={() => {}}
        onInvalid={(e) => {
          e.preventDefault()
          setFalta(true)
          if (e.currentTarget.form?.querySelector('input:invalid') === e.currentTarget) {
            contenedor.current?.querySelector('button')?.focus()
          }
        }}
      />
      {nota && (
        <p id={`${id}-nota`} className={falta ? 'ayuda error' : 'ayuda'}>
          {nota}
        </p>
      )}
    </div>
  )
}
