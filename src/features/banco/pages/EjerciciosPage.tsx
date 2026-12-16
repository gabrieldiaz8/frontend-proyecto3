import { BuscadorEjercicios } from '../components/BuscadorEjercicios'
import './EjerciciosPage.css'

export function EjerciciosPage() {
  return (
    <div className="ejercicios-pagina">
      <h1>Ejercicios</h1>
      <p className="ejercicios-bajada">Banco de ejercicios para armar las rutinas.</p>

      <BuscadorEjercicios
        renderEjercicio={(ejercicio) => (
          <div className="tarjeta ejercicio-tarjeta">
            <span className="tarjeta-enlace-titulo">
              {ejercicio.nombre}
            </span>
            <p className="tarjeta-enlace-detalle ejercicio-grupo">
              {ejercicio.grupo_muscular}
            </p>
          </div>
        )}
      />
    </div>
  )
}
