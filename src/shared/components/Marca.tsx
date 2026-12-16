// Marca de la app. El ícono es provisorio hasta tener el definitivo de CtrlGym.
export function Marca() {
  return (
    <span className="marca">
      <span className="marca-icono" aria-hidden="true">
        CG
      </span>
      <span>
        Ctrl<span className="marca-acento">Gym</span>
      </span>
    </span>
  )
}

function iniciales(nombre: string, apellido = ''): string {
  return `${nombre.trim().charAt(0)}${apellido.trim().charAt(0)}`.toUpperCase()
}

// Avatar con iniciales; decorativo, el nombre completo va siempre al lado.
export function Avatar({ nombre, apellido }: { nombre: string; apellido?: string }) {
  return (
    <span className="usuario-avatar" aria-hidden="true">
      {iniciales(nombre, apellido)}
    </span>
  )
}
