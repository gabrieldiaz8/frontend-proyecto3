import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router-dom'
import { IconoProgresion, IconoRegistros, IconoRutina } from '../components/Iconos'
import { leerId, leerNombreAlumno } from '../routes/parametros-ruta'
import './AlumnoSecciones.css'

const secciones = [
  { tramo: 'rutinas', etiqueta: 'Rutinas', Icono: IconoRutina },
  { tramo: 'registros', etiqueta: 'Registros', Icono: IconoRegistros },
  { tramo: 'progresion', etiqueta: 'Progresión', Icono: IconoProgresion },
]

/*
 * Barra del entrenador dentro de un alumno: vuelta a la lista y pestañas hacia
 * las tres secciones que ya existen. Solo navega; cada página valida su id.
 */
export function AlumnoSecciones() {
  const { id } = useParams()
  const { state } = useLocation()
  const alumnoId = leerId(id)
  const nombreAlumno = leerNombreAlumno(state)

  if (alumnoId === null) return <Outlet />

  return (
    <>
      <div className="alumno-contexto">
        <Link to="/alumnos" className="enlace-volver">
          Mis alumnos
        </Link>

        <nav aria-label="Secciones del alumno" className="alumno-pestanas">
          {secciones.map(({ tramo, etiqueta, Icono }) => (
            <NavLink
              key={tramo}
              to={`/alumnos/${alumnoId}/${tramo}`}
              state={{ nombreAlumno }}
              className="alumno-pestana"
            >
              <Icono />
              {etiqueta}
            </NavLink>
          ))}
        </nav>
      </div>

      <Outlet />
    </>
  )
}
