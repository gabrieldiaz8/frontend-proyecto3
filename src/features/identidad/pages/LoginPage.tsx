import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, apiFetch } from '../../../shared/api/client'
import { useSession } from '../../../auth/SessionContext'
import type { AuthResponse } from '../../../shared/types/api'
import { Marca } from '../../../shared/components/Marca'

export function LoginPage() {
  const { login } = useSession()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const manejarEnvio = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    setError(null)
    setCargando(true)

    try {
      const respuesta = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
      })

      login(respuesta)
      navigate(respuesta.rol === 'ENTRENADOR' ? '/alumnos' : '/', {
        replace: true,
      })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('No se pudo iniciar sesión. Intentá de nuevo.')
      }
    } finally {
      setCargando(false)
    }
  }

  return (
    <main className="pagina-estrecha acceso">
      <div className="acceso-marca">
        <Marca />
        <p>Planificá, entrená y seguí tu progreso.</p>
      </div>
      <div className="tarjeta">
        <h1>Ingresar</h1>
        <p className="texto-secundario">Ingresá con tu correo y contraseña.</p>

        <form className="formulario" onSubmit={manejarEnvio} noValidate>
          <div className="campo">
            <label htmlFor="email">Correo electrónico</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={cargando}
            />
          </div>

          <div className="campo">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={cargando}
            />
          </div>

          {error !== null && (
            <p className="mensaje-error" role="alert">
              {error}
            </p>
          )}

          <div className="acciones">
            <button type="submit" className="boton" disabled={cargando}>
              {cargando ? 'Ingresando...' : 'Ingresar'}
            </button>
          </div>
        </form>

        <p className="texto-secundario">
          ¿Sos alumno y no tenés cuenta? <Link to="/crear-cuenta">Creá tu cuenta</Link>
        </p>
      </div>
    </main>
  )
}
