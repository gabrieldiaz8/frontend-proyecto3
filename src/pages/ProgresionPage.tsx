import { useEffect, useId, useState } from 'react'
import { ApiError } from '../api/client'
import {
  consultarProgresion,
  listarEjerciciosConPeso,
} from '../api/progresion'
import { EmptyState, ErrorMessage, Loading } from '../components/AsyncStates'
import { GraficoProgresion } from '../components/GraficoProgresion'
import type { EjercicioProgresionResponse, ProgresionResponse } from '../types/api'

interface ProgresionPageProps {
  alumnoId?: number
  nombreAlumno?: string
}

type Consulta<T> =
  | { estado: 'cargando' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'lista'; datos: T }

const pesoEnKg = new Intl.NumberFormat('es-AR', {
  style: 'unit',
  unit: 'kilogram',
  maximumSignificantDigits: 21,
})

const nombreMostrado = (id: number, nombre: string | null) =>
  nombre ?? `Ejercicio #${id}`

function ProgresionEjercicio({
  ejercicioId,
  alumnoId,
}: {
  ejercicioId: number
  alumnoId?: number
}) {
  const [consulta, setConsulta] = useState<Consulta<ProgresionResponse>>({
    estado: 'cargando',
  })
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activo = true

    consultarProgresion(ejercicioId, alumnoId)
      .then((datos) => {
        if (activo) setConsulta({ estado: 'lista', datos })
      })
      .catch((error: unknown) => {
        if (activo) {
          setConsulta({
            estado: 'error',
            mensaje:
              error instanceof ApiError
                ? error.message
                : 'No se pudo cargar la progresión.',
          })
        }
      })

    return () => {
      activo = false
    }
  }, [ejercicioId, alumnoId, recarga])

  if (consulta.estado === 'cargando') return <Loading />

  if (consulta.estado === 'error') {
    return (
      <ErrorMessage
        message={consulta.mensaje}
        onRetry={() => {
          setConsulta({ estado: 'cargando' })
          setRecarga((valor) => valor + 1)
        }}
      />
    )
  }

  const { ejercicio, puntos } = consulta.datos

  return (
    <>
      <h2>{nombreMostrado(ejercicio.id, ejercicio.nombre)}</h2>
      {puntos.length === 0 ? (
        <EmptyState message="No hay pesos registrados para este ejercicio." />
      ) : (
        <>
          <GraficoProgresion puntos={puntos} />
          <div className="tabla-contenedor">
            <table className="tabla" aria-label="Peso máximo por fecha">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Peso máximo</th>
                </tr>
              </thead>
              <tbody>
                {puntos.map(({ fecha, peso_maximo }) => {
                  const [anio, mes, dia] = fecha.split('-')
                  return (
                    <tr key={fecha}>
                      <td>
                        <time dateTime={fecha}>{`${dia}/${mes}/${anio}`}</time>
                      </td>
                      <td>{pesoEnKg.format(peso_maximo)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}

function ProgresionAlumno({ alumnoId, nombreAlumno }: ProgresionPageProps) {
  const selectorId = useId()
  const [ejercicioId, setEjercicioId] = useState<number | null>(null)
  const [consulta, setConsulta] = useState<Consulta<EjercicioProgresionResponse[]>>(
    { estado: 'cargando' },
  )
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activo = true

    listarEjerciciosConPeso(alumnoId)
      .then((datos) => {
        if (activo) setConsulta({ estado: 'lista', datos })
      })
      .catch((error: unknown) => {
        if (activo) {
          setConsulta({
            estado: 'error',
            mensaje:
              error instanceof ApiError
                ? error.message
                : 'No se pudieron cargar los ejercicios.',
          })
        }
      })

    return () => {
      activo = false
    }
  }, [alumnoId, recarga])

  const titulo = alumnoId === undefined
    ? 'Mi progresión'
    : `Progresión de ${nombreAlumno || 'un alumno'}`

  return (
    <>
      <h1>{titulo}</h1>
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
        consulta.datos.length === 0 ? (
          <EmptyState message="No hay ejercicios con peso registrado." />
        ) : (
          <div className="formulario">
            <div className="tarjeta campo">
              <label htmlFor={selectorId}>Ejercicio</label>
              <select
                id={selectorId}
                value={ejercicioId ?? ''}
                onChange={(evento) => {
                  const valor = evento.target.value
                  setEjercicioId(valor === '' ? null : Number(valor))
                }}
              >
                <option value="">Seleccioná un ejercicio</option>
                {consulta.datos.map(({ ejercicio_id, nombre }) => (
                  <option key={ejercicio_id} value={ejercicio_id}>
                    {nombreMostrado(ejercicio_id, nombre)}
                  </option>
                ))}
              </select>
            </div>
            <section aria-label="Resultados de progresión">
              {ejercicioId === null ? (
                <EmptyState message="Elegí un ejercicio para ver el peso máximo registrado por fecha." />
              ) : (
                <ProgresionEjercicio
                  key={ejercicioId}
                  ejercicioId={ejercicioId}
                  alumnoId={alumnoId}
                />
              )}
            </section>
          </div>
        )
      )}
    </>
  )
}

export function ProgresionPage(props: ProgresionPageProps) {
  return <ProgresionAlumno key={props.alumnoId ?? 'propia'} {...props} />
}
