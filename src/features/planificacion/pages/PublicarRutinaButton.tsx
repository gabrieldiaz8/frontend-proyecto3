import { useState } from 'react'
import { useFocoDialogo } from '../hooks/use-foco-dialogo'
import { ApiError } from '../../../shared/api/client'
import {
  obtenerDuracionRutina,
  obtenerFechaInicioPropuesta,
  publicarRutina,
} from '../api/rutinas'
import { hoyCalendario } from '../../registro/pages/registro-entrenamiento/fecha-registro'
import './PublicarRutinaButton.css'

interface PublicarRutinaButtonProps {
  alumnoId: number
  rutinaId: number
  nombreRutina: string
  onPublicada: (rutina: {
    id: number
    situacion: 'FUTURA' | 'VIGENTE'
    fecha_inicio: string
    fecha_fin: string
  }) => void
}

const sumarDias = (fecha: string, dias: number): string => {
  const calendario = new Date(`${fecha}T00:00:00.000Z`)
  calendario.setUTCDate(calendario.getUTCDate() + dias)
  return calendario.toISOString().slice(0, 10)
}

const formatearFecha = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split('-')
  return `${dia}/${mes}/${anio}`
}

export function PublicarRutinaButton({
  alumnoId,
  rutinaId,
  nombreRutina,
  onPublicada,
}: PublicarRutinaButtonProps) {
  const [abierto, setAbierto] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [propuestaFecha, setPropuestaFecha] = useState<string | null>(null)
  const [duracionSemanas, setDuracionSemanas] = useState<number | null>(null)
  const [fechaManual, setFechaManual] = useState('')
  const [publicando, setPublicando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const abrir = () => {
    setPropuestaFecha(null)
    setDuracionSemanas(null)
    setFechaManual('')
    setError(null)
    setAbierto(true)
    setCargando(true)

    Promise.all([
      obtenerFechaInicioPropuesta(alumnoId),
      obtenerDuracionRutina(rutinaId),
    ])
      .then(([propuesta, rutina]) => {
        setPropuestaFecha(propuesta.fecha_inicio)
        setDuracionSemanas(rutina.duracion_semanas)
      })
      .catch((err: unknown) => {
        setError(
          err instanceof ApiError
            ? err.message
            : 'No se pudo preparar la publicación. Intentá de nuevo.',
        )
      })
      .finally(() => {
        setCargando(false)
      })
  }

  const fechaInicio = fechaManual || propuestaFecha
  const fechaFin =
    fechaInicio !== null && fechaInicio !== '' && duracionSemanas !== null
      ? sumarDias(fechaInicio, duracionSemanas * 7 - 1)
      : null

  const publicar = async () => {
    if (publicando || fechaInicio === null) return

    setPublicando(true)
    setError(null)

    try {
      const resultado = await publicarRutina(rutinaId, {
        ...(fechaManual === '' || fechaManual === propuestaFecha
          ? {}
          : { fecha_inicio: fechaManual }),
      })
      onPublicada(resultado)
      setAbierto(false)
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo publicar la rutina. Intentá de nuevo.',
      )
    } finally {
      setPublicando(false)
    }
  }

  const cerrar = () => setAbierto(false)
  const { disparador, dialogo, cancelar, manejarTeclado } = useFocoDialogo(abierto, cargando || publicando, cerrar)

  return (
    <div>
      <button
        aria-label={`Publicar rutina ${nombreRutina}`}
        className="boton"
        onClick={abrir}
        ref={disparador}
        type="button"
      >
        Publicar
      </button>
      {abierto && (
        <div className="publicar-rutina-overlay">
          <section
            aria-describedby="publicar-rutina-descripcion"
            aria-labelledby="publicar-rutina-titulo"
            aria-modal="true"
            className="publicar-rutina-dialogo"
            onKeyDown={manejarTeclado}
            ref={dialogo}
            role="dialog"
            tabIndex={-1}
          >
            <h2 id="publicar-rutina-titulo">Publicar rutina</h2>
            <p id="publicar-rutina-descripcion">
              Vas a publicar «{nombreRutina}». La publicación hace que la rutina
              pueda corresponderle al alumno según las fechas.
            </p>

            {cargando && <p role="status">Cargando fechas…</p>}

            {!cargando && propuestaFecha !== null && duracionSemanas !== null && (
              <div className="publicar-rutina-fechas">
                <div className="campo">
                  <label htmlFor={`fecha-inicio-${rutinaId}`}>
                    Fecha de inicio
                  </label>
                  <input
                    id={`fecha-inicio-${rutinaId}`}
                    min={hoyCalendario()}
                    onChange={(evento) => {
                      setFechaManual(evento.target.value)
                      setError(null)
                    }}
                    type="date"
                    value={fechaInicio ?? ''}
                  />
                  <span className="ayuda">
                    La propuesta es {formatearFecha(propuestaFecha)}. Si la
                    aceptás, no se fija manualmente.
                  </span>
                </div>
                {fechaFin !== null && (
                  <p>
                    Fecha de fin: <strong>{formatearFecha(fechaFin)}</strong>
                  </p>
                )}
              </div>
            )}

            {error !== null && (
              <p className="mensaje-error" role="alert">
                {error}
              </p>
            )}

            <div className="publicar-rutina-acciones">
              <button
                className="boton-secundario"
                disabled={cargando || publicando}
                onClick={cerrar}
                ref={cancelar}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="boton"
                disabled={
                  cargando ||
                  publicando ||
                  propuestaFecha === null ||
                  duracionSemanas === null ||
                  fechaInicio === null ||
                  fechaInicio === ''
                }
                onClick={publicar}
                type="button"
              >
                {publicando ? 'Publicando…' : 'Confirmar publicación'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
