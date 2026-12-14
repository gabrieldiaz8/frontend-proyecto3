import { Link, useLocation, useParams } from 'react-router-dom'
import { ProgresionPage } from '../pages/ProgresionPage'
import { RegistroDetallePage } from '../pages/RegistroDetallePage'
import { RegistrosPage } from '../pages/RegistrosPage'
import { leerId, leerNombreAlumno } from '../../../shared/routes/parametros-ruta'

function IdentificadorInvalido({ historial }: { historial?: string }) {
  return (
    <>
      <h1 role="alert">{historial ? 'El identificador del registro no es válido.' : 'El identificador del alumno no es válido.'}</h1>
      {historial ? <Link to={historial}>Volver al historial</Link> : <Link to="/alumnos">Volver a mis alumnos</Link>}
    </>
  )
}

export function RutaRegistrosAlumno() {
  const { id } = useParams()
  const { state } = useLocation()
  const alumnoId = leerId(id)
  const nombreAlumno = leerNombreAlumno(state)
  if (alumnoId === null) return <IdentificadorInvalido />

  return (
    <RegistrosPage
      alumnoId={alumnoId}
      nombreAlumno={nombreAlumno}
      destinoDetalle={(registroId) => `/alumnos/${alumnoId}/registros/${registroId}`}
    />
  )
}

export function RutaDetalleRegistroAlumno() {
  const { id, registroId: parametroRegistro } = useParams()
  const alumnoId = leerId(id)
  const registroId = leerId(parametroRegistro)
  if (alumnoId === null) return <IdentificadorInvalido />

  const historial = `/alumnos/${alumnoId}/registros`
  if (registroId === null) return <IdentificadorInvalido historial={historial} />

  return <RegistroDetallePage registroId={registroId} destinoHistorial={historial} />
}

export function RutaProgresionAlumno() {
  const { id } = useParams()
  const { state } = useLocation()
  const alumnoId = leerId(id)
  const nombreAlumno = leerNombreAlumno(state)
  if (alumnoId === null) return <IdentificadorInvalido />

  return <ProgresionPage alumnoId={alumnoId} nombreAlumno={nombreAlumno} />
}
