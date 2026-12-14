import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ApiError, apiFetch } from '../api/client'
import type { Alumno, Rutina } from '../types/api'
import { AlumnosPage } from './AlumnosPage'
import { RutinasPage } from './RutinasPage'

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>()
  return {
    ...actual,
    apiFetch: vi.fn(),
  }
})

const apiFetchMock = vi.mocked(apiFetch)

const alumnos: Alumno[] = [
  { id: 1, nombre: 'Ana', apellido: 'Pérez' },
  { id: 2, nombre: 'Luis', apellido: 'Gómez' },
]

const rutinas: Rutina[] = [
  {
    id: 10,
    nombre: 'Fuerza',
    situacion: 'VIGENTE',
    fecha_inicio: '2026-01-05',
    fecha_fin: '2026-02-05',
  },
  {
    id: 11,
    nombre: 'Movilidad',
    situacion: 'BORRADOR',
    fecha_inicio: null,
    fecha_fin: null,
  },
]

function AppDePrueba() {
  return (
    <Routes>
      <Route path="/alumnos" element={<AlumnosPage />} />
      <Route path="/alumnos/:id/rutinas" element={<RutinasPage />} />
    </Routes>
  )
}

const renderizar = (ruta: string, state?: unknown) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: ruta, state }]}>
      <AppDePrueba />
    </MemoryRouter>,
  )

beforeEach(() => {
  apiFetchMock.mockReset()
})

describe('AlumnosPage (US-02)', () => {
  it('lista los alumnos y enlaza al detalle de rutinas', async () => {
    apiFetchMock.mockResolvedValue(alumnos)

    renderizar('/alumnos')

    const enlaceAna = await screen.findByRole('link', { name: /Rutinas de Ana Pérez/ })

    expect(enlaceAna).toHaveAttribute('href', '/alumnos/1/rutinas')
    expect(screen.getByText('Luis Gómez')).toBeInTheDocument()
    expect(apiFetchMock).toHaveBeenCalledWith('/alumnos')
  })

  it('muestra el estado vacío cuando no hay alumnos', async () => {
    apiFetchMock.mockResolvedValue([])

    renderizar('/alumnos')

    expect(
      await screen.findByText('Todavía no tenés alumnos.'),
    ).toBeInTheDocument()
  })

  it('muestra el error del backend y permite reintentar', async () => {
    const user = userEvent.setup()
    apiFetchMock.mockRejectedValueOnce(
      new ApiError(500, 'Error interno del servidor.'),
    )
    apiFetchMock.mockResolvedValueOnce(alumnos)

    renderizar('/alumnos')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Error interno del servidor.',
    )

    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument()
    expect(apiFetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('RutinasPage (US-03)', () => {
  it('muestra nombre, badge de situación y fechas formateadas', async () => {
    apiFetchMock.mockResolvedValue(rutinas)

    renderizar('/alumnos/1/rutinas', { nombreAlumno: 'Ana Pérez' })

    expect(
      await screen.findByRole('heading', { name: 'Rutinas de Ana Pérez' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Fuerza')).toBeInTheDocument()
    expect(screen.getByText('Vigente')).toBeInTheDocument()
    expect(
      screen.getByText('05/01/2026 al 05/02/2026'),
    ).toBeInTheDocument()
    expect(apiFetchMock).toHaveBeenCalledWith('/alumnos/1/rutinas')
  })

  it('muestra “Sin fechas” para un borrador sin fechas', async () => {
    apiFetchMock.mockResolvedValue([rutinas[1]])

    renderizar('/alumnos/1/rutinas', { nombreAlumno: 'Ana Pérez' })

    expect(await screen.findByText('Borrador')).toBeInTheDocument()
    expect(screen.getByText('Sin fechas')).toBeInTheDocument()
  })

  it('muestra el estado vacío cuando el alumno no tiene rutinas', async () => {
    apiFetchMock.mockResolvedValue([])

    renderizar('/alumnos/1/rutinas', { nombreAlumno: 'Ana Pérez' })

    expect(
      await screen.findByText('Este alumno todavía no tiene rutinas.'),
    ).toBeInTheDocument()
  })

  it('muestra el mensaje textual del backend ante un 403', async () => {
    apiFetchMock.mockRejectedValue(
      new ApiError(403, 'No tenés acceso a este alumno.'),
    )

    renderizar('/alumnos/1/rutinas')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No tenés acceso a este alumno.',
    )
    expect(
      screen.getByRole('button', { name: 'Reintentar' }),
    ).toBeInTheDocument()
  })
})
