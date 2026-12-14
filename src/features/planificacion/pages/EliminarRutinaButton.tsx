import { useState } from 'react'
import { useFocoDialogo } from '../hooks/use-foco-dialogo'
import { ApiError } from '../../../shared/api/client'
import { eliminarRutina } from '../api/rutinas'
import './EliminarRutinaButton.css'

interface EliminarRutinaButtonProps {
  rutinaId: number
  nombreRutina: string
  onEliminada: (rutinaId: number) => void
}

export function EliminarRutinaButton({
  rutinaId,
  nombreRutina,
  onEliminada,
}: EliminarRutinaButtonProps) {
  const [eliminando, setEliminando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)

  const eliminar = async () => {
    setError(null)
    setEliminando(true)

    try {
      await eliminarRutina(rutinaId)
      onEliminada(rutinaId)
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo eliminar la rutina.',
      )
      setEliminando(false)
    }
  }

  const cerrar = () => setConfirmando(false)
  const { disparador, dialogo, cancelar, manejarTeclado } = useFocoDialogo(confirmando, eliminando, cerrar)

  return (
    <div>
      <button
        ref={disparador}
        type="button"
        className="boton-secundario"
        aria-label={`Eliminar rutina ${nombreRutina}`}
        onClick={() => {
          setError(null)
          setConfirmando(true)
        }}
      >
        Eliminar borrador
      </button>
      {confirmando && (
        <div className="eliminar-rutina-overlay">
          <section
            aria-labelledby="confirmar-eliminar-rutina-titulo"
            aria-describedby="confirmar-eliminar-rutina-descripcion"
            aria-modal="true"
            className="eliminar-rutina-dialogo"
            onKeyDown={manejarTeclado}
            ref={dialogo}
            role="dialog"
            tabIndex={-1}
          >
            <h2 id="confirmar-eliminar-rutina-titulo">Eliminar rutina</h2>
            <p id="confirmar-eliminar-rutina-descripcion">
              ¿Querés eliminar «{nombreRutina}»? Esta acción es definitiva y
              no se puede deshacer.
            </p>
            {error !== null && (
              <p className="mensaje-error" role="alert">
                {error}
              </p>
            )}
            <div className="eliminar-rutina-acciones">
              <button
                className="boton-secundario"
                disabled={eliminando}
                onClick={cerrar}
                ref={cancelar}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="boton"
                disabled={eliminando}
                onClick={eliminar}
                type="button"
              >
                {eliminando ? 'Eliminando…' : 'Sí, eliminar rutina'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
