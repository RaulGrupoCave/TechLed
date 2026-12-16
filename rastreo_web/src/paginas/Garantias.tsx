import { useCallback, useEffect, useState } from 'react'
import { Campo } from '../componentes/Campo'
import { Filtros } from '../componentes/Filtros'
import { Historial } from '../componentes/Historial'
import { CampoLista, Lista } from '../componentes/Lista'
import { Panel } from '../componentes/Panel'
import { campo, formatoFecha, hoy, normalizar, sugerencias } from '../lib/formato'
import { mensajeError, supabase, traerTodo } from '../lib/supabase'
import { ESTADOS_GARANTIA, type EstadoGarantia, type Garantia } from '../lib/tipos'

const CAMPOS = ['marca', 'modelo', 'numero_serie', 'rrnn', 'fecha_ingreso', 'estado', 'metodo', 'vendedor', 'cliente', 'observaciones']
const SIN_ESTADO = 'Sin estado'
const COLOR: Record<string, string> = {
  'Ingreso reciente': 'azul',
  'Por retirar': 'ambar',
  Retirada: 'verde',
  'Cambio de producto': 'rojo',
}
const OPCIONES_ESTADO = [
  ...ESTADOS_GARANTIA.map((e) => ({ valor: e as string, texto: e as string, color: COLOR[e] })),
  { valor: '', texto: SIN_ESTADO, color: '' },
]

export function Garantias({ puedeEditar }: { puedeEditar: boolean }) {
  const [filas, setFilas] = useState<Garantia[] | null>(null)
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState<Garantia | 'nueva' | null>(null)
  const [estado, setEstado] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [guardandoEstado, setGuardandoEstado] = useState<number[]>([])
  const [errorEstado, setErrorEstado] = useState<{ id: number; mensaje: string } | null>(null)

  const cargar = useCallback(
    () =>
      traerTodo<Garantia>('garantias', ['id', ...CAMPOS].join(', ')).then(
        (f) => {
          setFilas(f.sort((a, b) => (b.fecha_ingreso ?? '').localeCompare(a.fecha_ingreso ?? '')))
          setError('')
        },
        (e) => setError(mensajeError(e)),
      ),
    [],
  )
  useEffect(() => {
    void cargar()
  }, [cargar])

  const todas = filas ?? []
  const texto = normalizar(busqueda.trim())
  const visibles = todas.filter(
    (g) =>
      (!estado || (g.estado ?? SIN_ESTADO) === estado) &&
      (!texto ||
        normalizar(
          [g.marca, g.modelo, g.numero_serie, g.rrnn, g.metodo, g.vendedor, g.cliente, g.observaciones].join(' '),
        ).includes(texto)),
  )
  const opciones = [...ESTADOS_GARANTIA, SIN_ESTADO].map((e) => ({
    valor: e,
    texto: e,
    cantidad: todas.filter((g) => (g.estado ?? SIN_ESTADO) === e).length,
  }))

  const g = abierta === 'nueva' ? null : abierta

  async function guardar(datos: FormData) {
    const valores = Object.fromEntries(CAMPOS.map((c) => [c, campo(datos, c)]))
    const consulta = g
      ? supabase.from('garantias').update(valores).eq('id', g.id)
      : supabase.from('garantias').insert(valores)
    // .single() convierte en error una edición que la base no permitió (0 filas).
    const { error } = await consulta.select('id').single()
    if (error) throw error.code === 'PGRST116' ? { code: '42501' } : error
    await cargar()
  }

  /** Cambia solo el estado, desde la tabla. */
  async function cambiarEstado(id: number, valor: string) {
    const nuevo = (valor || null) as EstadoGarantia | null
    setErrorEstado(null)
    setGuardandoEstado((ids) => [...ids, id])
    const { error } = await supabase.from('garantias').update({ estado: nuevo }).eq('id', id).select('id').single()
    setGuardandoEstado((ids) => ids.filter((x) => x !== id))
    if (error) setErrorEstado({ id, mensaje: mensajeError(error.code === 'PGRST116' ? { code: '42501' } : error) })
    else setFilas((fs) => fs && fs.map((f) => (f.id === id ? { ...f, estado: nuevo } : f)))
  }

  return (
    <main>
      <header className="titulo">
        <h1>Garantías</h1>
        {puedeEditar && (
          <button className="boton" onClick={() => setAbierta('nueva')}>
            Agregar garantía
          </button>
        )}
      </header>

      <Filtros
        opciones={[{ valor: '', texto: 'Todas', cantidad: todas.length }, ...opciones]}
        elegido={estado}
        alElegir={setEstado}
        busqueda={busqueda}
        alBuscar={setBusqueda}
        ejemplo="Buscar serie, modelo, cliente…"
      />

      {error && <p className="error">{error}</p>}
      {!filas && !error && <p className="vacio">Cargando garantías…</p>}
      {filas && visibles.length === 0 && (
        <p className="vacio">
          {todas.length ? 'Ninguna garantía coincide con el filtro.' : 'Todavía no hay garantías registradas.'}
        </p>
      )}

      {visibles.length > 0 && (
        <div className="tabla-marco">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Número de serie</th>
                <th>RRNN</th>
                <th>Ingreso</th>
                <th>Cliente</th>
                <th>Método</th>
                <th>Vendedor</th>
                <th>Estado</th>
                <th>Observaciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((g) => (
                <tr key={g.id} onClick={() => setAbierta(g)}>
                  <td data-titulo="Producto">
                    <button className="enlace" aria-label={`Abrir ${g.marca} ${g.modelo}`}>
                      {g.marca} {g.modelo}
                    </button>
                  </td>
                  <td data-titulo="Serie">{g.numero_serie}</td>
                  <td data-titulo="RRNN">{g.rrnn}</td>
                  <td data-titulo="Ingreso" className="fijo">
                    {formatoFecha(g.fecha_ingreso)}
                  </td>
                  <td data-titulo="Cliente">{g.cliente}</td>
                  <td data-titulo="Método">{g.metodo}</td>
                  <td data-titulo="Vendedor">{g.vendedor}</td>
                  <td data-titulo="Estado" onClick={puedeEditar ? (e) => e.stopPropagation() : undefined}>
                    {puedeEditar ? (
                      <div>
                        <Lista
                          compacta
                          nombre="Cambiar estado"
                          opciones={OPCIONES_ESTADO}
                          valor={g.estado ?? ''}
                          ocupada={guardandoEstado.includes(g.id)}
                          alElegir={(v) => void cambiarEstado(g.id, v)}
                        />
                        {errorEstado?.id === g.id && (
                          <p className="error" role="alert">
                            {errorEstado.mensaje}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="estado fijo">
                        <i className={`led ${COLOR[g.estado ?? ''] ?? ''}`} />
                        {g.estado ?? SIN_ESTADO}
                      </span>
                    )}
                  </td>
                  <td data-titulo="Observaciones" className="observaciones">
                    {g.observaciones}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {abierta && (
        <Panel
          titulo={g ? `${g.marca} ${g.modelo}` : 'Agregar garantía'}
          textoGuardar={g ? 'Guardar cambios' : 'Agregar garantía'}
          alGuardar={puedeEditar ? guardar : undefined}
          alCerrar={() => setAbierta(null)}
          extra={g && <Historial tablas={['garantias']} registroId={g.id} />}
        >
          <div className="ancho">
            <CampoLista
              etiqueta="Estado"
              name="estado"
              opciones={OPCIONES_ESTADO}
              inicial={g ? g.estado : 'Ingreso reciente'}
            />
          </div>
          <div className="campo ancho">
            <label htmlFor="observaciones">Observaciones</label>
            <textarea id="observaciones" name="observaciones" rows={4} defaultValue={g?.observaciones ?? ''} />
          </div>
          <CampoLista etiqueta="Marca" name="marca" required libre inicial={g?.marca} opciones={sugerencias(todas.map((x) => x.marca))} />
          <CampoLista etiqueta="Modelo" name="modelo" required libre inicial={g?.modelo} opciones={sugerencias(todas.map((x) => x.modelo))} />
          <Campo etiqueta="Número de serie" name="numero_serie" defaultValue={g?.numero_serie ?? ''} />
          <Campo etiqueta="RRNN" name="rrnn" defaultValue={g?.rrnn ?? ''} />
          <Campo etiqueta="Fecha de ingreso" name="fecha_ingreso" type="date" defaultValue={g ? (g.fecha_ingreso ?? '') : hoy()} />
          <CampoLista etiqueta="Método" name="metodo" libre inicial={g?.metodo} opciones={sugerencias(['N/C', 'Reparada', ...todas.map((x) => x.metodo)])} />
          <CampoLista etiqueta="Vendedor" name="vendedor" libre inicial={g?.vendedor} opciones={sugerencias(todas.map((x) => x.vendedor))} />
          <CampoLista etiqueta="Cliente" name="cliente" libre inicial={g?.cliente} opciones={sugerencias(todas.map((x) => x.cliente))} />
        </Panel>
      )}
    </main>
  )
}
