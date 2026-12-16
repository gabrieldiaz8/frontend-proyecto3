import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, apiFetch } from '../../../shared/api/client'
import { useSession } from '../../../auth/SessionContext'
import type { AuthResponse } from '../../../shared/types/api'
import { Marca } from '../../../shared/components/Marca'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DNI_REGEX = /^\d{7,8}$/

export function CrearCuentaPage() {
  const { login } = useSession()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [dni, setDni] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const validar = (): string | null => {
    if (!EMAIL_REGEX.test(email.trim())) {
      return 'Ingresá un correo electrónico válido.'
    }
    if (password.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres.'
    }
    if (!DNI_REGEX.test(dni.trim())) {
      return 'El DNI debe tener 7 u 8 dígitos numéricos.'
    }
    return null
  }

  const manejarEnvio = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    setError(null)

    const errorLocal = validar()
    if (errorLocal !== null) {
      setError(errorLocal)
      return
    }

    setCargando(true)

    try {
      const respuesta = await apiFetch<AuthResponse>('/cuentas', {
        method: 'POST',
        body: {
          email: email.trim(),
          password,
          dni: dni.trim(),
        },
      })

      login(respuesta)
      navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('No se pudo crear la cuenta. Intentá de nuevo.')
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
        <h1>Crear cuenta</h1>
        <p className="texto-secundario">
          Creá tu cuenta de alumno con el DNI que te dio tu entrenador.
        </p>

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
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={cargando}
            />
            <span className="ayuda">Mínimo 8 caracteres.</span>
          </div>

          <div className="campo">
            <label htmlFor="dni">DNI</label>
            <input
              id="dni"
              name="dni"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              required
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              disabled={cargando}
            />
            <span className="ayuda">7 u 8 dígitos, sin puntos.</span>
          </div>

          {error !== null && (
            <p className="mensaje-error" role="alert">
              {error}
            </p>
          )}

          <div className="acciones">
            <button type="submit" className="boton" disabled={cargando}>
              {cargando ? 'Creando cuenta...' : 'Crear cuenta'}
            </button>
          </div>
        </form>

        <p className="texto-secundario">
          ¿Ya tenés cuenta? <Link to="/ingresar">Ingresá</Link>
        </p>
      </div>
    </main>
  )
}
