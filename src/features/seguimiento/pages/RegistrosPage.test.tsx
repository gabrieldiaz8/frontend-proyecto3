import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { listarRegistros } from '../api/registros'
import type { RegistroListadoResponse } from '../../../shared/types/api'
import { RegistrosPage } from './RegistrosPage'

vi.mock('../api/registros', () => ({ listarRegistros: vi.fn() }))

const listar = vi.mocked(listarRegistros)
const destinoDetalle = (id: number) => `/detalle-de-prueba/${id}`
const registros: RegistroListadoResponse[] = [
  { id: 82, fecha: '2026-12-04', dia_nombre: 'Tren inferior', rutina_nombre: 'Hipertrofia' },
  { id: 80, fecha: '2026-12-04', dia_nombre: null, rutina_nombre: null },
  { id: 95, fecha: '2025-11-09', dia_nombre: 'Tren superior', rutina_nombre: 'Fuerza' },
]

function historial(alumnoId?: number, nombreAlumno?: string) {
  return (
    <MemoryRouter>
      <RegistrosPage
        alumnoId={alumnoId}
        nombreAlumno={nombreAlumno}
        destinoDetalle={destinoDetalle}
      />
    </MemoryRouter>
  )
}

function respuestaPendiente() {
  let resolver!: (registros: RegistroListadoResponse[]) => void
  const promesa = new Promise<RegistroListadoResponse[]>((resolve) => {
    resolver = resolve
  })

  return { promesa, entregar: (datos: RegistroListadoResponse[]) => act(async () => resolver(datos)) }
}

beforeEach(() => {
  listar.mockReset()
})

describe('RegistrosPage', () => {
  it('carga el historial propio y conserva fechas, empates, rutinas y enlaces', async () => {
    const respuesta = respuestaPendiente()
    listar.mockReturnValueOnce(respuesta.promesa)
    render(historial())

    expect(listar.mock.calls).toEqual([[]])
    expect(screen.getByRole('heading', { name: 'Mis registros' })).toBeVisible()
    expect(screen.getByRole('status')).toBeVisible()

    await respuesta.entregar(registros)

    const lista = within(screen.getByRole('list', { name: 'Historial de entrenamiento' }))
    const enlaces = lista.getAllByRole('link')
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual([
      '/detalle-de-prueba/82',
      '/detalle-de-prueba/80',
      '/detalle-de-prueba/95',
    ])
    expect(within(enlaces[0]).getByText('04/12/2026')).toHaveAttribute('datetime', '2026-12-04')
    expect(within(enlaces[0]).getByText('Tren inferior')).toBeVisible()
    expect(within(enlaces[0]).getByText('Hipertrofia')).toBeVisible()
    expect(within(enlaces[1]).getByText('04/12/2026')).toBeVisible()
    expect(within(enlaces[1]).getByText('Día de entrenamiento no disponible')).toBeVisible()
    expect(within(enlaces[1]).getByText('Rutina no disponible')).toBeVisible()
    expect(within(enlaces[2]).getByText('09/11/2025')).toBeVisible()
    expect(within(enlaces[2]).getByText('Fuerza')).toBeVisible()
  })

  it('consulta el alumno indicado y muestra su nombre y el historial vacío', async () => {
    listar.mockResolvedValueOnce([])
    render(historial(15, 'Luis Gómez'))

    expect(listar.mock.calls).toEqual([[15]])
    expect(screen.getByRole('heading', { name: 'Registros del alumno' })).toBeVisible()
    expect(screen.getByText('Luis Gómez')).toBeVisible()
    expect(await screen.findByText('El alumno todavía no tiene registros.')).toBeVisible()
  })

  it('muestra el error HTTP y permite reintentar el mismo historial', async () => {
    const user = userEvent.setup()
    const respuesta = respuestaPendiente()
    listar.mockRejectedValueOnce(new ApiError(403, 'No tenés acceso a este alumno.'))
    listar.mockReturnValueOnce(respuesta.promesa)
    render(historial(15))

    expect(await screen.findByRole('alert')).toHaveTextContent('No tenés acceso a este alumno.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeVisible()

    await respuesta.entregar([registros[0]])

    expect(screen.getByRole('link', { name: /Tren inferior/ })).toBeVisible()
    expect(listar.mock.calls).toEqual([[15], [15]])
  })

  it('limpia los registros al cambiar de alumno e ignora una respuesta tardía', async () => {
    const anterior = respuestaPendiente()
    const vigente = respuestaPendiente()
    listar.mockResolvedValueOnce([registros[0]])
    listar.mockReturnValueOnce(anterior.promesa).mockReturnValueOnce(vigente.promesa)
    const { rerender } = render(historial(15))
    expect(await screen.findByText('Tren inferior')).toBeVisible()

    rerender(historial(16))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeVisible()
    rerender(historial(17))

    await vigente.entregar([registros[2]])
    await anterior.entregar([registros[1]])

    expect(screen.getByRole('link', { name: /Tren superior/ })).toBeVisible()
    expect(screen.queryByText('Rutina no disponible')).not.toBeInTheDocument()
    expect(listar.mock.calls).toEqual([[15], [16], [17]])
  })

  it('limpia el error al pasar al historial propio', async () => {
    const vigente = respuestaPendiente()
    listar.mockRejectedValueOnce(new ApiError(403, 'No tenés acceso a este alumno.'))
    listar.mockReturnValueOnce(vigente.promesa)
    const { rerender } = render(historial(15))
    expect(await screen.findByRole('alert')).toBeVisible()

    rerender(historial())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeVisible()

    await vigente.entregar([])
    expect(screen.getByText('Todavía no tenés registros.')).toBeVisible()
    expect(listar.mock.calls).toEqual([[15], []])
  })
})
