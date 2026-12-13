import { Link, useLocation, useParams } from 'react-router-dom'
import { NuevaRutinaPage } from './NuevaRutinaPage'
import { leerId, leerNombreAlumno } from './parametros-ruta'

export function RutaNuevaRutina() {
  const { id } = useParams()
  const { state } = useLocation()
  const alumnoId = leerId(id)
  const nombreAlumno = leerNombreAlumno(state)

  if (alumnoId === null) {
    return (
      <>
        <h1 role="alert">El identificador del alumno no es válido.</h1>
        <Link to="/alumnos">Volver a mis alumnos</Link>
      </>
    )
  }

  return <NuevaRutinaPage alumnoId={alumnoId} nombreAlumno={nombreAlumno} />
}
