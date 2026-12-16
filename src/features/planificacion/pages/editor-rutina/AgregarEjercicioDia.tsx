import { useEffect, useState } from 'react'
import { agregarEjercicio } from '../../api/rutinas'
import { BuscadorEjercicios } from '../../../banco/components/BuscadorEjercicios'
import type { DiaRutinaResponse, Ejercicio } from '../../../../shared/types/api'
import type { Escribir } from './DiasRutina'

const DURACION_CONFIRMACION_MS = 3500

interface Props {
  rutinaId: number
  dia: DiaRutinaResponse
  ocupado: boolean
  escribir: Escribir
}

/** Agrega ejercicios del banco al final del día; el buscador queda abierto para sumar varios. */
export function AgregarEjercicioDia({ rutinaId, dia, ocupado, escribir }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [agregandoId, setAgregandoId] = useState<number | null>(null)
  // Los mensajes valen para la lista de ejercicios que había cuando se mostraron: si el día cambia por otra
  // acción (quitar, ordenar), dejan de mostrarse para no quedar desactualizados.
  const [error, setError] = useState<{ mensaje: string; firma: string } | null>(null)
  const [agregado, setAgregado] = useState<Ejercicio | null>(null)
  const firma = dia.ejercicios.map(({ ejercicio_rutina_id }) => ejercicio_rutina_id).join(',')
  const mensajeError = error !== null && error.firma === firma ? error.mensaje : null
  const sigueEnElDia =
    agregado !== null && dia.ejercicios.some(({ ejercicio }) => ejercicio.id === agregado.id)

  // La confirmación es flotante y se oculta sola después de unos segundos.
  useEffect(() => {
    if (agregado === null) return
    const temporizador = window.setTimeout(() => setAgregado(null), DURACION_CONFIRMACION_MS)
    return () => window.clearTimeout(temporizador)
  }, [agregado])

  const agregar = async (ejercicio: Ejercicio) => {
    if (ocupado) return
    setAgregandoId(ejercicio.id)
    setError(null)
    setAgregado(null)
    const mensaje = await escribir(
      () => agregarEjercicio(rutinaId, dia.id, { ejercicio_id: ejercicio.id }),
      'No se pudo agregar el ejercicio.',
    )
    setAgregandoId(null)
    if (mensaje === null) setAgregado(ejercicio)
    else setError({ mensaje, firma })
  }

  if (!abierto) {
    return (
      <button
        aria-label={`Agregar ejercicio a ${dia.nombre}`}
        className="boton-secundario editor-rutina-abrir-buscador"
        disabled={ocupado}
        onClick={() => {
          setError(null)
          setAgregado(null)
          setAbierto(true)
        }}
        type="button"
      >
        Agregar ejercicio
      </button>
    )
  }

  return (
    <section className="editor-rutina-buscador" aria-label={`Agregar ejercicio a ${dia.nombre}`}>
      <div className="editor-rutina-buscador-cabecera">
        <h4>Agregar ejercicio del banco</h4>
        <button
          className="boton-secundario"
          onClick={() => {
            setAbierto(false)
            setError(null)
            setAgregado(null)
          }}
          type="button"
        >
          Cerrar
        </button>
      </div>

      {agregado !== null && sigueEnElDia && (
        <p className="editor-rutina-agregado" role="status" key={agregado.id}>
          Se agregó {agregado.nombre} a {dia.nombre}.
        </p>
      )}
      {mensajeError !== null && (
        <p className="mensaje-error" role="alert">
          {mensajeError}
        </p>
      )}

      <BuscadorEjercicios
        idPrefijo={`dia-${dia.id}-buscador`}
        requiereFiltro
        renderEjercicio={(ejercicio) => (
          <div className="editor-rutina-resultado">
            <div>
              <p>{ejercicio.nombre}</p>
              <p className="editor-rutina-secundario">{ejercicio.grupo_muscular}</p>
            </div>
            <button
              aria-label={`Agregar ${ejercicio.nombre}`}
              className="boton"
              disabled={ocupado}
              onClick={() => void agregar(ejercicio)}
              type="button"
            >
              {agregandoId === ejercicio.id ? 'Agregando…' : 'Agregar'}
            </button>
          </div>
        )}
      />
    </section>
  )
}
