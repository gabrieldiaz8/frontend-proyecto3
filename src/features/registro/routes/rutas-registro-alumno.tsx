import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ErrorMessage } from '../../../shared/components/AsyncStates'
import { MiRutinaPage } from '../../seguimiento/pages/MiRutinaPage'
import { leerParametrosRegistro, rutaRegistroEntrenamiento } from '../pages/registro-entrenamiento/parametros-registro'
import { RegistroEntrenamientoPage } from '../pages/registro-entrenamiento/RegistroEntrenamientoPage'

export function RutaMiRutina() {
  const navegar = useNavigate()

  return (
    <MiRutinaPage
      onCargarDatos={(diaId, fecha) => navegar(rutaRegistroEntrenamiento(diaId, fecha))}
    />
  )
}

export function RutaRegistroEntrenamiento() {
  const { diaId } = useParams()
  const [consulta] = useSearchParams()
  const parametros = leerParametrosRegistro(diaId, consulta.get('fecha'))

  if (parametros === null) {
    return <ErrorMessage message="Revisá el día de entrenamiento y la fecha." />
  }

  return <RegistroEntrenamientoPage {...parametros} />
}
