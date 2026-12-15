import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ApiError, apiFetch } from '../../../shared/api/client'
import { RequireRole } from '../../../auth/RequireRole'
import { SessionProvider } from '../../../auth/SessionContext'
import { getToken, setSession } from '../../../auth/session'
import type { AuthResponse } from '../../../shared/types/api'
import { CrearCuentaPage } from './CrearCuentaPage'
import { LoginPage } from './LoginPage'

vi.mock('../../../shared/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../shared/api/client')>()
  return {
    ...actual,
    apiFetch: vi.fn(),
  }
})

const apiFetchMock = vi.mocked(apiFetch)

const usuarioEntrenador = { id: 1, nombre: 'Ana', apellido: 'Pérez' }
const usuarioAlumno = { id: 2, nombre: 'Luis', apellido: 'Gómez' }

const respuestaLogin: AuthResponse = {
  token: 'token-entrenador',
  rol: 'ENTRENADOR',
  usuario: usuarioEntrenador,
}

const respuestaCuenta: AuthResponse = {
  token: 'token-alumno',
  rol: 'ALUMNO',
  usuario: usuarioAlumno,
}

function AppDePrueba() {
  return (
    <Routes>
      <Route path="/ingresar" element={<LoginPage />} />
      <Route path="/crear-cuenta" element={<CrearCuentaPage />} />
      <Route path="/alumnos" element={<p>alumnos-ok</p>} />
      <Route path="/" element={<p>inicio-ok</p>} />
      <Route
        path="/protegida"
        element={
          <RequireRole roles={['ENTRENADOR']}>
            <p>protegida-ok</p>
          </RequireRole>
        }
      />
    </Routes>
  )
}

const renderizar = (ruta: string) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <SessionProvider>
        <AppDePrueba />
      </SessionProvider>
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  apiFetchMock.mockReset()
})

describe('LoginPage (US-01)', () => {
  it('guarda el token y navega a /alumnos al ingresar como ENTRENADOR', async () => {
    const user = userEvent.setup()
    apiFetchMock.mockResolvedValue(respuestaLogin)

    renderizar('/ingresar')

    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@test.com')
    await user.type(screen.getByLabelText('Contraseña'), 'secreta123')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByText('alumnos-ok')).toBeInTheDocument()
    expect(getToken()).toBe('token-entrenador')
    expect(apiFetchMock).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'ana@test.com', password: 'secreta123' },
    })
  })

  it('muestra el mensaje textual del backend ante credenciales inválidas', async () => {
    const user = userEvent.setup()
    apiFetchMock.mockRejectedValue(
      new ApiError(401, 'Credenciales inválidas.'),
    )

    renderizar('/ingresar')

    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@test.com')
    await user.type(screen.getByLabelText('Contraseña'), 'incorrecta')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Credenciales inválidas.',
    )
    expect(getToken()).toBeNull()
  })
})

describe('CrearCuentaPage (US-24)', () => {
  it('valida localmente y no llama al backend si el email es inválido', async () => {
    const user = userEvent.setup()

    renderizar('/crear-cuenta')

    await user.type(screen.getByLabelText('Correo electrónico'), 'no-es-email')
    await user.type(screen.getByLabelText('Contraseña'), 'secreta123')
    await user.type(screen.getByLabelText('DNI'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ingresá un correo electrónico válido.',
    )
    expect(apiFetchMock).not.toHaveBeenCalled()
  })

  it('crea la cuenta, guarda la sesión y navega al inicio', async () => {
    const user = userEvent.setup()
    apiFetchMock.mockResolvedValue(respuestaCuenta)

    renderizar('/crear-cuenta')

    await user.type(screen.getByLabelText('Correo electrónico'), 'luis@test.com')
    await user.type(screen.getByLabelText('Contraseña'), 'secreta123')
    await user.type(screen.getByLabelText('DNI'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(await screen.findByText('inicio-ok')).toBeInTheDocument()
    expect(getToken()).toBe('token-alumno')
    expect(apiFetchMock).toHaveBeenCalledWith('/cuentas', {
      method: 'POST',
      body: { email: 'luis@test.com', password: 'secreta123', dni: '12345678' },
    })
  })
})

describe('RequireRole', () => {
  it('sin token redirige a /ingresar', () => {
    renderizar('/protegida')

    expect(
      screen.getByRole('heading', { name: 'Ingresar' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('protegida-ok')).not.toBeInTheDocument()
  })

  it('con rol ALUMNO muestra el mensaje de no acceso', () => {
    setSession({
      token: 'token-alumno',
      rol: 'ALUMNO',
      usuario: usuarioAlumno,
    })

    renderizar('/protegida')

    expect(
      screen.getByText('No tenés acceso a esta sección.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salir' })).toBeInTheDocument()
    expect(screen.queryByText('protegida-ok')).not.toBeInTheDocument()
  })

  it('con rol ENTRENADOR accede al contenido', () => {
    setSession({
      token: 'token-entrenador',
      rol: 'ENTRENADOR',
      usuario: usuarioEntrenador,
    })

    renderizar('/protegida')

    expect(screen.getByText('protegida-ok')).toBeInTheDocument()
  })
})
