import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../../../shared/api/client'
import { configurarRir, obtenerRutina } from '../../api/rutinas'
import type { RutinaCompletaResponse } from '../../../../shared/types/api'
import { ERROR_AL_REFRESCAR } from './DiasRutina'

interface Props {
  rutina: RutinaCompletaResponse
  semana: number
  onActualizada: (rutina: RutinaCompletaResponse) => void
  /** Avisa si el formulario está abierto, para que el editor no deje cambiar de semana con cambios sin guardar. */
  onEditandoChange: (editando: boolean) => void
}

/** RIR de la semana elegida (único para todos los ejercicios de esa semana) y su edición. */
export function RirSemana({ rutina, semana, onActualizada, onEditandoChange }: Props) {
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rir = rutina.semanas.find(({ numero }) => numero === semana)?.rir ?? null
  const editable = rutina.situacion !== 'FINALIZADA'
  const idCampo = `editor-rutina-rir-${semana}`

  const cambiarEdicion = (abierta: boolean) => {
    setEditando(abierta)
    onEditandoChange(abierta)
  }

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (guardando) return

    const nuevo = valor.trim() === '' ? null : Number(valor)
    if (nuevo === rir) {
      setError(null)
      cambiarEdicion(false)
      return
    }

    setGuardando(true)
    setError(null)
    try {
      await configurarRir(rutina.id, semana, { rir: nuevo })
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar el RIR.')
      setGuardando(false)
      return
    }
    try {
      onActualizada(await obtenerRutina(rutina.id))
      cambiarEdicion(false)
    } catch {
      setError(ERROR_AL_REFRESCAR)
    } finally {
      setGuardando(false)
    }
  }

  if (editable && editando) {
    return (
      <form className="editor-rutina-editar-rir" noValidate onSubmit={guardar}>
        <div className="campo">
          <label htmlFor={idCampo}>RIR de la semana {semana}</label>
          <input
            id={idCampo}
            inputMode="numeric"
            onChange={(evento) => setValor(evento.target.value)}
            type="number"
            value={valor}
          />
          <span className="ayuda">Es el mismo para todos los ejercicios de la semana. Dejalo vacío para no indicarlo.</span>
        </div>
        {error !== null && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}
        <div className="acciones">
          <button
            className="boton-secundario"
            disabled={guardando}
            onClick={() => {
              setError(null)
              cambiarEdicion(false)
            }}
            type="button"
          >
            Cancelar
          </button>
          <button className="boton" disabled={guardando} type="submit">
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="editor-rutina-rir-fila">
      <p className="editor-rutina-rir">
        RIR de la semana: <strong>{rir ?? 'Sin definir'}</strong>
      </p>
      {editable && (
        <button
          aria-label={`Editar RIR de la semana ${semana}`}
          className="boton-secundario"
          onClick={() => {
            setValor(rir === null ? '' : String(rir))
            setError(null)
            cambiarEdicion(true)
          }}
          type="button"
        >
          Editar RIR
        </button>
      )}
    </div>
  )
}
