import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../../../shared/api/client'
import { obtenerRutina } from '../../api/rutinas'
import { ErrorMessage, Loading } from '../../../../shared/components/AsyncStates'
import type { RutinaFuturaResumenResponse, RutinaCompletaResponse } from '../../../../shared/types/api'
import { EditarDatosRutina, TextoFechaReajustada } from './EditarDatosRutina'
import { CabeceraRutina } from './CabeceraRutina'
import { CopiarSemana } from './CopiarSemana'
import { DiasRutina } from './DiasRutina'
import { RirSemana } from './RirSemana'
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

function ContenidoRutina({
  rutina,
  nombreAlumno,
  rutinaFuturaReajustada,
  onRutinaActualizada,
  onEstructuraActualizada,
}: {
  rutina: RutinaCompletaResponse
  nombreAlumno?: string
  rutinaFuturaReajustada: RutinaFuturaResumenResponse | null
  onRutinaActualizada: (
    rutina: RutinaCompletaResponse,
    rutinaFutura?: RutinaFuturaResumenResponse,
  ) => void
  onEstructuraActualizada: (rutina: RutinaCompletaResponse) => void
}) {
  const [semanaElegida, setSemanaElegida] = useState(1)
  // Formularios abiertos con datos de la semana (RIR y series). Mientras haya alguno no se puede cambiar de
  // semana, para no perder cambios sin aviso.
  const [formulariosAbiertos, setFormulariosAbiertos] = useState(0)
  const registrarFormulario = useCallback((abierto: boolean) => {
    setFormulariosAbiertos((cantidad) => cantidad + (abierto ? 1 : -1))
  }, [])
  const editandoSemana = formulariosAbiertos > 0
  // Si la duración baja (US-10), la semana elegida no puede quedar afuera de la rutina.
  const semana = Math.min(semanaElegida, rutina.duracion_semanas)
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
            aria-describedby={editandoSemana ? 'editor-rutina-semana-ayuda' : undefined}
            disabled={editandoSemana}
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
          {editandoSemana && (
            <span className="ayuda" id="editor-rutina-semana-ayuda">
              Guardá o cancelá los cambios para cambiar de semana.
            </span>
          )}
        </div>
        <RirSemana
          key={semana}
          onActualizada={onEstructuraActualizada}
          onEditandoChange={registrarFormulario}
          rutina={rutina}
          semana={semana}
        />
        <CopiarSemana
          bloqueado={editandoSemana}
          onCopiada={(actualizada, semanaDestino) => {
            onEstructuraActualizada(actualizada)
            setSemanaElegida(semanaDestino)
          }}
          rutina={rutina}
          semana={semana}
        />
      </section>

      <DiasRutina
        onActualizada={onEstructuraActualizada}
        onEditandoSemana={registrarFormulario}
        rutina={rutina}
        semana={semana}
      />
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

  // Los cambios de días no tocan las fechas: el aviso de US-10, si estaba, se conserva.
  const reemplazarRutina = (rutina: RutinaCompletaResponse) => {
    setConsulta({ estado: 'lista', rutina })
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
          onEstructuraActualizada={reemplazarRutina}
        />
      )}
    </div>
  )
}
