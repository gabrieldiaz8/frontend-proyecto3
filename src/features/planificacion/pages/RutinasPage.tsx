import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ApiError, apiFetch } from '../../../shared/api/client'
import { EliminarRutinaButton } from './EliminarRutinaButton'
import { PublicarRutinaButton } from './PublicarRutinaButton'
import {
  EmptyState,
  ErrorMessage,
  Loading,
} from '../../../shared/components/AsyncStates'
import type { Rutina, SituacionRutina } from '../../../shared/types/api'
import './RutinasPage.css'

type Estado = 'cargando' | 'listo' | 'error'

const SITUACIONES: Record<
  SituacionRutina,
  { texto: string; clase: string }
> = {
  BORRADOR: { texto: 'Borrador', clase: 'badge badge--borrador' },
  FUTURA: { texto: 'Futura', clase: 'badge badge--futura' },
  VIGENTE: { texto: 'Vigente', clase: 'badge badge--vigente' },
  FINALIZADA: { texto: 'Finalizada', clase: 'badge badge--finalizada' },
}

const formatearFecha = (fecha: string): string => {
  const partes = fecha.split('-')

  if (partes.length !== 3) {
    return fecha
  }

  const [anio, mes, dia] = partes
  return `${dia}/${mes}/${anio}`
}

const formatearFechas = (rutina: Rutina): string => {
  if (rutina.fecha_inicio === null || rutina.fecha_fin === null) {
    return 'Sin fechas'
  }

  return `${formatearFecha(rutina.fecha_inicio)} al ${formatearFecha(
    rutina.fecha_fin,
  )}`
}

export function RutinasPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const nombreAlumno = (
    location.state as { nombreAlumno?: string } | null
  )?.nombreAlumno

  const [rutinas, setRutinas] = useState<Rutina[]>([])
  const [estado, setEstado] = useState<Estado>('cargando')
  const [error, setError] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activo = true

    apiFetch<Rutina[]>(`/alumnos/${id}/rutinas`)
      .then((datos) => {
        if (!activo) {
          return
        }
        setRutinas(datos)
        setEstado('listo')
      })
      .catch((err: unknown) => {
        if (!activo) {
          return
        }
        setError(
          err instanceof ApiError
            ? err.message
            : 'No se pudieron cargar las rutinas.',
        )
        setEstado('error')
      })

    return () => {
      activo = false
    }
  }, [id, recarga])

  const reintentar = () => {
    setEstado('cargando')
    setError(null)
    setRecarga((valor) => valor + 1)
  }

  const quitarRutina = (rutinaId: number) => {
    setRutinas((actuales) => actuales.filter((rutina) => rutina.id !== rutinaId))
  }

  const marcarPublicada = (actualizada: {
    id: number
    situacion: 'FUTURA' | 'VIGENTE'
    fecha_inicio: string
    fecha_fin: string
  }) => {
    setRutinas((actuales) =>
      actuales.map((rutina) =>
        rutina.id === actualizada.id
          ? {
              ...rutina,
              situacion: actualizada.situacion,
              fecha_inicio: actualizada.fecha_inicio,
              fecha_fin: actualizada.fecha_fin,
            }
          : rutina,
      ),
    )
  }

  return (
    <>
      <div className="acciones">
        <Link
          to="/alumnos"
          className="boton-secundario"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            textDecoration: 'none',
          }}
        >
          Volver a mis alumnos
        </Link>
        <Link
          to={`/alumnos/${id}/rutinas/nueva`}
          state={{ nombreAlumno }}
          className="boton rutinas-nueva"
        >
          Nueva rutina
        </Link>
      </div>

      <h1>
        {nombreAlumno === undefined
          ? 'Rutinas del alumno'
          : `Rutinas de ${nombreAlumno}`}
      </h1>

      {estado === 'cargando' && <Loading />}

      {estado === 'error' && error !== null && (
        <ErrorMessage message={error} onRetry={reintentar} />
      )}

      {estado === 'listo' && rutinas.length === 0 && (
        <EmptyState message="Este alumno todavía no tiene rutinas." />
      )}

      {estado === 'listo' && rutinas.length > 0 && (
        <ul className="lista">
          {rutinas.map((rutina) => {
            const situacion = SITUACIONES[rutina.situacion]

            return (
              <li key={rutina.id} className="lista-item">
                <div className="tarjeta">
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span className="tarjeta-enlace-titulo">
                      {rutina.nombre}
                    </span>
                    <span className={situacion.clase}>{situacion.texto}</span>
                  </div>
                  <p className="tarjeta-enlace-detalle">
                    {formatearFechas(rutina)}
                  </p>
                  <div className="rutinas-acciones">
                    <Link
                      to={`/alumnos/${id}/rutinas/${rutina.id}`}
                      state={{ nombreAlumno }}
                      className="boton-secundario rutinas-editar"
                      aria-label={`${rutina.situacion === 'FINALIZADA' ? 'Ver' : 'Editar'} rutina ${rutina.nombre}`}
                    >
                      {rutina.situacion === 'FINALIZADA' ? 'Ver' : 'Editar'}
                    </Link>
                    {rutina.situacion === 'BORRADOR' && (
                      <>
                        <PublicarRutinaButton
                          alumnoId={Number(id)}
                          rutinaId={rutina.id}
                          nombreRutina={rutina.nombre}
                          onPublicada={marcarPublicada}
                        />
                        <EliminarRutinaButton
                          rutinaId={rutina.id}
                          nombreRutina={rutina.nombre}
                          onEliminada={quitarRutina}
                        />
                      </>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
