import { Link, useLocation, useParams } from 'react-router-dom'
import { ProgresionPage } from './ProgresionPage'
import { RegistroDetallePage } from './RegistroDetallePage'
import { RegistrosPage } from './RegistrosPage'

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
  const alumnoId = leerId(id)
  const nombreAlumno = useNombreAlumno()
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
  const alumnoId = leerId(id)
  const nombreAlumno = useNombreAlumno()
  if (alumnoId === null) return <IdentificadorInvalido />

  return <ProgresionPage alumnoId={alumnoId} nombreAlumno={nombreAlumno} />
}
