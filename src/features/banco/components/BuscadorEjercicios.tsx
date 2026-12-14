import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../../../shared/api/client'
import { buscarEjercicios, listarGruposMusculares } from '../api/ejercicios'
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue'
import type { Ejercicio } from '../../../shared/types/api'
import { EmptyState, ErrorMessage, Loading } from '../../../shared/components/AsyncStates'

interface Props {
  /** Contenido de cada ítem de la lista; la página decide si es una tarjeta, un botón, etc. */
  renderEjercicio: (ejercicio: Ejercicio) => ReactNode
  /** Prefijo de los ids de los campos, por si hay más de un buscador en la misma pantalla. */
  idPrefijo?: string
  /**
   * Si es `true`, no busca ni muestra resultados hasta que haya un nombre o un grupo elegido.
   * Lo usa el editor de rutina para no listar el banco completo dentro de la tarjeta del día.
   */
  requiereFiltro?: boolean
}

const MENSAJE_SIN_FILTRO = 'Elegí un grupo muscular o buscá por nombre para ver ejercicios.'

interface Resultado {
  clave: string
  ejercicios: Ejercicio[]
}

interface ErrorConClave {
  clave: string
  mensaje: string
}

/** Búsqueda por nombre y filtro por grupo muscular sobre el banco de ejercicios. */
export function BuscadorEjercicios({
  renderEjercicio,
  idPrefijo = 'ejercicio',
  requiereFiltro = false,
}: Props) {
  const [grupos, setGrupos] = useState<string[]>([])
  const [nombre, setNombre] = useState('')
  const [grupo, setGrupo] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [error, setError] = useState<ErrorConClave | null>(null)
  const [recarga, setRecarga] = useState(0)
  const nombreDebounced = useDebouncedValue(nombre)
  const ultimaPeticion = useRef(0)

  const nombreBuscado = nombreDebounced.trim()
  const clave = JSON.stringify([nombreBuscado, grupo, recarga])
  const esperandoFiltro = requiereFiltro && nombreBuscado === '' && grupo === ''

  useEffect(() => {
    let activo = true

    listarGruposMusculares()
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

    // Sin filtro no se consulta; avanzar el contador descarta una respuesta anterior que llegue tarde.
    if (esperandoFiltro) {
      return
    }

    buscarEjercicios({ nombre: nombreBuscado, grupo_muscular: grupo })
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
  }, [nombreBuscado, grupo, clave, esperandoFiltro])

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
      <div className="filtros">
        <div className="campo">
          <label htmlFor={`${idPrefijo}-nombre`}>Nombre</label>
          <input
            id={`${idPrefijo}-nombre`}
            type="search"
            value={nombre}
            placeholder="Buscar por nombre"
            onChange={(evento) => {
              setNombre(evento.target.value)
            }}
          />
        </div>

        <div className="campo">
          <label htmlFor={`${idPrefijo}-grupo`}>Grupo muscular</label>
          <select
            id={`${idPrefijo}-grupo`}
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

      {esperandoFiltro && <EmptyState message={MENSAJE_SIN_FILTRO} />}

      {!esperandoFiltro && cargando && <Loading />}

      {!esperandoFiltro && !cargando && mensajeError !== null && (
        <ErrorMessage message={mensajeError} onRetry={reintentar} />
      )}

      {!esperandoFiltro && !cargando && mensajeError === null && ejercicios !== null && (
        ejercicios.length === 0 ? (
          <EmptyState message="No encontramos ejercicios con esos filtros." />
        ) : (
          <ul className="lista">
            {ejercicios.map((ejercicio) => (
              <li key={ejercicio.id} className="lista-item">
                {renderEjercicio(ejercicio)}
              </li>
            ))}
          </ul>
        )
      )}
    </>
  )
}
