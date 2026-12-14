import { BuscadorEjercicios } from '../components/BuscadorEjercicios'

export function EjerciciosPage() {
  return (
    <>
      <h1>Ejercicios</h1>

      <BuscadorEjercicios
        renderEjercicio={(ejercicio) => (
          <div className="tarjeta">
            <span className="tarjeta-enlace-titulo">
              {ejercicio.nombre}
            </span>
            <p className="tarjeta-enlace-detalle">
              {ejercicio.grupo_muscular}
            </p>
          </div>
        )}
      />
    </>
  )
}
