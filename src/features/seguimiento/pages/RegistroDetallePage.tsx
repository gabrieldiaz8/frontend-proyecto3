import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../../shared/api/client'
import { obtenerDetalleRegistro } from '../api/registros'
import { EmptyState, ErrorMessage, Loading } from '../../../shared/components/AsyncStates'
import type { RegistroDetalleResponse, RegistroEjercicioDetalleResponse } from '../../../shared/types/api'
import { prepararFilasSeries } from '../utils/preparar-filas-series'
import './RegistroDetallePage.css'

interface RegistroDetallePageProps {
  registroId: number
  destinoHistorial: string
}

type Consulta =
  | { estado: 'cargando' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'lista'; registro: RegistroDetalleResponse }

const numeroLocal = new Intl.NumberFormat('es-AR', { maximumSignificantDigits: 21 })

function mostrarNumero(valor: number | null | undefined) {
  return valor == null ? '—' : numeroLocal.format(valor)
}

function EjercicioDetalle({ ejercicio, plan, series, observacion }: RegistroEjercicioDetalleResponse) {
  const nombre = ejercicio.nombre ?? `Ejercicio #${ejercicio.id}`
  const filas = prepararFilasSeries(plan?.series ?? null, series)

  return (
    <article className="tarjeta detalle-ejercicio">
      <h3>{nombre}</h3>
      {plan === null ? (
        <p className="detalle-secundario">Sin plan copiado</p>
      ) : (
        <>
          <p className="detalle-plan">
            <span>Semana {mostrarNumero(plan.semana)}</span>
            <span>RIR objetivo {plan.rir === null ? 'no especificado' : mostrarNumero(plan.rir)}</span>
          </p>
          {plan.series.length === 0 && (
            <p className="detalle-secundario">El plan no contiene series planificadas.</p>
          )}
        </>
      )}

      {filas.length === 0 ? (
        <EmptyState message="No hay series para mostrar." />
      ) : (
        <table className="tabla detalle-series" aria-label={`Series de ${nombre}`}>
          <colgroup span={1} />
          <colgroup span={1} />
          <colgroup span={2} />
          <thead>
            <tr>
              <th scope="col" rowSpan={2}>Serie</th>
              <th scope="colgroup" className="detalle-columna-plan">Planificado</th>
              <th scope="colgroup" colSpan={2}>Realizado</th>
            </tr>
            <tr>
              <th scope="col" className="detalle-columna-plan">Reps.</th>
              <th scope="col">Peso (kg)</th>
              <th scope="col">Reps.</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila.numero}>
                <th scope="row">{mostrarNumero(fila.numero)}</th>
                <td className="detalle-columna-plan">{mostrarNumero(fila.repeticionesPlanificadas)}</td>
                <td>{mostrarNumero(fila.pesoRealizado)}</td>
                <td>{mostrarNumero(fila.repeticionesRealizadas)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {observacion && (
        <p className="detalle-observacion">
          <strong>Observación del ejercicio</strong>
          {observacion}
        </p>
      )}
    </article>
  )
}

function DetalleDisponible({ registro }: { registro: RegistroDetalleResponse }) {
  const [anio, mes, dia] = registro.fecha.split('-')

  return (
    <>
      <header className="tarjeta detalle-encabezado">
        <time dateTime={registro.fecha}>{`${dia}/${mes}/${anio}`}</time>
        <h1>{registro.dia.nombre ?? 'Día de entrenamiento no disponible'}</h1>
        <p className="detalle-secundario">{registro.rutina_nombre ?? 'Rutina no disponible'}</p>
        {registro.observacion_general && (
          <p className="detalle-observacion">
            <strong>Observación general</strong>
            {registro.observacion_general}
          </p>
        )}
      </header>

      <section aria-label="Ejercicios del entrenamiento">
        <h2>Ejercicios</h2>
        {registro.ejercicios.length === 0 ? (
          <EmptyState message="Este registro no tiene ejercicios." />
        ) : (
          <ul className="lista detalle-ejercicios">
            {registro.ejercicios.map((ejercicio) => (
              <li key={ejercicio.ejercicio_rutina_id}>
                <EjercicioDetalle {...ejercicio} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function DetalleRegistro({ registroId }: { registroId: number }) {
  const [consulta, setConsulta] = useState<Consulta>({ estado: 'cargando' })
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activo = true

    obtenerDetalleRegistro(registroId)
      .then((registro) => {
        if (activo) setConsulta({ estado: 'lista', registro })
      })
      .catch((error: unknown) => {
        if (activo) {
          setConsulta({
            estado: 'error',
            mensaje: error instanceof ApiError ? error.message : 'No se pudo cargar el detalle.',
          })
        }
      })

    return () => {
      activo = false
    }
  }, [registroId, recarga])

  if (consulta.estado === 'lista') return <DetalleDisponible registro={consulta.registro} />

  return (
    <div>
      <h1>Detalle del entrenamiento</h1>
      {consulta.estado === 'cargando' ? (
        <Loading />
      ) : (
        <ErrorMessage
          message={consulta.mensaje}
          onRetry={() => {
            setConsulta({ estado: 'cargando' })
            setRecarga((valor) => valor + 1)
          }}
        />
      )}
    </div>
  )
}

export function RegistroDetallePage({ registroId, destinoHistorial }: RegistroDetallePageProps) {
  return (
    <div className="registro-detalle">
      <Link to={destinoHistorial} className="boton-secundario detalle-volver">
        Volver al historial
      </Link>
      <DetalleRegistro key={registroId} registroId={registroId} />
    </div>
  )
}
