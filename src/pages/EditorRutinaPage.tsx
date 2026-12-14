import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { obtenerRutina } from '../api/rutinas'
import { EmptyState, ErrorMessage, Loading } from '../components/AsyncStates'
import type {
  DiaRutinaResponse,
  EjercicioRutinaResponse,
  RutinaFuturaResumenResponse,
  RutinaCompletaResponse,
} from '../types/api'
import { EditarDatosRutina, TextoFechaReajustada } from './EditarDatosRutina'
import { CabeceraRutina } from './CabeceraRutina'
import './EditorRutinaPage.css'

interface Props {
  alumnoId: number
  rutinaId: number
  nombreAlumno?: string
}

type Consulta =
  | { estado: 'cargando' }
  | { estado: 'error'; mensaje: string; reintentable: boolean }
  | { estado: 'lista'; rutina: RutinaCompletaResponse }

function EjercicioDeLaSemana({
  ejercicio,
  semana,
}: {
  ejercicio: EjercicioRutinaResponse
  semana: number
}) {
  // El back solo devuelve las semanas con series cargadas.
  const series = ejercicio.semanas.find(({ numero }) => numero === semana)?.series ?? []

  return (
    <article className="editor-rutina-ejercicio">
      <h4>{ejercicio.ejercicio.nombre}</h4>
      <p className="editor-rutina-secundario">{ejercicio.ejercicio.grupo_muscular}</p>
      {series.length === 0 ? (
        <p className="editor-rutina-secundario">Sin series para esta semana.</p>
      ) : (
        <ul className="editor-rutina-series" aria-label={`Series de la semana ${semana}`}>
          {series.map(({ numero, repeticiones }) => (
            <li key={numero}>
              <span>Serie {numero}</span>
              <strong>{repeticiones} reps.</strong>
            </li>
          ))}
        </ul>
      )}
      {ejercicio.descanso_segundos !== null && <p>Descanso: {ejercicio.descanso_segundos} s</p>}
      {ejercicio.indicaciones !== null && ejercicio.indicaciones !== '' && (
        <p className="editor-rutina-descripcion">{ejercicio.indicaciones}</p>
      )}
    </article>
  )
}

function DiaDeEntrenamiento({ dia, semana }: { dia: DiaRutinaResponse; semana: number }) {
  return (
    <section className="tarjeta editor-rutina-dia" aria-labelledby={`dia-${dia.id}`}>
      <h3 id={`dia-${dia.id}`}>{dia.nombre}</h3>
      {dia.ejercicios.length === 0 ? (
        <p className="editor-rutina-secundario">Este día todavía no tiene ejercicios.</p>
      ) : (
        <ol className="editor-rutina-ejercicios">
          {dia.ejercicios.map((ejercicio) => (
            <li key={ejercicio.ejercicio_rutina_id}>
              <EjercicioDeLaSemana ejercicio={ejercicio} semana={semana} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function ContenidoRutina({
  rutina,
  nombreAlumno,
  rutinaFuturaReajustada,
  onRutinaActualizada,
}: {
  rutina: RutinaCompletaResponse
  nombreAlumno?: string
  rutinaFuturaReajustada: RutinaFuturaResumenResponse | null
  onRutinaActualizada: (
    rutina: RutinaCompletaResponse,
    rutinaFutura?: RutinaFuturaResumenResponse,
  ) => void
}) {
  const [semanaElegida, setSemanaElegida] = useState(1)
  // Si la duración baja (US-10), la semana elegida no puede quedar afuera de la rutina.
  const semana = Math.min(semanaElegida, rutina.duracion_semanas)
  const rir = rutina.semanas.find(({ numero }) => numero === semana)?.rir ?? null
  const numerosDeSemana = Array.from({ length: rutina.duracion_semanas }, (_, i) => i + 1)

  return (
    <>
      <CabeceraRutina rutina={rutina} nombreAlumno={nombreAlumno} />
      <EditarDatosRutina rutina={rutina} onGuardada={onRutinaActualizada} />
      {rutinaFuturaReajustada !== null && (
        <TextoFechaReajustada rutina={rutinaFuturaReajustada} />
      )}

      {rutina.situacion === 'FINALIZADA' && (
        <p className="editor-rutina-aviso">La rutina está finalizada y no se puede modificar.</p>
      )}

      <section className="editor-rutina-semana" aria-label="Semana">
        <div className="campo">
          <label htmlFor="editor-rutina-semana">Semana</label>
          <select
            id="editor-rutina-semana"
            value={semana}
            onChange={(evento) => {
              setSemanaElegida(Number(evento.target.value))
            }}
          >
            {numerosDeSemana.map((numero) => (
              <option key={numero} value={numero}>
                Semana {numero} de {rutina.duracion_semanas}
              </option>
            ))}
          </select>
        </div>
        <p className="editor-rutina-rir">
          RIR de la semana: <strong>{rir ?? 'Sin definir'}</strong>
        </p>
      </section>

      <section className="editor-rutina-dias" aria-labelledby="editor-rutina-dias-titulo">
        <h2 id="editor-rutina-dias-titulo">Días de entrenamiento</h2>
        {rutina.dias.length === 0 ? (
          <EmptyState message="Esta rutina todavía no tiene días de entrenamiento." />
        ) : (
          rutina.dias.map((dia) => <DiaDeEntrenamiento key={dia.id} dia={dia} semana={semana} />)
        )}
      </section>
    </>
  )
}

export function EditorRutinaPage({ alumnoId, rutinaId, nombreAlumno }: Props) {
  const [consulta, setConsulta] = useState<Consulta>({ estado: 'cargando' })
  const [recarga, setRecarga] = useState(0)
  const [rutinaFuturaReajustada, setRutinaFuturaReajustada] =
    useState<RutinaFuturaResumenResponse | null>(null)

  useEffect(() => {
    let activo = true

    obtenerRutina(rutinaId)
      .then((rutina) => {
        if (!activo) return
        setConsulta(
          rutina.alumno_id === alumnoId
            ? { estado: 'lista', rutina }
            : { estado: 'error', mensaje: 'La rutina no corresponde a este alumno.', reintentable: false },
        )
      })
      .catch((error: unknown) => {
        if (!activo) return
        setConsulta({
          estado: 'error',
          mensaje: error instanceof ApiError ? error.message : 'No se pudo cargar la rutina.',
          reintentable: true,
        })
      })

    return () => {
      activo = false
    }
  }, [alumnoId, rutinaId, recarga])

  const reintentar = () => {
    setConsulta({ estado: 'cargando' })
    setRutinaFuturaReajustada(null)
    setRecarga((valor) => valor + 1)
  }

  const actualizarRutina = (
    rutina: RutinaCompletaResponse,
    rutinaFutura?: RutinaFuturaResumenResponse,
  ) => {
    setConsulta({ estado: 'lista', rutina })
    setRutinaFuturaReajustada(rutinaFutura ?? null)
  }

  return (
    <div className="editor-rutina">
      <Link
        to={`/alumnos/${alumnoId}/rutinas`}
        state={{ nombreAlumno }}
        className="boton-secundario editor-rutina-volver"
      >
        Volver a las rutinas
      </Link>

      {consulta.estado === 'cargando' && <Loading />}
      {consulta.estado === 'error' && (
        <ErrorMessage
          message={consulta.mensaje}
          onRetry={consulta.reintentable ? reintentar : undefined}
        />
      )}
      {consulta.estado === 'lista' && (
        <ContenidoRutina
          rutina={consulta.rutina}
          nombreAlumno={nombreAlumno}
          rutinaFuturaReajustada={rutinaFuturaReajustada}
          onRutinaActualizada={actualizarRutina}
        />
      )}
    </div>
  )
}
