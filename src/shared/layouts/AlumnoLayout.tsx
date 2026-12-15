import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useSession } from '../../auth/SessionContext'
import './AlumnoLayout.css'

const destinos = [
  { ruta: '/mi-rutina', etiqueta: 'Mi rutina' },
  { ruta: '/mis-registros', etiqueta: 'Mis registros' },
  { ruta: '/mi-progresion', etiqueta: 'Progresión' },
]

export function AlumnoLayout() {
  const { usuario, logout } = useSession()
  const navigate = useNavigate()

  const salir = () => {
    logout()
    navigate('/ingresar', { replace: true })
  }

  return (
    <div className="alumno-layout">
      <header className="alumno-encabezado">
        <div className="alumno-encabezado-interior">
          <span className="marca">Entrenamiento</span>
          <div className="usuario alumno-sesion">
            {usuario && (
              <span className="usuario-nombre">
                {usuario.nombre} {usuario.apellido}
              </span>
            )}
            <button type="button" className="boton-secundario" onClick={salir}>
              Salir
            </button>
          </div>
        </div>
      </header>

      <nav className="alumno-navegacion" aria-label="Principal">
        <ul className="alumno-destinos">
          {destinos.map(({ ruta, etiqueta }) => (
            <li key={ruta}>
              <NavLink to={ruta} className="alumno-enlace">
                {etiqueta}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <main className="contenido alumno-contenido" tabIndex={0}>
        <Outlet />
      </main>
    </div>
  )
}
