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

export function EmptyState({ message }: { message: string }) {
  return <p className="estado estado-vacio">{message}</p>
}
