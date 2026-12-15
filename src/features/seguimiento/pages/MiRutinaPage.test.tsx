import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { consultarMiRutina } from '../api/mi-rutina'
import { rutaRegistroEntrenamiento } from '../../registro/pages/registro-entrenamiento/parametros-registro'
import type { MiRutinaResponse, RutinaVigenteResponse } from '../../../shared/types/api'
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
  it('deshabilita Cargar datos y explica su indisponibilidad sin iniciar el registro', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}))
    try {
      consultar.mockResolvedValueOnce({ rutina })
      render(<MiRutinaPage />)

      const accion = await screen.findByRole('button', { name: 'Cargar datos · Tren inferior' })
      const aviso = 'La carga de entrenamientos todavía no está disponible.'
      expect(accion).toBeDisabled()
      expect(accion).toHaveAccessibleDescription(aviso)
      expect(document.getElementById(accion.getAttribute('aria-describedby') ?? '')).toBeVisible()

      await user.click(accion)
      expect(screen.queryByRole('form')).not.toBeInTheDocument()
      expect(fetchMock).not.toHaveBeenCalled()
      expect(consultar).toHaveBeenCalledTimes(1)
    } finally {
      fetchMock.mockRestore()
    }
  })

  it('consulta sin argumentos y muestra la rutina, sus fechas y el RIR semanal cero', async () => {
    const respuesta = pendiente()
    consultar.mockReturnValueOnce(respuesta.promesa)
    render(<MiRutinaPage onCargarDatos={vi.fn()} />)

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
    const { container } = render(<MiRutinaPage onCargarDatos={vi.fn()} />)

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
    render(<MiRutinaPage onCargarDatos={vi.fn()} />)

    expect(await screen.findByText('Esta rutina no tiene días de entrenamiento.')).toBeVisible()
    expect(screen.getByText('No especificado')).toBeVisible()
    expect(screen.queryByText('Plan para el bloque de fuerza.')).not.toBeInTheDocument()
    expect(screen.queryByText('Por ahora no tenés una rutina vigente.')).not.toBeInTheDocument()
  })

  it('muestra la ausencia de rutina como estado vacío', async () => {
    consultar.mockResolvedValueOnce({ rutina: null })
    render(<MiRutinaPage onCargarDatos={vi.fn()} />)

    expect(await screen.findByText('Por ahora no tenés una rutina vigente.')).toBeVisible()
    expect(screen.queryByRole('button', { name: /Cargar datos/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('muestra el mensaje HTTP y permite reintentar', async () => {
    const user = userEvent.setup()
    const respuesta = pendiente()
    consultar.mockRejectedValueOnce(new ApiError(403, 'No tenés permiso.'))
    consultar.mockReturnValueOnce(respuesta.promesa)
    render(<MiRutinaPage onCargarDatos={vi.fn()} />)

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
    render(<StrictMode><MiRutinaPage onCargarDatos={vi.fn()} /></StrictMode>)

    await vigente.entregar({ rutina })
    await anterior.entregar({ rutina: null })

    expect(screen.getByRole('heading', { name: 'Fuerza y técnica' })).toBeVisible()
    expect(screen.queryByText('Por ahora no tenés una rutina vigente.')).not.toBeInTheDocument()
  })
})

describe('selección de día y fecha', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-11T01:30:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  async function abrirSelector() {
    const user = userEvent.setup()
    const onCargarDatos = vi.fn(rutaRegistroEntrenamiento)
    consultar.mockResolvedValueOnce({ rutina })
    render(<MiRutinaPage onCargarDatos={onCargarDatos} />)
    await user.click(await screen.findByRole('button', { name: /Cargar datos.*Tren inferior/ }))
    const campo = screen.getByLabelText('Fecha del entrenamiento')
    return { user, onCargarDatos, campo }
  }

  it.each(['2026-12-09', '2026-12-01'])('envía el ID real y la fecha válida %s', async (fecha) => {
    const { user, onCargarDatos, campo } = await abrirSelector()

    expect(screen.getByRole('form', { name: /Tren inferior/ })).toBeVisible()
    expect(screen.getByText('Sin series planificadas para esta semana.')).toBeVisible()
    expect(campo).toHaveValue('2026-12-10')
    expect(campo).toHaveAttribute('min', '2026-12-01')
    expect(campo).toHaveAttribute('max', '2026-12-10')
    expect(campo).toHaveFocus()

    fireEvent.change(campo, { target: { value: fecha } })
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(onCargarDatos).toHaveBeenCalledExactlyOnceWith(9, fecha)
    expect(onCargarDatos).toHaveReturnedWith(`/registro/9?fecha=${fecha}`)
    expect(consultar).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['', 'Tenés que seleccionar una fecha.'],
    ['2026-11-30', 'La fecha debe estar dentro del período de tu rutina vigente.'],
    ['2026-12-11', 'No podés seleccionar una fecha futura.'],
  ])('muestra el error y no continúa con la fecha %s', async (fecha, mensaje) => {
    const { user, onCargarDatos, campo } = await abrirSelector()

    fireEvent.change(campo, { target: { value: fecha } })
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(screen.getByRole('alert')).toHaveTextContent(mensaje)
    expect(campo).toHaveAttribute('aria-invalid', 'true')
    expect(campo).toHaveFocus()
    expect(onCargarDatos).not.toHaveBeenCalled()
  })

  it('revalida al confirmar y usa el fin de rutina si es anterior a hoy', async () => {
    const { user, onCargarDatos, campo } = await abrirSelector()
    vi.setSystemTime(new Date('2026-12-30T15:00:00Z'))

    fireEvent.change(campo, { target: { value: '2026-12-29' } })
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(campo).toHaveAttribute('max', '2026-12-28')
    expect(screen.getByRole('alert')).toHaveTextContent('La fecha debe estar dentro del período')
    expect(onCargarDatos).not.toHaveBeenCalled()

    fireEvent.change(campo, { target: { value: '2026-12-28' } })
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(onCargarDatos).toHaveBeenCalledExactlyOnceWith(9, '2026-12-28')
  })

  it('cambia de día con un solo selector, reinicia la fecha y cancela sin navegar', async () => {
    const { user, onCargarDatos, campo } = await abrirSelector()
    fireEvent.change(campo, { target: { value: '2026-12-03' } })

    await user.click(screen.getByText('Tren superior'))
    const acciones = screen.getAllByRole('button', { name: /Cargar datos/ })
    expect(acciones).toHaveLength(2)
    await user.click(acciones[1])

    expect(screen.getAllByRole('form')).toHaveLength(1)
    expect(screen.getByRole('form', { name: /Tren superior/ })).toBeVisible()
    expect(screen.getByLabelText('Fecha del entrenamiento')).toHaveValue('2026-12-10')
    expect(screen.getByText('Sin series planificadas para esta semana.')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(acciones[1]).toHaveFocus()
    expect(onCargarDatos).not.toHaveBeenCalled()

    await user.click(acciones[1])
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(onCargarDatos).toHaveBeenCalledExactlyOnceWith(5, '2026-12-10')
    expect(onCargarDatos).toHaveReturnedWith('/registro/5?fecha=2026-12-10')
    expect(consultar).toHaveBeenCalledTimes(1)
  })
})
