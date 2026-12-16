import { useEffect, useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../../../../shared/api/client'
import { abrirRegistro, guardarRegistro } from '../../api/registro-entrenamiento'
import { EmptyState, ErrorMessage, Loading } from '../../../../shared/components/AsyncStates'
import type { RegistroAbiertoResponse } from '../../types/registro-entrenamiento'
import {
  copiarUltimaCarga,
  iniciarEjercicio,
  observacionModificada,
  prepararEjercicios,
  textoCarga,
} from './formulario-registro'
import type { BorradorEjercicio, EjercicioAbierto, FilaRegistro } from './formulario-registro'
import './RegistroEntrenamientoPage.css'

interface RegistroEntrenamientoPageProps {
  diaId: number
  fecha: string
}

type Apertura =
  | { estado: 'cargando' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'lista'; registro: RegistroAbiertoResponse }

type Guardado =
  | { estado: 'edicion' }
  | { estado: 'guardando' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'confirmado' }

const AVISO_EJERCICIO_OMITIDO = 'El ejercicio ya no forma parte de tu rutina.'

function Planificacion({ plan }: { plan: EjercicioAbierto['plan'] }) {
  const series = plan?.series ?? []
  const primera = series[0]
  const repeticionesIguales = primera && series.every(({ repeticiones }) => repeticiones === primera.repeticiones)
  const numeracionCorrelativa = series.every(({ numero }, indice) => numero === indice + 1)

  return (
    <div className="registro-entrenamiento-plan">
      <h4>Planificación</h4>
      {plan === null ? (
        <p>No existe planificación histórica para este ejercicio.</p>
      ) : (
        <>
          <p>Semana {plan.semana} · RIR {plan.rir ?? 'no especificado'}</p>
          {series.length === 0 ? (
            <p>Sin series planificadas.</p>
          ) : repeticionesIguales ? (
            <p>
              {series.length} {series.length === 1 ? 'serie' : 'series'} × {primera.repeticiones} reps.
              {!numeracionCorrelativa && ` (n.º ${series.map(({ numero }) => numero).join(', ')})`}
            </p>
          ) : (
            <ul>
              {series.map(({ numero, repeticiones }) => (
                <li key={numero}>Serie {numero} · {repeticiones} reps.</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function EditorEjercicio({ borrador, onChange }: {
  borrador: BorradorEjercicio
  onChange: (borrador: BorradorEjercicio) => void
}) {
  const id = useId()
  const { ejercicio, filas, observacion, omitido } = borrador
  const { nombre } = ejercicio.ejercicio
  const referencias = ejercicio.ultima_carga?.series ?? []
  const referenciaPorNumero = new Map(referencias.map((serie) => [serie.numero, serie]))

  function cambiarFila(numero: number, campo: 'peso' | 'repeticiones', valor: string) {
    onChange({
      ...borrador,
      filas: filas.map((fila) => fila.numero === numero ? { ...fila, [campo]: valor } : fila),
    })
  }

  function agregarSerie() {
    const numero = Math.max(
      0,
      ...filas.map((fila) => fila.numero),
      ...referencias.map((serie) => serie.numero),
      ...(ejercicio.plan?.series.map((serie) => serie.numero) ?? []),
    ) + 1
    const fila: FilaRegistro = { numero, peso: '', repeticiones: '' }
    onChange({ ...borrador, filas: [...filas, fila] })
  }

  return (
    <article className="tarjeta registro-entrenamiento-ejercicio" aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`}>{nombre}</h3>
      {omitido && <p className="estado estado-error" role="status">{AVISO_EJERCICIO_OMITIDO}</p>}
      <Planificacion plan={ejercicio.plan} />
      <fieldset className="registro-entrenamiento-campos" disabled={omitido}>
        <legend>Series realizadas</legend>
        {filas.length === 0 ? <p>No hay series realizadas.</p> : (
          <table className="registro-entrenamiento-series" aria-label={`Series realizadas de ${nombre}`}>
            <thead>
              <tr>
                <th scope="col">Serie</th>
                <th scope="col">Peso (kg)</th>
                <th scope="col">Reps.</th>
                <th scope="col">Acción</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(({ numero, peso, repeticiones }) => {
                const referencia = referenciaPorNumero.get(numero)
                const pesoId = `${id}-peso-${numero}`
                const repsId = `${id}-reps-${numero}`
                return (
                  <tr key={numero}>
                    <th scope="row">{numero}</th>
                    <td className="campo">
                      <label className="registro-entrenamiento-etiqueta" htmlFor={pesoId}>Peso (kg), serie {numero}</label>
                      <input
                        id={pesoId}
                        inputMode="decimal"
                        value={peso}
                        placeholder={textoCarga(referencia?.peso) || '—'}
                        onChange={(evento) => cambiarFila(numero, 'peso', evento.target.value)}
                      />
                    </td>
                    <td className="campo">
                      <label className="registro-entrenamiento-etiqueta" htmlFor={repsId}>Repeticiones, serie {numero}</label>
                      <input
                        id={repsId}
                        inputMode="numeric"
                        value={repeticiones}
                        placeholder={textoCarga(referencia?.repeticiones) || '—'}
                        onChange={(evento) => cambiarFila(numero, 'repeticiones', evento.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="boton-secundario registro-entrenamiento-eliminar"
                        aria-label={`Eliminar serie ${numero}`}
                        onClick={() => onChange({ ...borrador, filas: filas.filter((fila) => fila.numero !== numero) })}
                      >
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                          strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        <div className="acciones">
          <button type="button" className="boton-secundario" onClick={agregarSerie}>
            Agregar serie
          </button>
          {referencias.length > 0 && (
            <button
              type="button"
              className="boton-secundario"
              onClick={() => onChange({ ...borrador, filas: copiarUltimaCarga(filas, referencias) })}
            >
              Usar última carga
            </button>
          )}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-observacion`}>Observación del ejercicio <span className="ayuda">(opcional)</span></label>
          <textarea
            id={`${id}-observacion`}
            rows={2}
            value={observacion}
            onChange={(evento) => onChange({ ...borrador, observacion: evento.target.value })}
          />
        </div>
      </fieldset>
    </article>
  )
}

function FormularioRegistro({ registro }: { registro: RegistroAbiertoResponse }) {
  const observacionId = useId()
  const [registroId, setRegistroId] = useState(registro.registro_id)
  const [observacion, setObservacion] = useState(registro.observacion_general ?? '')
  const [observacionGuardada, setObservacionGuardada] = useState(observacion)
  const [borradores, setBorradores] = useState(() => registro.ejercicios.map(iniciarEjercicio))
  const [otrosOmitidos, setOtrosOmitidos] = useState<number[]>([])
  const [guardado, setGuardado] = useState<Guardado>({ estado: 'edicion' })
  const solicitudPendiente = useRef(false)
  const [anio, mes, dia] = registro.fecha.split('-')
  const guardando = guardado.estado === 'guardando'

  function marcarEdicion() {
    setGuardado({ estado: 'edicion' })
  }

  async function guardar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (solicitudPendiente.current) return

    const resultado = prepararEjercicios(borradores)
    if ('error' in resultado) {
      setGuardado({ estado: 'error', mensaje: resultado.error })
      return
    }

    const cambio = observacionModificada(observacion, observacionGuardada)
    solicitudPendiente.current = true
    setGuardado({ estado: 'guardando' })
    try {
      const respuesta = await guardarRegistro({
        dia_id: registro.dia.id,
        fecha: registro.fecha,
        ...(cambio !== undefined && { observacion_general: cambio }),
        ejercicios: resultado.ejercicios,
      })
      const omitidos = new Set(respuesta.ejercicios_omitidos)
      setRegistroId(respuesta.registro_id)
      setObservacionGuardada(observacion)
      setBorradores((anteriores) => anteriores.map((borrador) => {
        if (borrador.omitido || omitidos.has(borrador.ejercicio.ejercicio_rutina_id)) {
          return { ...borrador, omitido: true }
        }
        return { ...borrador, observacionGuardada: borrador.observacion }
      }))
      const idsConNombre = new Set(borradores.map(({ ejercicio }) => ejercicio.ejercicio_rutina_id))
      setOtrosOmitidos((anteriores) => [
        ...new Set([...anteriores, ...[...omitidos].filter((id) => !idsConNombre.has(id))]),
      ])
      setGuardado({ estado: 'confirmado' })
    } catch (error) {
      const detalle = error instanceof ApiError ? error.message : 'Volvé a intentarlo.'
      setGuardado({ estado: 'error', mensaje: `El guardado no fue confirmado. ${detalle}` })
    } finally {
      solicitudPendiente.current = false
    }
  }

  return (
    <>
      <header className="registro-entrenamiento-encabezado">
        <h1>Registro de entrenamiento</h1>
        <div>
          <h2>{registro.dia.nombre}</h2>
          <time dateTime={registro.fecha}>{`${dia}/${mes}/${anio}`}</time>
        </div>
      </header>
      <form className="formulario" noValidate onSubmit={guardar}>
        <fieldset className="registro-entrenamiento-campos" disabled={guardando}>
          <div className="campo tarjeta">
            <label htmlFor={observacionId}>Observación general <span className="ayuda">(opcional)</span></label>
            <textarea
              id={observacionId}
              rows={2}
              value={observacion}
              onChange={(evento) => {
                setObservacion(evento.target.value)
                marcarEdicion()
              }}
            />
          </div>
          <section aria-label="Ejercicios" className="registro-entrenamiento-campos">
            <h2>Ejercicios</h2>
            {borradores.length === 0 && (
              <EmptyState message="Este día de entrenamiento no tiene ejercicios activos." />
            )}
            {borradores.map((borrador) => {
              const id = borrador.ejercicio.ejercicio_rutina_id
              return (
                <EditorEjercicio
                  key={id}
                  borrador={borrador}
                  onChange={(nuevo) => {
                    setBorradores((anteriores) => anteriores.map((anterior) =>
                      anterior.ejercicio.ejercicio_rutina_id === id ? nuevo : anterior,
                    ))
                    marcarEdicion()
                  }}
                />
              )
            })}
          </section>
          <div className="acciones">
            <button type="submit" className="boton">
              {guardando ? 'Guardando…' : 'Guardar registro'}
            </button>
          </div>
        </fieldset>
        {guardando && <p role="status">Guardando registro…</p>}
        {guardado.estado === 'confirmado' && (
          <p className="estado registro-entrenamiento-confirmado" role="status">Registro #{registroId} guardado.</p>
        )}
        {guardado.estado === 'error' && <ErrorMessage message={guardado.mensaje} />}
        {otrosOmitidos.map((id) => (
          <p key={id} className="estado estado-error" role="status">{AVISO_EJERCICIO_OMITIDO}</p>
        ))}
      </form>
    </>
  )
}

function AperturaRegistro({ diaId, fecha }: RegistroEntrenamientoPageProps) {
  const [apertura, setApertura] = useState<Apertura>({ estado: 'cargando' })
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activa = true
    abrirRegistro(diaId, fecha).then((registro) => {
      if (activa) setApertura({ estado: 'lista', registro })
    }).catch((error: unknown) => {
      if (activa) {
        const mensaje = error instanceof ApiError ? error.message : 'No se pudo abrir el registro.'
        setApertura({ estado: 'error', mensaje })
      }
    })
    return () => { activa = false }
  }, [diaId, fecha, recarga])

  if (apertura.estado === 'lista') return <FormularioRegistro registro={apertura.registro} />

  return (
    <>
      <h1>Registro de entrenamiento</h1>
      {apertura.estado === 'cargando' ? <Loading /> : (
        <ErrorMessage
          message={apertura.mensaje}
          onRetry={() => {
            setApertura({ estado: 'cargando' })
            setRecarga((valor) => valor + 1)
          }}
        />
      )}
    </>
  )
}

export function RegistroEntrenamientoPage({ diaId, fecha }: RegistroEntrenamientoPageProps) {
  return (
    <div className="registro-entrenamiento">
      <AperturaRegistro key={`${diaId}/${fecha}`} diaId={diaId} fecha={fecha} />
    </div>
  )
}
