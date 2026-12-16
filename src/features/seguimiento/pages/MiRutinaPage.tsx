import { useEffect, useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../../../shared/api/client'
import { consultarMiRutina } from '../api/mi-rutina'
import { EmptyState, ErrorMessage, Loading } from '../../../shared/components/AsyncStates'
import type {
  DiaMiRutinaResponse,
  EjercicioMiRutinaResponse,
  RutinaVigenteResponse,
} from '../../../shared/types/api'
import { hoyCalendario, validarFechaRegistro } from '../../registro/pages/registro-entrenamiento/fecha-registro'
import './MiRutinaPage.css'

interface MiRutinaPageProps {
  onCargarDatos?: (diaId: number, fecha: string) => void
}

type Consulta =
  | { estado: 'cargando' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'lista'; rutina: RutinaVigenteResponse | null }

function FechaCalendario({ fecha }: { fecha: string }) {
  const [anio, mes, dia] = fecha.split('-')
  return <time dateTime={fecha}>{`${dia}/${mes}/${anio}`}</time>
}

function EjercicioPlanificado({
  ejercicio, series, descanso_segundos, indicaciones,
}: EjercicioMiRutinaResponse) {
  return (
    <article className="mi-rutina-ejercicio">
      <h3>{ejercicio.nombre}</h3>
      <p className="mi-rutina-secundario">{ejercicio.grupo_muscular}</p>
      {series.length === 0 ? (
        <p className="mi-rutina-secundario">Sin series planificadas para esta semana.</p>
      ) : (
        <ul className="lista mi-rutina-series" aria-label="Series planificadas">
          {series.map(({ numero, repeticiones }) => (
            <li key={numero}>
              <span>Serie {numero}</span>
              <strong>{repeticiones} reps.</strong>
            </li>
          ))}
        </ul>
      )}
      {descanso_segundos !== null && <p>Descanso: {descanso_segundos} s</p>}
      {indicaciones && <p className="mi-rutina-indicaciones">{indicaciones}</p>}
    </article>
  )
}

function SelectorFecha({
  dia, inicio, fin, onConfirmar, onCancelar,
}: {
  dia: DiaMiRutinaResponse
  inicio: string
  fin: string
  onConfirmar: (fecha: string) => void
  onCancelar: () => void
}) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null)
  const [fecha, setFecha] = useState(hoyCalendario)
  const [error, setError] = useState<string | null>(null)
  const hoy = hoyCalendario()

  useEffect(() => {
    campo.current?.focus()
  }, [])

  function confirmar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault()
    const mensaje = campo.current?.validity.badInput
      ? 'Seleccioná una fecha válida.'
      : validarFechaRegistro(fecha, { inicio, fin, hoy: hoyCalendario() })
    setError(mensaje)

    if (mensaje === null) {
      onConfirmar(fecha)
    } else {
      campo.current?.focus()
    }
  }

  return (
    <form className="formulario mi-rutina-fecha" aria-labelledby={`${id}-titulo`} noValidate onSubmit={confirmar}>
      <h3 id={`${id}-titulo`}>Cargar datos · {dia.nombre}</h3>
      <div className="campo">
        <label htmlFor={id}>Fecha del entrenamiento</label>
        <input
          ref={campo}
          id={id}
          type="date"
          required
          min={inicio}
          max={hoy < fin ? hoy : fin}
          value={fecha}
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(evento) => {
            setFecha(evento.target.value)
            setError(null)
          }}
        />
        {error && <p id={`${id}-error`} className="mi-rutina-fecha-error" role="alert">{error}</p>}
      </div>
      <div className="acciones">
        <button type="submit" className="boton">Continuar</button>
        <button type="button" className="boton-secundario" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  )
}

function DiaEntrenamiento({
  dia, abierto, seleccionado, inicio, fin, onSeleccionar, onCancelar, onCargarDatos,
}: {
  dia: DiaMiRutinaResponse
  abierto: boolean
  onSeleccionar: (diaId: number) => void
  seleccionado: boolean
  inicio: string
  fin: string
  onCancelar: () => void
  onCargarDatos: MiRutinaPageProps['onCargarDatos']
}) {
  const accion = useRef<HTMLButtonElement>(null)
  const aviso = useId()
  const cantidad = dia.ejercicios.length

  return (
    <details className="tarjeta mi-rutina-dia" open={abierto}>
      <summary>
        <span className="mi-rutina-dia-nombre">{dia.nombre}</span>
        <span className="mi-rutina-secundario">
          {cantidad} {cantidad === 1 ? 'ejercicio' : 'ejercicios'}
        </span>
      </summary>
      <div className="mi-rutina-dia-contenido">
        <button
          ref={accion}
          type="button"
          className="boton"
          disabled={!onCargarDatos}
          aria-label={`Cargar datos · ${dia.nombre}`}
          aria-expanded={onCargarDatos ? seleccionado : undefined}
          aria-describedby={onCargarDatos ? undefined : aviso}
          onClick={() => onSeleccionar(dia.id)}
        >
          Cargar datos
        </button>
        {!onCargarDatos && (
          <p id={aviso}>La carga de entrenamientos todavía no está disponible.</p>
        )}
        {seleccionado && onCargarDatos && (
          <SelectorFecha
            dia={dia}
            inicio={inicio}
            fin={fin}
            onConfirmar={(fecha) => onCargarDatos(dia.id, fecha)}
            onCancelar={() => {
              onCancelar()
              accion.current?.focus()
            }}
          />
        )}
        {cantidad === 0 ? (
          <EmptyState message="Este día de entrenamiento no tiene ejercicios." />
        ) : (
          <ul className="lista mi-rutina-ejercicios">
            {dia.ejercicios.map((ejercicio) => (
              <li key={ejercicio.ejercicio_rutina_id}>
                <EjercicioPlanificado {...ejercicio} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

function RutinaDisponible({
  rutina, onCargarDatos,
}: { rutina: RutinaVigenteResponse } & MiRutinaPageProps) {
  const [diaSeleccionado, setDiaSeleccionado] = useState<number | null>(null)
  return (
    <>
      <section className="tarjeta mi-rutina-resumen">
        <h2>{rutina.nombre}</h2>
        {rutina.descripcion && <p className="mi-rutina-indicaciones">{rutina.descripcion}</p>}
        <p className="mi-rutina-semana">Semana {rutina.semana_actual} de {rutina.duracion_semanas}</p>
        <progress
          className="mi-rutina-progreso"
          value={rutina.semana_actual}
          max={rutina.duracion_semanas}
          aria-hidden="true"
        />
        <dl className="mi-rutina-datos">
          <div>
            <dt>Inicio</dt>
            <dd><FechaCalendario fecha={rutina.fecha_inicio} /></dd>
          </div>
          <div>
            <dt>Finalización</dt>
            <dd><FechaCalendario fecha={rutina.fecha_fin} /></dd>
          </div>
          <div>
            <dt>RIR semanal</dt>
            <dd>{rutina.rir ?? 'No especificado'}</dd>
          </div>
        </dl>
      </section>
      <section>
        <h2>Días de entrenamiento</h2>
        {rutina.dias.length === 0 ? (
          <EmptyState message="Esta rutina no tiene días de entrenamiento." />
        ) : (
          <ul className="lista mi-rutina-dias">
            {rutina.dias.map((dia, indice) => (
              <li key={dia.id}>
                <DiaEntrenamiento
                  dia={dia}
                  abierto={indice === 0}
                  seleccionado={diaSeleccionado === dia.id}
                  inicio={rutina.fecha_inicio}
                  fin={rutina.fecha_fin}
                  onSeleccionar={(id) => setDiaSeleccionado((anterior) => anterior === id ? null : id)}
                  onCancelar={() => setDiaSeleccionado(null)}
                  onCargarDatos={onCargarDatos}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export function MiRutinaPage({ onCargarDatos }: MiRutinaPageProps) {
  const [consulta, setConsulta] = useState<Consulta>({ estado: 'cargando' })
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activo = true

    consultarMiRutina()
      .then(({ rutina }) => {
        if (activo) setConsulta({ estado: 'lista', rutina })
      })
      .catch((error: unknown) => {
        if (activo) {
          setConsulta({
            estado: 'error',
            mensaje: error instanceof ApiError ? error.message : 'No se pudo cargar tu rutina.',
          })
        }
      })

    return () => {
      activo = false
    }
  }, [recarga])

  return (
    <div className="mi-rutina">
      <h1>Mi rutina</h1>
      {consulta.estado === 'cargando' && <Loading />}
      {consulta.estado === 'error' && (
        <ErrorMessage
          message={consulta.mensaje}
          onRetry={() => {
            setConsulta({ estado: 'cargando' })
            setRecarga((valor) => valor + 1)
          }}
        />
      )}
      {consulta.estado === 'lista' && (
        consulta.rutina === null ? (
          <EmptyState message="Por ahora no tenés una rutina vigente." />
        ) : (
          <RutinaDisponible rutina={consulta.rutina} onCargarDatos={onCargarDatos} />
        )
      )}
    </div>
  )
}
