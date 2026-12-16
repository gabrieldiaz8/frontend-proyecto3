import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../../shared/api/client'
import { listarRegistros } from '../api/registros'
import { EmptyState, ErrorMessage, Loading } from '../../../shared/components/AsyncStates'
import type { RegistroListadoResponse } from '../../../shared/types/api'
import './RegistrosPage.css'

interface RegistrosPageProps {
  alumnoId?: number
  nombreAlumno?: string
  destinoDetalle: (registroId: number) => string
}

type Consulta =
  | { estado: 'cargando' }
  | { estado: 'error'; mensaje: string }
  | { estado: 'lista'; registros: RegistroListadoResponse[] }

function Historial({ alumnoId, nombreAlumno, destinoDetalle }: RegistrosPageProps) {
  const propios = alumnoId === undefined
  const [consulta, setConsulta] = useState<Consulta>({ estado: 'cargando' })
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activo = true
    const respuesta = alumnoId === undefined ? listarRegistros() : listarRegistros(alumnoId)

    respuesta
      .then((registros) => {
        if (activo) setConsulta({ estado: 'lista', registros })
      })
      .catch((error: unknown) => {
        if (activo) {
          setConsulta({
            estado: 'error',
            mensaje: error instanceof ApiError ? error.message : 'No se pudo cargar el historial.',
          })
        }
      })

    return () => {
      activo = false
    }
  }, [alumnoId, recarga])

  return (
    <div className="historial">
      <header>
        <h1>{propios ? 'Mis registros' : 'Registros del alumno'}</h1>
        {!propios && nombreAlumno && <p className="historial-alumno">{nombreAlumno}</p>}
      </header>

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
        consulta.registros.length === 0 ? (
          <EmptyState
            message={propios ? 'Todavía no tenés registros.' : 'El alumno todavía no tiene registros.'}
            accion={propios ? (
              <Link to="/mi-rutina" className="boton-secundario">Ir a mi rutina</Link>
            ) : undefined}
          />
        ) : (
          <ul className="lista historial-lista" aria-label="Historial de entrenamiento">
            {consulta.registros.map(({ id, fecha, dia_nombre, rutina_nombre }) => {
              const [anio, mes, dia] = fecha.split('-')

              return (
                <li key={id}>
                  <Link to={destinoDetalle(id)} className="tarjeta-enlace historial-registro">
                    <time className="historial-fecha" dateTime={fecha}>
                      {`${dia}/${mes}/${anio}`}
                    </time>
                    <span className="historial-nombres">
                      <span className="tarjeta-enlace-titulo">
                        {dia_nombre ?? 'Día de entrenamiento no disponible'}
                      </span>
                      <span className="tarjeta-enlace-detalle">
                        {rutina_nombre ?? 'Rutina no disponible'}
                      </span>
                    </span>
                    <span className="historial-detalle">Ver detalle</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )
      )}
    </div>
  )
}

export function RegistrosPage(props: RegistrosPageProps) {
  return <Historial key={props.alumnoId ?? 'propios'} {...props} />
}
