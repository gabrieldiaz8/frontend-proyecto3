import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useSession } from '../../auth/SessionContext'
import { IconoAlumnos, IconoEjercicios } from '../components/Iconos'
import { Avatar, Marca } from '../components/Marca'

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
        <Marca />

        <nav className="nav" aria-label="Principal">
          <NavLink
            to="/alumnos"
            className={({ isActive }) =>
              isActive ? 'nav-link activo' : 'nav-link'
            }
          >
            <IconoAlumnos />
            Alumnos
          </NavLink>
          <NavLink
            to="/ejercicios"
            className={({ isActive }) =>
              isActive ? 'nav-link activo' : 'nav-link'
            }
          >
            <IconoEjercicios />
            Ejercicios
          </NavLink>
        </nav>

        <div className="usuario">
          {usuario !== null && (
            <Avatar nombre={usuario.nombre} apellido={usuario.apellido} />
          )}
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
