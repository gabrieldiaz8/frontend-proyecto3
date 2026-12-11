import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { consultarMiRutina } from '../api/mi-rutina'
import type { MiRutinaResponse, RutinaVigenteResponse } from '../types/api'
import { MiRutinaPage } from './MiRutinaPage'

vi.mock('../api/mi-rutina', () => ({ consultarMiRutina: vi.fn() }))

const consultar = vi.mocked(consultarMiRutina)

const rutina: RutinaVigenteResponse = {
  id: 12,
  nombre: 'Fuerza y técnica',
  descripcion: 'Plan para el bloque de fuerza.',
  fecha_inicio: '2026-12-01',
  fecha_fin: '2026-12-28',
  duracion_semanas: 4,
  semana_actual: 2,
  rir: 0,
  dias: [
    {
      id: 9,
      orden: 1,
      nombre: 'Tren inferior',
      ejercicios: [
        {
          ejercicio_rutina_id: 31,
          ejercicio: { id: 8, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
          orden: 1,
          descanso_segundos: 90,
          indicaciones: 'Controlá la bajada.',
          series: [
            { numero: 1, repeticiones: 12 },
            { numero: 2, repeticiones: 10 },
            { numero: 3, repeticiones: 8 },
          ],
        },
        {
          ejercicio_rutina_id: 20,
          ejercicio: { id: 8, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
          orden: 2,
          descanso_segundos: null,
          indicaciones: null,
          series: [],
        },
      ],
    },
    { id: 5, orden: 2, nombre: 'Tren superior', ejercicios: [] },
  ],
}

function pendiente() {
  let resolver!: (datos: MiRutinaResponse) => void
  const promesa = new Promise<MiRutinaResponse>((resolve) => {
    resolver = resolve
  })

  return { promesa, entregar: (datos: MiRutinaResponse) => act(async () => resolver(datos)) }
}

beforeEach(() => {
  consultar.mockReset()
})

describe('MiRutinaPage', () => {
  it('consulta sin argumentos y muestra la rutina, sus fechas y el RIR semanal cero', async () => {
    const respuesta = pendiente()
    consultar.mockReturnValueOnce(respuesta.promesa)
    render(<MiRutinaPage />)

    expect(consultar.mock.calls).toEqual([[]])
    expect(screen.getByRole('heading', { name: 'Mi rutina' })).toBeVisible()
    expect(screen.getByRole('status')).toBeVisible()

    await respuesta.entregar({ rutina })

    expect(screen.getByRole('heading', { name: 'Fuerza y técnica' })).toBeVisible()
    expect(screen.getByText('Plan para el bloque de fuerza.')).toBeVisible()
    expect(screen.getByText('Semana 2 de 4')).toBeVisible()
    expect(screen.getByText('01/12/2026')).toHaveAttribute('datetime', '2026-12-01')
    expect(screen.getByText('28/12/2026')).toHaveAttribute('datetime', '2026-12-28')
    expect(screen.getAllByText('RIR semanal')).toHaveLength(1)
    expect(screen.getByText('0')).toBeVisible()
  })

  it('conserva el orden de días y ejercicios y permite abrir o cerrar cada día', async () => {
    const user = userEvent.setup()
    consultar.mockResolvedValueOnce({ rutina })
    const { container } = render(<MiRutinaPage />)

    await screen.findByText('Tren inferior')
    const [primero, segundo] = container.querySelectorAll('details')
    const [primerControl, segundoControl] = container.querySelectorAll('summary')
    expect(primerControl).toHaveTextContent('Tren inferior')
    expect(segundoControl).toHaveTextContent('Tren superior')
    expect(primerControl).toHaveTextContent('2 ejercicios')
    expect(segundoControl).toHaveTextContent('0 ejercicios')
    expect(primero).toHaveAttribute('open')
    expect(segundo).not.toHaveAttribute('open')

    const [sentadilla, sinSeries] = within(primero).getAllByRole('article')
    expect(within(sentadilla).getByRole('heading', { name: 'Sentadilla' })).toBeVisible()
    expect(within(sentadilla).getByText('Piernas')).toBeVisible()
    expect(within(sentadilla).getByText('Descanso: 90 s')).toBeVisible()
    expect(within(sentadilla).getByText('Controlá la bajada.')).toBeVisible()
    const series = within(sentadilla).getByRole('list', { name: 'Series planificadas' })
    const filas = within(series).getAllByRole('listitem')
    expect(filas).toHaveLength(3)
    for (const [indice, repeticiones] of [12, 10, 8].entries()) {
      expect(within(filas[indice]).getByText('Serie ' + (indice + 1))).toBeVisible()
      expect(within(filas[indice]).getByText(repeticiones + ' reps.')).toBeVisible()
    }
    expect(within(sinSeries).getByRole('heading', { name: 'Sentadilla' })).toBeVisible()
    expect(within(sinSeries).getByText('Sin series planificadas para esta semana.')).toBeVisible()
    expect(within(sinSeries).queryByText(/Descanso|Controlá/)).not.toBeInTheDocument()

    await user.tab()
    expect(primerControl).toHaveFocus()
    await user.click(segundoControl)
    expect(primero).toHaveAttribute('open')
    expect(segundo).toHaveAttribute('open')
    expect(screen.getByText('Este día de entrenamiento no tiene ejercicios.')).toBeVisible()
    await user.click(primerControl)
    expect(primero).not.toHaveAttribute('open')
    expect(segundo).toHaveAttribute('open')
  })

  it('distingue una rutina sin días y RIR no especificado de una rutina ausente', async () => {
    consultar.mockResolvedValueOnce({ rutina: { ...rutina, descripcion: null, rir: null, dias: [] } })
    render(<MiRutinaPage />)

    expect(await screen.findByText('Esta rutina no tiene días de entrenamiento.')).toBeVisible()
    expect(screen.getByText('No especificado')).toBeVisible()
    expect(screen.queryByText('Plan para el bloque de fuerza.')).not.toBeInTheDocument()
    expect(screen.queryByText('Por ahora no tenés una rutina vigente.')).not.toBeInTheDocument()
  })

  it('muestra la ausencia de rutina como estado vacío', async () => {
    consultar.mockResolvedValueOnce({ rutina: null })
    render(<MiRutinaPage />)

    expect(await screen.findByText('Por ahora no tenés una rutina vigente.')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('muestra el mensaje HTTP y permite reintentar', async () => {
    const user = userEvent.setup()
    const respuesta = pendiente()
    consultar.mockRejectedValueOnce(new ApiError(403, 'No tenés permiso.'))
    consultar.mockReturnValueOnce(respuesta.promesa)
    render(<MiRutinaPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('No tenés permiso.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(screen.getByRole('status')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await respuesta.entregar({ rutina })
    expect(screen.getByRole('heading', { name: 'Fuerza y técnica' })).toBeVisible()
    expect(consultar).toHaveBeenCalledTimes(2)
  })

  it('ignora una respuesta tardía de un efecto que ya se limpió', async () => {
    const anterior = pendiente()
    const vigente = pendiente()
    consultar.mockReturnValueOnce(anterior.promesa).mockReturnValueOnce(vigente.promesa)
    render(<StrictMode><MiRutinaPage /></StrictMode>)

    await vigente.entregar({ rutina })
    await anterior.entregar({ rutina: null })

    expect(screen.getByRole('heading', { name: 'Fuerza y técnica' })).toBeVisible()
    expect(screen.queryByText('Por ahora no tenés una rutina vigente.')).not.toBeInTheDocument()
  })
})
