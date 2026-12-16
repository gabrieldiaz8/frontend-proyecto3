import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../../../shared/api/client'
import { modificarRutina, obtenerRutina } from '../../api/rutinas'
import type {
  ModificarRutinaRequest,
  RutinaCompletaResponse,
  RutinaFuturaResumenResponse,
} from '../../../../shared/types/api'
import { hoyCalendario } from '../../../registro/pages/registro-entrenamiento/fecha-registro'
import './EditarDatosRutina.css'

interface Props {
  rutina: RutinaCompletaResponse
  onGuardada: (
    rutina: RutinaCompletaResponse,
    rutinaFutura?: RutinaFuturaResumenResponse,
  ) => void
}

const sumarDias = (fecha: string, dias: number): string => {
  const calendario = new Date(`${fecha}T00:00:00.000Z`)
  calendario.setUTCDate(calendario.getUTCDate() + dias)
  return calendario.toISOString().slice(0, 10)
}

function fechaCierreTrasAcortar(rutina: RutinaCompletaResponse, semanas: number): string | null {
  if (rutina.fecha_inicio === null) return null
  return sumarDias(rutina.fecha_inicio, semanas * 7 - 1)
}

function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-')
  return `${dia}/${mes}/${anio}`
}

export function EditarDatosRutina({ rutina, onGuardada }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState(rutina.nombre)
  const [descripcion, setDescripcion] = useState(rutina.descripcion ?? '')
  const [duracion, setDuracion] = useState(String(rutina.duracion_semanas))
  const [fechaInicio, setFechaInicio] = useState(rutina.fecha_inicio ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Aviso de acortar la duración: se confirma dentro del formulario, sin el diálogo del navegador.
  const [aviso, setAviso] = useState<string | null>(null)
  const volverAviso = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (aviso !== null) volverAviso.current?.focus()
  }, [aviso])

  const cargarDatosActuales = () => {
    setNombre(rutina.nombre)
    setDescripcion(rutina.descripcion ?? '')
    setDuracion(String(rutina.duracion_semanas))
    setFechaInicio(rutina.fecha_inicio ?? '')
  }

  if (rutina.situacion === 'FINALIZADA') return null

  const cerrar = () => {
    cargarDatosActuales()
    setAbierto(false)
    setError(null)
    setAviso(null)
  }

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    await enviar(false)
  }

  const enviar = async (acorteConfirmado: boolean) => {
    if (guardando) return

    const duracionNueva = Number(duracion)
    const datos: ModificarRutinaRequest = {}
    if (nombre !== rutina.nombre) datos.nombre = nombre
    const descripcionNueva = descripcion === '' ? null : descripcion
    if (descripcionNueva !== rutina.descripcion) datos.descripcion = descripcionNueva
    if (duracionNueva !== rutina.duracion_semanas) {
      datos.duracion_semanas = duracionNueva
    }
    if (
      rutina.situacion === 'FUTURA' &&
      fechaInicio !== '' &&
      fechaInicio !== rutina.fecha_inicio
    ) {
      datos.fecha_inicio = fechaInicio
    }

    if (Object.keys(datos).length === 0) {
      setAbierto(false)
      setError(null)
      setAviso(null)
      return
    }

    // Solo se pide confirmación para una duración que puede aplicarse; un valor como 0 va directo al back,
    // que responde con su mensaje (el rango no se valida acá).
    const acortaDeVerdad =
      Number.isInteger(duracionNueva) && duracionNueva >= 1 && duracionNueva < rutina.duracion_semanas
    if (!acorteConfirmado && acortaDeVerdad) {
      const fechaFin = fechaCierreTrasAcortar(rutina, duracionNueva)
      const finaliza = rutina.situacion === 'VIGENTE' && fechaFin !== null && fechaFin < hoyCalendario()
      const texto = finaliza
        ? 'La rutina quedará finalizada y se descartará la configuración posterior a la nueva duración. ¿Querés continuar?'
        : 'Se descartará la configuración de las semanas que quedan fuera de la nueva duración. ¿Querés continuar?'
      setError(null)
      setAviso(texto)
      return
    }

    setAviso(null)

    setGuardando(true)
    setError(null)

    try {
      const respuesta = await modificarRutina(rutina.id, datos)
      const rutinaActualizada = await obtenerRutina(rutina.id)
      onGuardada(rutinaActualizada, respuesta.rutina_futura)
      setNombre(rutinaActualizada.nombre)
      setDescripcion(rutinaActualizada.descripcion ?? '')
      setDuracion(String(rutinaActualizada.duracion_semanas))
      setFechaInicio(rutinaActualizada.fecha_inicio ?? '')
      setAbierto(false)
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Se guardaron los cambios, pero no se pudo actualizar la rutina mostrada. Volvé a intentar.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="editar-datos-rutina" aria-label="Datos de la rutina">
      {!abierto ? (
        <button
          className="boton-secundario"
          type="button"
          onClick={() => {
            cargarDatosActuales()
            setError(null)
            setAbierto(true)
          }}
        >
          Editar datos de la rutina
        </button>
      ) : (
        <form className="editar-datos-rutina-formulario" noValidate onSubmit={guardar}>
          <h2>Editar datos de la rutina</h2>
          <div className="campo">
            <label htmlFor={`rutina-nombre-${rutina.id}`}>Nombre</label>
            <input
              id={`rutina-nombre-${rutina.id}`}
              maxLength={100}
              onChange={(evento) => setNombre(evento.target.value)}
              required
              value={nombre}
            />
          </div>
          <div className="campo">
            <label htmlFor={`rutina-descripcion-${rutina.id}`}>Descripción</label>
            <textarea
              id={`rutina-descripcion-${rutina.id}`}
              maxLength={500}
              onChange={(evento) => setDescripcion(evento.target.value)}
              rows={3}
              value={descripcion}
            />
          </div>
          <div className="campo">
            <label htmlFor={`rutina-duracion-${rutina.id}`}>Duración en semanas</label>
            <input
              id={`rutina-duracion-${rutina.id}`}
              max={52}
              min={1}
              onChange={(evento) => {
                setDuracion(evento.target.value)
                setAviso(null)
              }}
              required
              type="number"
              value={duracion}
            />
          </div>
          {rutina.situacion === 'FUTURA' && (
            <div className="campo">
              <label htmlFor={`rutina-inicio-${rutina.id}`}>Fecha de inicio</label>
              <input
                id={`rutina-inicio-${rutina.id}`}
                min={hoyCalendario()}
                onChange={(evento) => setFechaInicio(evento.target.value)}
                required
                type="date"
                value={fechaInicio}
              />
              <span className="ayuda">
                La fecha solo se envía si la cambiás. Si vuelve al valor original, se conserva la fecha actual.
              </span>
            </div>
          )}

          {error !== null && <p className="mensaje-error" role="alert">{error}</p>}
          {aviso !== null ? (
            <div
              aria-describedby={`rutina-aviso-${rutina.id}-texto`}
              aria-labelledby={`rutina-aviso-${rutina.id}-titulo`}
              className="aviso-confirmacion"
              role="alertdialog"
            >
              <p className="aviso-confirmacion-titulo" id={`rutina-aviso-${rutina.id}-titulo`}>
                Acortar la rutina a {duracion} {Number(duracion) === 1 ? 'semana' : 'semanas'}
              </p>
              <p id={`rutina-aviso-${rutina.id}-texto`}>{aviso}</p>
              <div className="editar-datos-rutina-acciones">
                <button
                  className="boton-secundario"
                  disabled={guardando}
                  onClick={() => setAviso(null)}
                  ref={volverAviso}
                  type="button"
                >
                  Volver
                </button>
                <button className="boton" disabled={guardando} onClick={() => void enviar(true)} type="button">
                  {guardando ? 'Guardando…' : 'Sí, acortar y guardar'}
                </button>
              </div>
            </div>
          ) : (
            <div className="editar-datos-rutina-acciones">
              <button className="boton-secundario" disabled={guardando} onClick={cerrar} type="button">
                Cancelar
              </button>
              <button className="boton" disabled={guardando} type="submit">
                {guardando ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  )
}

export function TextoFechaReajustada({ rutina }: { rutina: RutinaFuturaResumenResponse }) {
  return (
    <p className="editar-datos-rutina-aviso" role="status">
      Se reajustaron las fechas de la rutina futura: del {formatearFecha(rutina.fecha_inicio)} al{' '}
      {formatearFecha(rutina.fecha_fin)}.
    </p>
  )
}
