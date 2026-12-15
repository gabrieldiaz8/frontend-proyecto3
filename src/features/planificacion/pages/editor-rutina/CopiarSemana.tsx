import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../../shared/api/client'
import { copiarSemana, obtenerRutina } from '../../api/rutinas'
import type { RutinaCompletaResponse } from '../../../../shared/types/api'
import { ERROR_AL_REFRESCAR } from './DiasRutina'

interface Props {
  rutina: RutinaCompletaResponse
  semana: number
  /** Hay un formulario de la semana abierto: la copia usaría lo guardado, no lo que se está escribiendo. */
  bloqueado: boolean
  /** Recibe la rutina actualizada y la semana destino, para mostrarla. */
  onCopiada: (rutina: RutinaCompletaResponse, semanaDestino: number) => void
}

/** La semana tiene algo que la copia reemplazaría: RIR o series en algún ejercicio. */
function semanaTieneConfiguracion(rutina: RutinaCompletaResponse, semana: number): boolean {
  const tieneRir = rutina.semanas.some(({ numero, rir }) => numero === semana && rir !== null)
  const tieneSeries = rutina.dias.some((dia) =>
    dia.ejercicios.some((ejercicio) =>
      ejercicio.semanas.some(({ numero, series }) => numero === semana && series.length > 0),
    ),
  )
  return tieneRir || tieneSeries
}

function ConfirmarReemplazo({
  origen,
  destino,
  copiando,
  error,
  onCancelar,
  onConfirmar,
}: {
  origen: number
  destino: number
  copiando: boolean
  error: string | null
  onCancelar: () => void
  onConfirmar: () => void
}) {
  const cancelar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelar.current?.focus()
  }, [])

  return (
    <div className="editor-rutina-overlay">
      <section
        aria-describedby="copiar-semana-descripcion"
        aria-labelledby="copiar-semana-titulo"
        aria-modal="true"
        className="editor-rutina-dialogo"
        onKeyDown={(evento) => {
          if (evento.key === 'Escape' && !copiando) onCancelar()
        }}
        role="dialog"
      >
        <h2 id="copiar-semana-titulo">Reemplazar la semana {destino}</h2>
        <p id="copiar-semana-descripcion">
          La semana {destino} ya tiene series o RIR. Si copiás la semana {origen}, se reemplazan por los de la semana{' '}
          {origen}.
        </p>
        {error !== null && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}
        <div className="editor-rutina-dialogo-acciones">
          <button
            className="boton-secundario"
            disabled={copiando}
            onClick={onCancelar}
            ref={cancelar}
            type="button"
          >
            Cancelar
          </button>
          <button className="boton" disabled={copiando} onClick={onConfirmar} type="button">
            {copiando ? 'Copiando…' : 'Sí, reemplazar'}
          </button>
        </div>
      </section>
    </div>
  )
}

/** Copia la semana elegida a la siguiente (US-08). No se muestra en la última semana ni en una rutina finalizada. */
export function CopiarSemana({ rutina, semana, bloqueado, onCopiada }: Props) {
  const [confirmando, setConfirmando] = useState(false)
  const [copiando, setCopiando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiada, setCopiada] = useState<{ origen: number; destino: number } | null>(null)
  const aviso = useRef<HTMLParagraphElement>(null)

  // Después de copiar, el foco va al aviso: si quedara en el botón (que ahora copia a la semana siguiente), otro
  // Enter copiaría una semana más.
  useEffect(() => {
    if (copiada !== null) aviso.current?.focus()
  }, [copiada])

  const destino = semana + 1
  if (rutina.situacion === 'FINALIZADA') return null

  const copiar = async () => {
    setCopiando(true)
    setError(null)
    try {
      try {
        await copiarSemana(rutina.id, semana)
      } catch (err: unknown) {
        setError(err instanceof ApiError ? err.message : 'No se pudo copiar la semana.')
        return
      }
      try {
        const actualizada = await obtenerRutina(rutina.id)
        setConfirmando(false)
        setCopiada({ origen: semana, destino })
        onCopiada(actualizada, destino)
      } catch {
        setError(ERROR_AL_REFRESCAR)
      }
    } finally {
      setCopiando(false)
    }
  }

  const empezar = () => {
    setError(null)
    setCopiada(null)
    if (semanaTieneConfiguracion(rutina, destino)) setConfirmando(true)
    else void copiar()
  }

  return (
    <>
      {copiada !== null && copiada.destino === semana && (
        <p className="editor-rutina-copiada" ref={aviso} role="status" tabIndex={-1}>
          Se copió la semana {copiada.origen} a la semana {copiada.destino}.
        </p>
      )}
      {destino <= rutina.duracion_semanas && (
        <button
          aria-describedby={bloqueado ? 'editor-rutina-semana-ayuda' : undefined}
          className="boton-secundario editor-rutina-copiar"
          disabled={bloqueado || copiando}
          onClick={empezar}
          type="button"
        >
          {copiando && !confirmando ? 'Copiando…' : `Copiar a la semana ${destino}`}
        </button>
      )}
      {error !== null && !confirmando && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}
      {confirmando && (
        <ConfirmarReemplazo
          copiando={copiando}
          destino={destino}
          error={error}
          onCancelar={() => {
            setConfirmando(false)
            setError(null)
          }}
          onConfirmar={() => void copiar()}
          origen={semana}
        />
      )}
    </>
  )
}
