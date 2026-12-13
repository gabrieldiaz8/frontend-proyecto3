import { Link, useLocation, useParams } from 'react-router-dom'
import { NuevaRutinaPage } from './NuevaRutinaPage'

// Copia de leerId de rutas-seguimiento-entrenador.tsx, que no lo exporta (DT-US05-F-03).
function leerId(valor: string | undefined): number | null {
  if (!valor || /[^0-9]/.test(valor)) return null
  const id = Number(valor)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function useNombreAlumno(): string | undefined {
  const { state } = useLocation()
  const contexto: unknown = state
  if (contexto && typeof contexto === 'object' && 'nombreAlumno' in contexto) {
    const { nombreAlumno } = contexto
    if (typeof nombreAlumno === 'string') return nombreAlumno
  }
}

export function RutaNuevaRutina() {
  const { id } = useParams()
  const alumnoId = leerId(id)
  const nombreAlumno = useNombreAlumno()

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
