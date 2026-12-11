import { useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { consultarMiRutina } from '../api/mi-rutina'
import { EmptyState, ErrorMessage, Loading } from '../components/AsyncStates'
import type {
  DiaMiRutinaResponse,
  EjercicioMiRutinaResponse,
  RutinaVigenteResponse,
} from '../types/api'
import './MiRutinaPage.css'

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

function DiaEntrenamiento({ dia, abierto }: { dia: DiaMiRutinaResponse; abierto: boolean }) {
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

function RutinaDisponible({ rutina }: { rutina: RutinaVigenteResponse }) {
  return (
    <>
      <section className="tarjeta mi-rutina-resumen">
        <h2>{rutina.nombre}</h2>
        {rutina.descripcion && <p className="mi-rutina-indicaciones">{rutina.descripcion}</p>}
        <p className="mi-rutina-semana">Semana {rutina.semana_actual} de {rutina.duracion_semanas}</p>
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
              <li key={dia.id}><DiaEntrenamiento dia={dia} abierto={indice === 0} /></li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export function MiRutinaPage() {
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
          <RutinaDisponible rutina={consulta.rutina} />
        )
      )}
    </div>
  )
}
