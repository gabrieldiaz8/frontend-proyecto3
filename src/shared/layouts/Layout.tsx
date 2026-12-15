import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useSession } from '../../auth/SessionContext'

export function Layout() {
  const { usuario, logout } = useSession()
  const navigate = useNavigate()

  const salir = () => {
    logout()
    navigate('/ingresar', { replace: true })
  }

  return (
    <div className="app-shell">
      <header className="barra">
        <span className="marca">Entrenamiento</span>

        <nav className="nav" aria-label="Principal">
          <NavLink
            to="/alumnos"
            className={({ isActive }) =>
              isActive ? 'nav-link activo' : 'nav-link'
            }
          >
            Alumnos
          </NavLink>
          <NavLink
            to="/ejercicios"
            className={({ isActive }) =>
              isActive ? 'nav-link activo' : 'nav-link'
            }
          >
            Ejercicios
          </NavLink>
        </nav>

        <div className="usuario">
          <span className="usuario-nombre">
            {usuario === null ? '' : `${usuario.nombre} ${usuario.apellido}`}
          </span>
          <button type="button" className="boton-secundario" onClick={salir}>
            Salir
          </button>
        </div>
      </header>

      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}
