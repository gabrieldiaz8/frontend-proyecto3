import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RutinasPage } from './RutinasPage'

const borrador = {
  id: 12,
  nombre: 'Fuerza inicial',
  situacion: 'BORRADOR' as const,
  fecha_inicio: null,
  fecha_fin: null,
}

const futura = {
  id: 12,
  nombre: 'Fuerza futura',
  situacion: 'FUTURA' as const,
  fecha_inicio: '2026-12-20',
  fecha_fin: '2027-01-16',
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

const prepararRespuestasPublicacion = (respuestaPublicacion = respuesta(200, futura)) => {
  fetchMock
    .mockResolvedValueOnce(respuesta(200, [borrador]))
    .mockResolvedValueOnce(respuesta(200, { fecha_inicio: '2026-12-20' }))
    .mockResolvedValueOnce(respuesta(200, { duracion_semanas: 4 }))
    .mockResolvedValueOnce(respuestaPublicacion)
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('US-09: publicar rutina desde la lista', () => {
  it('muestra la propuesta y el fin calculado, y acepta la fecha propuesta sin fijarla', async () => {
    const usuario = userEvent.setup()
    prepararRespuestasPublicacion()
    montarPagina()

    await usuario.click(
      await screen.findByRole('button', { name: 'Publicar rutina Fuerza inicial' }),
    )

    const dialogo = await screen.findByRole('dialog', { name: 'Publicar rutina' })
    expect(await within(dialogo).findByLabelText('Fecha de inicio')).toHaveValue(
      '2026-12-20',
    )
    expect(dialogo).toHaveTextContent('Fecha de fin: 16/01/2027')

    await usuario.click(
      within(dialogo).getByRole('button', { name: 'Confirmar publicación' }),
    )

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/rutinas/12/publicar',
        expect.objectContaining({ method: 'POST', body: '{}' }),
      ),
    )
    expect(await screen.findByText('Futura')).toBeVisible()
    expect(screen.getByText('20/12/2026 al 16/01/2027')).toBeVisible()
  })

  it('envía una fecha elegida manualmente', async () => {
    const usuario = userEvent.setup()
    prepararRespuestasPublicacion(
      respuesta(200, {
        ...futura,
        fecha_inicio: '2026-12-22',
        fecha_fin: '2027-01-18',
      }),
    )
    montarPagina()

    await usuario.click(
      await screen.findByRole('button', { name: 'Publicar rutina Fuerza inicial' }),
    )
    const dialogo = await screen.findByRole('dialog', { name: 'Publicar rutina' })
    fireEvent.change(within(dialogo).getByLabelText('Fecha de inicio'), {
      target: { value: '2026-12-22' },
    })
    expect(dialogo).toHaveTextContent('Fecha de fin: 18/01/2027')

    await usuario.click(
      within(dialogo).getByRole('button', { name: 'Confirmar publicación' }),
    )

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/rutinas/12/publicar',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ fecha_inicio: '2026-12-22' }),
        }),
      ),
    )
  })

  it('muestra el mensaje de rechazo del backend y mantiene el borrador', async () => {
    const usuario = userEvent.setup()
    prepararRespuestasPublicacion(
      respuesta(422, { error: 'No se puede publicar una rutina sin ejercicios.' }),
    )
    montarPagina()

    await usuario.click(
      await screen.findByRole('button', { name: 'Publicar rutina Fuerza inicial' }),
    )
    const dialogo = await screen.findByRole('dialog', { name: 'Publicar rutina' })
    await usuario.click(
      within(dialogo).getByRole('button', { name: 'Confirmar publicación' }),
    )

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
      'No se puede publicar una rutina sin ejercicios.',
    )
    expect(screen.getByText('Borrador')).toBeVisible()
  })
})
