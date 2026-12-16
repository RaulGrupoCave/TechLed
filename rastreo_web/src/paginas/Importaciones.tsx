import { useCallback, useEffect, useState } from 'react'
import { Campo } from '../componentes/Campo'
import { Filtros } from '../componentes/Filtros'
import { Historial } from '../componentes/Historial'
import { CampoLista } from '../componentes/Lista'
import { Panel } from '../componentes/Panel'
import { Ruta } from '../componentes/Ruta'
import { campo, formatoMonto, normalizar, sugerencias } from '../lib/formato'
import { mensajeError, supabase, traerTodo } from '../lib/supabase'
import { ESTADOS_IMPORTACION, type Importacion } from '../lib/tipos'

const COLUMNAS = 'id, estado, marca, descripcion, fecha_salida, fecha_llegada, importacion_montos(monto)'
const AYUDA_ESTADO: Record<string, string> = {
  'En tránsito': 'viajando hacia el puerto',
  'En aduana': 'en el puerto, pagando aranceles',
  'En bodega': 'salió de aduana y ya está en bodega',
}

/** Primero lo que está en camino y, dentro de cada estado, lo que llega antes. */
function ordenar(a: Importacion, b: Importacion) {
  return (
    ESTADOS_IMPORTACION.indexOf(a.estado) - ESTADOS_IMPORTACION.indexOf(b.estado) ||
    (a.fecha_llegada ?? '9999').localeCompare(b.fecha_llegada ?? '9999')
  )
}

export function Importaciones({ puedeEditar, veMontos }: { puedeEditar: boolean; veMontos: boolean }) {
  const [filas, setFilas] = useState<Importacion[] | null>(null)
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState<Importacion | 'nueva' | null>(null)
  const [estado, setEstado] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const cargar = useCallback(
    () =>
      traerTodo<Importacion>('importaciones', COLUMNAS).then(
        (f) => {
          setFilas(f.sort(ordenar))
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
    (i) => (!estado || i.estado === estado) && (!texto || normalizar(`${i.marca} ${i.descripcion ?? ''}`).includes(texto)),
  )
  const i = abierta === 'nueva' ? null : abierta

  async function guardar(datos: FormData) {
    const monto = campo(datos, 'monto')
    const { error } = await supabase.rpc('guardar_importacion', {
      p_id: i?.id ?? null,
      p_estado: campo(datos, 'estado'),
      p_marca: campo(datos, 'marca'),
      p_descripcion: campo(datos, 'descripcion'),
      p_fecha_salida: campo(datos, 'fecha_salida'),
      p_fecha_llegada: campo(datos, 'fecha_llegada'),
      p_monto: monto === null ? null : Number(monto),
    })
    if (error) throw error
    await cargar()
  }

  return (
    <main>
      <header className="titulo">
        <h1>Importaciones</h1>
        {puedeEditar && (
          <button className="boton" onClick={() => setAbierta('nueva')}>
            Agregar importación
          </button>
        )}
      </header>

      <Filtros
        opciones={[
          { valor: '', texto: 'Todas', cantidad: todas.length },
          ...ESTADOS_IMPORTACION.map((e) => ({ valor: e, texto: e, cantidad: todas.filter((x) => x.estado === e).length })),
        ]}
        elegido={estado}
        alElegir={setEstado}
        busqueda={busqueda}
        alBuscar={setBusqueda}
        ejemplo="Buscar marca o producto…"
      />

      {error && <p className="error">{error}</p>}
      {!filas && !error && <p className="vacio">Cargando importaciones…</p>}
      {filas && visibles.length === 0 && (
        <p className="vacio">
          {todas.length
            ? 'Ninguna importación coincide con el filtro.'
            : puedeEditar
              ? 'Todavía no hay importaciones. Agrega la primera con su marca, fechas y productos.'
              : 'Todavía no hay importaciones registradas.'}
        </p>
      )}

      <ul className="envios">
        {visibles.map((i) => {
          const monto = i.importacion_montos?.monto
          return (
            <li key={i.id} onClick={() => setAbierta(i)}>
              <div className="envio-datos">
                <button className="enlace" aria-label={`Abrir importación de ${i.marca}, ${i.estado}`}>
                  {i.marca}
                </button>
                <p>{i.descripcion ?? 'Sin descripción'}</p>
              </div>
              <Ruta importacion={i} />
              {veMontos && <p className="envio-monto">{monto == null ? 'Sin monto' : formatoMonto(monto)}</p>}
            </li>
          )
        })}
      </ul>

      {abierta && (
        <Panel
          titulo={i ? `Importación de ${i.marca}` : 'Agregar importación'}
          textoGuardar={i ? 'Guardar cambios' : 'Agregar importación'}
          alGuardar={puedeEditar ? guardar : undefined}
          alCerrar={() => setAbierta(null)}
          extra={i && <Historial tablas={['importaciones', 'importacion_montos']} registroId={i.id} />}
        >
          <div className="ancho">
            <CampoLista
              etiqueta="Estado"
              name="estado"
              opciones={ESTADOS_IMPORTACION.map((e) => ({ valor: e, texto: `${e}: ${AYUDA_ESTADO[e]}` }))}
              inicial={i?.estado ?? 'En tránsito'}
            />
          </div>
          <CampoLista
            etiqueta="Marca"
            name="marca"
            required
            libre
            ayuda="A quién se la compraste"
            inicial={i?.marca}
            opciones={sugerencias(todas.map((x) => x.marca))}
          />
          {veMontos && (
            <Campo
              etiqueta="Monto $"
              name="monto"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              ayuda="Valor del contenedor"
              defaultValue={i?.importacion_montos?.monto ?? ''}
            />
          )}
          <Campo etiqueta="Fecha de salida" name="fecha_salida" type="date" defaultValue={i?.fecha_salida ?? ''} />
          <Campo
            etiqueta="Fecha de llegada"
            name="fecha_llegada"
            type="date"
            ayuda="La estimada; corrígela al llegar al puerto"
            defaultValue={i?.fecha_llegada ?? ''}
          />
          <div className="campo ancho">
            <label htmlFor="descripcion">Descripción</label>
            <textarea
              id="descripcion"
              name="descripcion"
              rows={5}
              placeholder="Productos que se pidieron"
              defaultValue={i?.descripcion ?? ''}
            />
          </div>
        </Panel>
      )}
    </main>
  )
}
