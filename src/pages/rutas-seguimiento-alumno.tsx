import { Link, useParams } from 'react-router-dom'
import { RegistroDetallePage } from './RegistroDetallePage'
import { RegistrosPage } from './RegistrosPage'
import { leerId } from './parametros-ruta'

const HISTORIAL = '/mis-registros'

export function RutaMisRegistros() {
  return <RegistrosPage destinoDetalle={(registroId) => `${HISTORIAL}/${registroId}`} />
}

export function RutaDetalleMiRegistro() {
  const { registroId: parametro } = useParams()
  const registroId = leerId(parametro)

  if (registroId === null) {
    return (
      <>
        <h1 role="alert">El identificador del registro no es válido.</h1>
        <Link to={HISTORIAL}>Volver al historial</Link>
      </>
    )
  }

  return <RegistroDetallePage registroId={registroId} destinoHistorial={HISTORIAL} />
}
