import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ErrorMessage } from '../components/AsyncStates'
import { MiRutinaPage } from './MiRutinaPage'
import { leerParametrosRegistro, rutaRegistroEntrenamiento } from './parametros-registro'
import { RegistroEntrenamientoPage } from './RegistroEntrenamientoPage'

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
