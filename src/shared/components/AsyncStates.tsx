import type { ReactNode } from 'react'

interface ErrorMessageProps {
  message: string
  onRetry?: () => void
}

export function Loading() {
  return (
    <p className="estado" role="status">
      Cargando...
    </p>
  )
}

export function ErrorMessage({ message, onRetry }: ErrorMessageProps) {
  return (
    <div className="estado estado-error" role="alert">
      <p>{message}</p>
      {onRetry !== undefined && (
        <div className="acciones">
          <button
            type="button"
            className="boton-secundario"
            onClick={onRetry}
          >
            Reintentar
          </button>
        </div>
      )}
    </div>
  )
}

interface EmptyStateProps {
  message: string
  /** Acción opcional (p. ej. un enlace a una sección existente). */
  accion?: ReactNode
}

export function EmptyState({ message, accion }: EmptyStateProps) {
  if (accion === undefined) {
    return <p className="estado estado-vacio">{message}</p>
  }

  return (
    <div className="estado estado-vacio">
      <p>{message}</p>
      {accion}
    </div>
  )
}
