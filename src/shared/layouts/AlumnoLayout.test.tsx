import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { SessionProvider } from '../../auth/SessionContext'
import { getToken, getUsuario, setSession } from '../../auth/session'
import { AlumnoLayout } from './AlumnoLayout'

function IngresoDePrueba() {
  const navigate = useNavigate()

  return (
    <>
      <h1>Ingreso</h1>
      <button type="button" onClick={() => navigate(-1)}>
        Volver
      </button>
    </>
  )
}

function renderizar(ruta: string) {
  setSession({
    token: 'token-alumno',
    rol: 'ALUMNO',
    usuario: { id: 2, nombre: 'Luis', apellido: 'Gómez' },
  })

  return render(
    <MemoryRouter initialEntries={['/anterior', ruta]}>
      <SessionProvider>
        <Routes>
          <Route path="/anterior" element={<h1>Página anterior</h1>} />
          <Route path="/ingresar" element={<IngresoDePrueba />} />
          <Route element={<AlumnoLayout />}>
            <Route path="/mi-rutina" element={<h1>Rutina vigente</h1>} />
            <Route path="/mis-registros/:registroId" element={<h1>Detalle del registro</h1>} />
            <Route path="/mi-progresion" element={<h1>Progreso del alumno</h1>} />
          </Route>
        </Routes>
      </SessionProvider>
    </MemoryRouter>,
  )
}

describe('AlumnoLayout', () => {
  it('muestra la sesión, los destinos y el contenido de la ruta activa', () => {
    renderizar('/mi-rutina')

    expect(within(screen.getByRole('banner')).getByText('Luis Gómez')).toBeVisible()

    const navegacion = within(screen.getByRole('navigation', { name: 'Principal' }))
    const rutina = navegacion.getByRole('link', { name: 'Mi rutina' })
    const registros = navegacion.getByRole('link', { name: 'Mis registros' })
    const progresion = navegacion.getByRole('link', { name: 'Progresión' })

    expect(navegacion.getAllByRole('link')).toHaveLength(3)
    expect(rutina).toHaveAttribute('href', '/mi-rutina')
    expect(registros).toHaveAttribute('href', '/mis-registros')
    expect(progresion).toHaveAttribute('href', '/mi-progresion')
    expect(rutina).toHaveAttribute('aria-current', 'page')
    expect(registros).not.toHaveAttribute('aria-current')
    expect(progresion).not.toHaveAttribute('aria-current')
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Rutina vigente' })).toBeVisible()
  })

  it('mantiene activa la sección en un detalle y permite navegar con teclado', async () => {
    const user = userEvent.setup()
    renderizar('/mis-registros/42')

    expect(screen.getByRole('link', { name: 'Mis registros' })).toHaveAttribute('aria-current', 'page')
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Detalle del registro' })).toBeVisible()

    await user.tab()
    expect(screen.getByRole('button', { name: 'Salir' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('link', { name: 'Mi rutina' })).toHaveFocus()
    await user.tab()
    await user.tab()
    const progresion = screen.getByRole('link', { name: 'Progresión' })
    expect(progresion).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(progresion).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { name: 'Progreso del alumno' })).toBeVisible()
  })

  it('cierra la sesión y reemplaza la ruta activa por el ingreso', async () => {
    const user = userEvent.setup()
    renderizar('/mi-rutina')

    await user.click(screen.getByRole('button', { name: 'Salir' }))

    expect(await screen.findByRole('heading', { name: 'Ingreso' })).toBeVisible()
    expect(getToken()).toBeNull()
    expect(getUsuario()).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Volver' }))
    expect(await screen.findByRole('heading', { name: 'Página anterior' })).toBeVisible()
  })
})
