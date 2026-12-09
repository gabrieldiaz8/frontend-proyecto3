import { useEffect, useRef, useState } from 'react'
import { ApiError, apiFetch } from '../api/client'
import {
  EmptyState,
  ErrorMessage,
  Loading,
} from '../components/AsyncStates'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import type { Ejercicio } from '../types/api'

const construirRuta = (nombre: string, grupo: string): string => {
  const parametros: string[] = []

  if (nombre.trim() !== '') {
    parametros.push(`nombre=${encodeURIComponent(nombre.trim())}`)
  }

  if (grupo !== '') {
    parametros.push(`grupo_muscular=${encodeURIComponent(grupo)}`)
  }

  return parametros.length === 0
    ? '/ejercicios'
    : `/ejercicios?${parametros.join('&')}`
}

interface Resultado {
  clave: string
  ejercicios: Ejercicio[]
}

interface ErrorConClave {
  clave: string
  mensaje: string
}

export function EjerciciosPage() {
  const [grupos, setGrupos] = useState<string[]>([])
  const [nombre, setNombre] = useState('')
  const [grupo, setGrupo] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [error, setError] = useState<ErrorConClave | null>(null)
  const [recarga, setRecarga] = useState(0)
  const nombreDebounced = useDebouncedValue(nombre)
  const ultimaPeticion = useRef(0)

  const ruta = construirRuta(nombreDebounced, grupo)
  const clave = `${ruta}#${recarga}`

  useEffect(() => {
    let activo = true

    apiFetch<string[]>('/grupos-musculares')
      .then((datos) => {
        if (activo) {
          setGrupos(datos)
        }
      })
      .catch(() => {
        setGrupos([])
      })

    return () => {
      activo = false
    }
  }, [recarga])

  useEffect(() => {
    const peticion = ultimaPeticion.current + 1
    ultimaPeticion.current = peticion

    apiFetch<Ejercicio[]>(ruta)
      .then((datos) => {
        if (peticion !== ultimaPeticion.current) {
          return
        }
        setResultado({ clave, ejercicios: datos })
        setError(null)
      })
      .catch((err: unknown) => {
        if (peticion !== ultimaPeticion.current) {
          return
        }
        setError({
          clave,
          mensaje:
            err instanceof ApiError
              ? err.message
              : 'No se pudieron cargar los ejercicios.',
        })
      })
  }, [ruta, clave])

  const cargando =
    (resultado === null || resultado.clave !== clave) &&
    (error === null || error.clave !== clave)

  const mensajeError =
    error !== null && error.clave === clave ? error.mensaje : null

  const ejercicios =
    resultado !== null && resultado.clave === clave
      ? resultado.ejercicios
      : null

  const reintentar = () => {
    setError(null)
    setRecarga((valor) => valor + 1)
  }

  const limpiarFiltros = () => {
    setNombre('')
    setGrupo('')
    setError(null)
  }

  return (
    <>
      <h1>Ejercicios</h1>

      <div className="filtros">
        <div className="campo">
          <label htmlFor="ejercicio-nombre">Nombre</label>
          <input
            id="ejercicio-nombre"
            type="search"
            value={nombre}
            placeholder="Buscar por nombre"
            onChange={(evento) => {
              setNombre(evento.target.value)
            }}
          />
        </div>

        <div className="campo">
          <label htmlFor="ejercicio-grupo">Grupo muscular</label>
          <select
            id="ejercicio-grupo"
            value={grupo}
            onChange={(evento) => {
              setGrupo(evento.target.value)
            }}
          >
            <option value="">Todos los grupos</option>
            {grupos.map((opcion) => (
              <option key={opcion} value={opcion}>
                {opcion}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="acciones">
        <button
          type="button"
          className="boton-secundario"
          onClick={limpiarFiltros}
        >
          Limpiar filtros
        </button>
      </div>

      {cargando && <Loading />}

      {!cargando && mensajeError !== null && (
        <ErrorMessage message={mensajeError} onRetry={reintentar} />
      )}

      {!cargando && mensajeError === null && ejercicios !== null && (
        ejercicios.length === 0 ? (
          <EmptyState message="No encontramos ejercicios con esos filtros." />
        ) : (
          <ul className="lista">
            {ejercicios.map((ejercicio) => (
              <li key={ejercicio.id} className="lista-item">
                <div className="tarjeta">
                  <span className="tarjeta-enlace-titulo">
                    {ejercicio.nombre}
                  </span>
                  <p className="tarjeta-enlace-detalle">
                    {ejercicio.grupo_muscular}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
    </>
  )
}
