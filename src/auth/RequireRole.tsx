import type { ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import type { Rol } from '../shared/types/api'
import { useSession } from './SessionContext'

interface RequireRoleProps {
  roles: Rol[]
  children: ReactNode
}

export function SinAcceso() {
  const { logout } = useSession()
  const navigate = useNavigate()

  const salir = () => {
    logout()
    navigate('/ingresar', { replace: true })
  }

  return (
    <main className="sin-acceso">
      <p>No tenés acceso a esta sección.</p>
      <button type="button" className="boton" onClick={salir}>
        Salir
      </button>
    </main>
  )
}

export function RequireRole({ roles, children }: RequireRoleProps) {
  const { token, rol } = useSession()

  if (token === null) {
    return <Navigate to="/ingresar" replace />
  }

  if (rol === null || !roles.includes(rol)) {
    return <SinAcceso />
  }

  return <>{children}</>
}
