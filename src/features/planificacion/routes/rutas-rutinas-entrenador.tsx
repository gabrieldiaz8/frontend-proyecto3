import { Link, useLocation, useParams } from 'react-router-dom'
import { EditorRutinaPage } from '../pages/editor-rutina/EditorRutinaPage'
import { NuevaRutinaPage } from '../pages/NuevaRutinaPage'
import { leerId, leerNombreAlumno } from '../../../shared/routes/parametros-ruta'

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

export function RutaEditorRutina() {
  const { id, rutinaId } = useParams()
  const { state } = useLocation()
  const alumnoId = leerId(id)
  const idRutina = leerId(rutinaId)
  const nombreAlumno = leerNombreAlumno(state)

  if (alumnoId === null) {
    return (
      <>
        <h1 role="alert">El identificador del alumno no es válido.</h1>
        <Link to="/alumnos">Volver a mis alumnos</Link>
      </>
    )
  }

  if (idRutina === null) {
    return (
      <>
        <h1 role="alert">El identificador de la rutina no es válido.</h1>
        <Link to={`/alumnos/${alumnoId}/rutinas`} state={{ nombreAlumno }}>
          Volver a las rutinas
        </Link>
      </>
    )
  }

  // La key descarta los datos de otra rutina mientras carga la nueva.
  return (
    <EditorRutinaPage
      key={`${alumnoId}-${idRutina}`}
      alumnoId={alumnoId}
      rutinaId={idRutina}
      nombreAlumno={nombreAlumno}
    />
  )
}
