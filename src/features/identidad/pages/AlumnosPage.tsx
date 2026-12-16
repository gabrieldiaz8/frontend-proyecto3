import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, apiFetch } from '../../../shared/api/client'
import {
  EmptyState,
  ErrorMessage,
  Loading,
} from '../../../shared/components/AsyncStates'
import {
  IconoProgresion,
  IconoRegistros,
  IconoRutina,
} from '../../../shared/components/Iconos'
import { Avatar } from '../../../shared/components/Marca'
import type { Alumno } from '../../../shared/types/api'
import './AlumnosPage.css'

type Estado = 'cargando' | 'listo' | 'error'

export function AlumnosPage() {
  const [alumnos, setAlumnos] = useState<Alumno[]>([])
  const [estado, setEstado] = useState<Estado>('cargando')
  const [error, setError] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activo = true

    apiFetch<Alumno[]>('/alumnos')
      .then((datos) => {
        if (!activo) {
          return
        }
        setAlumnos(datos)
        setEstado('listo')
      })
      .catch((err: unknown) => {
        if (!activo) {
          return
        }
        setError(
          err instanceof ApiError
            ? err.message
            : 'No se pudieron cargar los alumnos.',
        )
        setEstado('error')
      })

    return () => {
      activo = false
    }
  }, [recarga])

  const reintentar = () => {
    setEstado('cargando')
    setError(null)
    setRecarga((valor) => valor + 1)
  }

  return (
    <>
      <div className="alumnos-encabezado">
        <h1>Mis alumnos</h1>
        {estado === 'listo' && alumnos.length > 0 && (
          <p className="alumnos-cantidad">
            {alumnos.length === 1 ? '1 alumno' : `${alumnos.length} alumnos`}
          </p>
        )}
      </div>

      {estado === 'cargando' && <Loading />}

      {estado === 'error' && error !== null && (
        <ErrorMessage message={error} onRetry={reintentar} />
      )}

      {estado === 'listo' && alumnos.length === 0 && (
        <EmptyState message="Todavía no tenés alumnos." />
      )}

      {estado === 'listo' && alumnos.length > 0 && (
        <ul className="lista alumnos-grilla">
          {alumnos.map(({ id, nombre, apellido }) => {
            const nombreAlumno = `${nombre} ${apellido}`
            const base = `/alumnos/${id}`

            return (
              <li key={id} className="lista-item">
                <div className="tarjeta alumno-tarjeta">
                  <div className="alumno-tarjeta-cabecera">
                    <Avatar nombre={nombre} apellido={apellido} />
                    <span className="tarjeta-enlace-titulo">{nombreAlumno}</span>
                  </div>
                  <div className="alumno-tarjeta-acciones">
                    <Link to={`${base}/rutinas`} state={{ nombreAlumno }}
                      className="boton-secundario" aria-label={`Rutinas de ${nombreAlumno}`}>
                      <IconoRutina />
                      Rutinas
                    </Link>
                    <Link to={`${base}/registros`} state={{ nombreAlumno }}
                      className="boton-secundario" aria-label={`Registros de ${nombreAlumno}`}>
                      <IconoRegistros />
                      Registros
                    </Link>
                    <Link to={`${base}/progresion`} state={{ nombreAlumno }}
                      className="boton-secundario" aria-label={`Progresión de ${nombreAlumno}`}>
                      <IconoProgresion />
                      Progresión
                    </Link>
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
