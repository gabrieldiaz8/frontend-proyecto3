import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../../../shared/api/client'
import { crearRutina } from '../api/rutinas'
import './NuevaRutinaPage.css'

interface NuevaRutinaPageProps {
  alumnoId: number
  nombreAlumno?: string
}

type Envio =
  | { estado: 'editando' }
  | { estado: 'enviando' }
  | { estado: 'error'; mensaje: string }

// Solo sugerencias de la pantalla: la API acepta cualquier duración válida (US-05, criterio 2).
const DURACIONES_SUGERIDAS = [4, 8, 12]

export function NuevaRutinaPage({ alumnoId, nombreAlumno }: NuevaRutinaPageProps) {
  const navigate = useNavigate()
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [duracion, setDuracion] = useState('')
  const [envio, setEnvio] = useState<Envio>({ estado: 'editando' })
  const enviando = useRef(false)

  const rutinas = `/alumnos/${alumnoId}/rutinas`
  const bloqueado = envio.estado === 'enviando'

  const manejarEnvio = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (enviando.current) return
    enviando.current = true
    setEnvio({ estado: 'enviando' })

    // Las reglas (nombre, longitudes, 1 a 52 semanas) las valida el back (Convenciones §8).
    try {
      await crearRutina({
        alumno_id: alumnoId,
        nombre,
        ...(descripcion.trim() === '' ? {} : { descripcion }),
        duracion_semanas: Number(duracion),
      })
      navigate(rutinas, { state: { nombreAlumno } })
    } catch (error) {
      setEnvio({
        estado: 'error',
        mensaje: error instanceof ApiError ? error.message : 'No se pudo crear la rutina. Intentá de nuevo.',
      })
    } finally {
      enviando.current = false
    }
  }

  return (
    <div className="nueva-rutina">
      <div className="acciones">
        <Link to={rutinas} state={{ nombreAlumno }} className="boton-secundario nueva-rutina-volver">
          Volver a las rutinas
        </Link>
      </div>

      <header>
        <h1>Nueva rutina</h1>
        {nombreAlumno && <p className="nueva-rutina-alumno">Para {nombreAlumno}</p>}
      </header>

      <form className="formulario tarjeta" onSubmit={manejarEnvio} noValidate>
        <p className="texto-secundario">Se guarda como borrador y tu alumno no la ve.</p>

        <div className="campo">
          <label htmlFor="rutina-nombre">Nombre</label>
          <input
            id="rutina-nombre"
            type="text"
            autoComplete="off"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            disabled={bloqueado}
          />
        </div>

        <div className="campo">
          <label htmlFor="rutina-descripcion">Descripción (opcional)</label>
          <textarea
            id="rutina-descripcion"
            rows={3}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            disabled={bloqueado}
          />
        </div>

        <div className="campo">
          <label htmlFor="rutina-duracion">Duración en semanas</label>
          <div className="nueva-rutina-sugerencias" role="group" aria-label="Duraciones sugeridas">
            {DURACIONES_SUGERIDAS.map((semanas) => {
              const elegida = duracion === String(semanas)
              return (
                <button
                  key={semanas}
                  type="button"
                  className={elegida ? 'boton' : 'boton-secundario'}
                  aria-pressed={elegida}
                  onClick={() => setDuracion(String(semanas))}
                  disabled={bloqueado}
                >
                  {semanas} semanas
                </button>
              )
            })}
          </div>
          <input
            id="rutina-duracion"
            type="number"
            inputMode="numeric"
            value={duracion}
            onChange={(e) => setDuracion(e.target.value)}
            disabled={bloqueado}
          />
          <span className="ayuda">Elegí una sugerencia o escribí otra cantidad.</span>
        </div>

        {envio.estado === 'error' && (
          <p className="mensaje-error" role="alert">
            {envio.mensaje}
          </p>
        )}

        <div className="acciones">
          <button type="submit" className="boton" disabled={bloqueado}>
            {bloqueado ? 'Guardando...' : 'Guardar borrador'}
          </button>
        </div>
      </form>
    </div>
  )
}
