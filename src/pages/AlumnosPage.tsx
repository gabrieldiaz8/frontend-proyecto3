import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, apiFetch } from '../api/client'
import {
  EmptyState,
  ErrorMessage,
  Loading,
} from '../components/AsyncStates'
import type { Alumno } from '../types/api'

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
      <h1>Mis alumnos</h1>

      {estado === 'cargando' && <Loading />}

      {estado === 'error' && error !== null && (
        <ErrorMessage message={error} onRetry={reintentar} />
      )}

      {estado === 'listo' && alumnos.length === 0 && (
        <EmptyState message="Todavía no tenés alumnos." />
      )}

      {estado === 'listo' && alumnos.length > 0 && (
        <ul className="lista">
          {alumnos.map((alumno) => (
            <li key={alumno.id} className="lista-item">
              <Link
                to={`/alumnos/${alumno.id}/rutinas`}
                state={{
                  nombreAlumno: `${alumno.nombre} ${alumno.apellido}`,
                }}
                className="tarjeta-enlace"
              >
                <span className="tarjeta-enlace-titulo">
                  {alumno.nombre} {alumno.apellido}
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
