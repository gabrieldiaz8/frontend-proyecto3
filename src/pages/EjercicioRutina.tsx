import { useState } from 'react'
import type { FormEvent } from 'react'
import { actualizarEjercicio, quitarEjercicio } from '../api/rutinas'
import type { ActualizarEjercicioRutinaRequest, EjercicioRutinaResponse } from '../types/api'
import type { Escribir } from './DiasRutina'

interface Props {
  rutinaId: number
  ejercicio: EjercicioRutinaResponse
  semana: number
  editable: boolean
  esPrimero: boolean
  esUltimo: boolean
  ocupado: boolean
  escribir: Escribir
}

type Accion = 'mover' | 'editar' | 'quitar'

/** Lo que el formulario manda: solo los campos que cambiaron; vacío borra el valor. */
function cambiosDelFormulario(
  ejercicio: EjercicioRutinaResponse,
  descanso: string,
  indicaciones: string,
): ActualizarEjercicioRutinaRequest {
  const cambios: ActualizarEjercicioRutinaRequest = {}
  const descansoNuevo = descanso.trim() === '' ? null : Number(descanso)
  if (descansoNuevo !== ejercicio.descanso_segundos) cambios.descanso_segundos = descansoNuevo
  const indicacionesNuevas = indicaciones === '' ? null : indicaciones
  if (indicacionesNuevas !== (ejercicio.indicaciones === '' ? null : ejercicio.indicaciones)) {
    cambios.indicaciones = indicacionesNuevas
  }
  return cambios
}

export function EjercicioRutina({
  rutinaId,
  ejercicio,
  semana,
  editable,
  esPrimero,
  esUltimo,
  ocupado,
  escribir,
}: Props) {
  const [editando, setEditando] = useState(false)
  const [descanso, setDescanso] = useState('')
  const [indicaciones, setIndicaciones] = useState('')
  const [accion, setAccion] = useState<Accion | null>(null)
  const [error, setError] = useState<string | null>(null)

  const nombre = ejercicio.ejercicio.nombre
  const id = ejercicio.ejercicio_rutina_id
  // El back solo devuelve las semanas con series cargadas.
  const series = ejercicio.semanas.find(({ numero }) => numero === semana)?.series ?? []

  const ejecutar = async (tipo: Accion, operacion: () => Promise<unknown>, mensajeGenerico: string) => {
    setAccion(tipo)
    setError(null)
    const mensaje = await escribir(operacion, mensajeGenerico)
    setAccion(null)
    setError(mensaje)
    return mensaje === null
  }

  const mover = (desplazamiento: 1 | -1) => {
    void ejecutar(
      'mover',
      () => actualizarEjercicio(rutinaId, id, { orden: ejercicio.orden + desplazamiento }),
      'No se pudo cambiar el orden del ejercicio.',
    )
  }

  const abrirEdicion = () => {
    setDescanso(ejercicio.descanso_segundos === null ? '' : String(ejercicio.descanso_segundos))
    setIndicaciones(ejercicio.indicaciones ?? '')
    setError(null)
    setEditando(true)
  }

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (ocupado) return
    const cambios = cambiosDelFormulario(ejercicio, descanso, indicaciones)
    if (Object.keys(cambios).length === 0) {
      setEditando(false)
      setError(null)
      return
    }
    const ok = await ejecutar(
      'editar',
      () => actualizarEjercicio(rutinaId, id, cambios),
      'No se pudieron guardar los cambios del ejercicio.',
    )
    if (ok) setEditando(false)
  }

  const quitar = () => {
    void ejecutar('quitar', () => quitarEjercicio(rutinaId, id), 'No se pudo quitar el ejercicio.')
  }

  return (
    <article className="editor-rutina-ejercicio" aria-labelledby={`ejercicio-${id}`}>
      <h4 id={`ejercicio-${id}`}>{nombre}</h4>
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

      {editable && editando ? (
        <form className="editor-rutina-editar-ejercicio" noValidate onSubmit={guardar}>
          <div className="campo">
            <label htmlFor={`ejercicio-${id}-descanso`}>Descanso (segundos)</label>
            <input
              id={`ejercicio-${id}-descanso`}
              inputMode="numeric"
              onChange={(evento) => setDescanso(evento.target.value)}
              type="number"
              value={descanso}
            />
            <span className="ayuda">Dejalo vacío para no indicar descanso.</span>
          </div>
          <div className="campo">
            <label htmlFor={`ejercicio-${id}-indicaciones`}>Indicaciones</label>
            <textarea
              id={`ejercicio-${id}-indicaciones`}
              onChange={(evento) => setIndicaciones(evento.target.value)}
              rows={3}
              value={indicaciones}
            />
          </div>
          <div className="acciones">
            <button
              className="boton-secundario"
              disabled={accion === 'editar'}
              onClick={() => {
                setEditando(false)
                setError(null)
              }}
              type="button"
            >
              Cancelar
            </button>
            <button className="boton" disabled={ocupado} type="submit">
              {accion === 'editar' ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      ) : (
        <>
          {ejercicio.descanso_segundos !== null && <p>Descanso: {ejercicio.descanso_segundos} s</p>}
          {ejercicio.indicaciones !== null && ejercicio.indicaciones !== '' && (
            <p className="editor-rutina-descripcion">{ejercicio.indicaciones}</p>
          )}
        </>
      )}

      {editable && !editando && (
        <div className="editor-rutina-acciones-fila">
          {!esPrimero && (
            <button
              aria-label={`Subir ${nombre}`}
              className="boton-secundario"
              disabled={ocupado}
              onClick={() => mover(-1)}
              type="button"
            >
              Subir
            </button>
          )}
          {!esUltimo && (
            <button
              aria-label={`Bajar ${nombre}`}
              className="boton-secundario"
              disabled={ocupado}
              onClick={() => mover(1)}
              type="button"
            >
              Bajar
            </button>
          )}
          <button
            aria-label={`Editar ${nombre}`}
            className="boton-secundario"
            disabled={ocupado}
            onClick={abrirEdicion}
            type="button"
          >
            Editar
          </button>
          <button
            aria-label={`Quitar ${nombre}`}
            className="boton-secundario"
            disabled={ocupado}
            onClick={quitar}
            type="button"
          >
            {accion === 'quitar' ? 'Quitando…' : 'Quitar'}
          </button>
        </div>
      )}

      {error !== null && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}
    </article>
  )
}
