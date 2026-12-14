import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RutinasPage } from './RutinasPage'

const rutinaBorrador = {
  id: 12,
  nombre: 'Fuerza inicial',
  situacion: 'BORRADOR' as const,
  fecha_inicio: null,
  fecha_fin: null,
}

const rutinaPublicada = {
  id: 13,
  nombre: 'Fuerza publicada',
  situacion: 'VIGENTE' as const,
  fecha_inicio: '2026-12-12',
  fecha_fin: '2027-01-08',
}

const respuesta = (status: number, cuerpo?: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(cuerpo),
    text: vi.fn().mockResolvedValue(cuerpo === undefined ? '' : JSON.stringify(cuerpo)),
  }) as unknown as Response

let fetchMock: ReturnType<typeof vi.fn>

function montarPagina() {
  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: '/alumnos/7/rutinas',
          state: { nombreAlumno: 'Ana Pérez' },
        },
      ]}
    >
      <Routes>
        <Route path="/alumnos/:id/rutinas" element={<RutinasPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('US-23: eliminar borrador desde la lista de rutinas', () => {
  it('muestra la acción solo en borradores y conserva el enlace Nueva rutina', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(200, [rutinaBorrador, rutinaPublicada]))
    montarPagina()

    const textoBorrador = await screen.findByText('Fuerza inicial')
    const textoPublicada = screen.getByText('Fuerza publicada')
    const borrador = textoBorrador.closest('li')
    const publicada = textoPublicada.closest('li')

    expect(borrador).not.toBeNull()
    expect(publicada).not.toBeNull()

    expect(
      within(borrador!).getByRole('button', {
        name: 'Eliminar rutina Fuerza inicial',
      }),
    ).toBeVisible()
    expect(
      within(publicada!).queryByRole('button', { name: /eliminar/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Nueva rutina' }),
    ).toHaveAttribute('href', '/alumnos/7/rutinas/nueva')
  })

  it('muestra confirmación irreversible y no envía DELETE al cancelar', async () => {
    const usuario = userEvent.setup()
    fetchMock.mockResolvedValueOnce(respuesta(200, [rutinaBorrador]))
    montarPagina()

    await usuario.click(
      await screen.findByRole('button', {
        name: 'Eliminar rutina Fuerza inicial',
      }),
    )

    expect(screen.getByRole('dialog')).toHaveTextContent(
      '¿Querés eliminar «Fuerza inicial»? Esta acción es definitiva y no se puede deshacer.',
    )
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Fuerza inicial')).toBeInTheDocument()
  })

  it('encierra el foco y lo devuelve al botón al cancelar con Escape', async () => {
    const usuario = userEvent.setup()
    fetchMock.mockResolvedValueOnce(respuesta(200, [rutinaBorrador]))
    montarPagina()

    const abrir = await screen.findByRole('button', { name: 'Eliminar rutina Fuerza inicial' })
    await usuario.click(abrir)

    const dialogo = within(screen.getByRole('dialog'))
    const cancelar = dialogo.getByRole('button', { name: 'Cancelar' })
    const confirmar = dialogo.getByRole('button', { name: 'Sí, eliminar rutina' })
    expect(cancelar).toHaveFocus()
    await usuario.tab({ shift: true })
    expect(confirmar).toHaveFocus()
    await usuario.tab()
    expect(cancelar).toHaveFocus()

    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(abrir).toHaveFocus()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('deshabilita el botón mientras elimina y quita la rutina al recibir 204', async () => {
    const usuario = userEvent.setup()
    let resolver!: (value: Response) => void
    const borrado = new Promise<Response>((resolve) => {
      resolver = resolve
    })
    fetchMock
      .mockResolvedValueOnce(respuesta(200, [rutinaBorrador]))
      .mockReturnValueOnce(borrado)
    montarPagina()

    await usuario.click(
      await screen.findByRole('button', { name: 'Eliminar rutina Fuerza inicial' }),
    )
    await usuario.click(screen.getByRole('button', { name: 'Sí, eliminar rutina' }))

    const boton = screen.getByRole('button', { name: 'Eliminando…' })
    expect(boton).toBeDisabled()
    expect(boton).toHaveTextContent('Eliminando…')
    await usuario.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toHaveFocus()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/rutinas/12',
      expect.objectContaining({ method: 'DELETE' }),
    )

    await act(async () => resolver(respuesta(204)))

    await waitFor(() =>
      expect(screen.queryByText('Fuerza inicial')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Este alumno todavía no tiene rutinas.')).toBeVisible()
  })

  it.each([
    [403, 'No tenés permiso para eliminar esta rutina.'],
    [422, 'Solo se puede eliminar una rutina en borrador.'],
  ])('muestra el mensaje textual del backend para HTTP %i', async (status, mensaje) => {
    const usuario = userEvent.setup()
    fetchMock
      .mockResolvedValueOnce(respuesta(200, [rutinaBorrador]))
      .mockResolvedValueOnce(respuesta(status, { error: mensaje }))
    montarPagina()

    await usuario.click(
      await screen.findByRole('button', {
        name: 'Eliminar rutina Fuerza inicial',
      }),
    )
    await usuario.click(screen.getByRole('button', { name: 'Sí, eliminar rutina' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
    expect(screen.getByText('Fuerza inicial')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sí, eliminar rutina' }),
    ).toBeEnabled()
  })
})
