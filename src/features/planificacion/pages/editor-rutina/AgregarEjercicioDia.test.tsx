import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../../../../shared/api/client'
import { buscarEjercicios, listarGruposMusculares } from '../../../banco/api/ejercicios'
import { agregarEjercicio } from '../../api/rutinas'
import type { DiaRutinaResponse } from '../../../../shared/types/api'
import type { Escribir } from './DiasRutina'
import { AgregarEjercicioDia } from './AgregarEjercicioDia'

vi.mock('../../api/rutinas')
vi.mock('../../../banco/api/ejercicios')

const agregarMock = vi.mocked(agregarEjercicio)
const buscarMock = vi.mocked(buscarEjercicios)
const gruposMock = vi.mocked(listarGruposMusculares)

const dia: DiaRutinaResponse = { id: 5, nombre: 'Día A - Piernas', orden: 1, ejercicios: [] }

const escribirDePrueba = () =>
  vi.fn<Escribir>(async (operacion, mensajeGenerico) => {
    try {
      await operacion()
      return null
    } catch (err) {
      return err instanceof ApiError ? err.message : mensajeGenerico
    }
  })

const prensaEnElDia: DiaRutinaResponse = {
  ...dia,
  ejercicios: [
    {
      ejercicio_rutina_id: 50,
      ejercicio: { id: 11, nombre: 'Prensa 45°', grupo_muscular: 'Piernas' },
      orden: 1,
      descanso_segundos: null,
      indicaciones: null,
      semanas: [],
    },
  ],
}

const montar = (ocupado = false) => {
  const escribir = escribirDePrueba()
  const vista = render(
    <AgregarEjercicioDia dia={dia} escribir={escribir} ocupado={ocupado} rutinaId={12} />,
  )
  // Simula lo que hace DiasRutina después del GET: el día llega con la lista nueva.
  const conDia = (nuevo: DiaRutinaResponse) => {
    vista.rerender(<AgregarEjercicioDia dia={nuevo} escribir={escribir} ocupado={ocupado} rutinaId={12} />)
  }
  return { escribir, conDia }
}

// Abre el buscador y, salvo que se pida lo contrario, elige un grupo para que aparezcan resultados.
const abrir = async (usuario: ReturnType<typeof userEvent.setup>, filtrar = true) => {
  await usuario.click(screen.getByRole('button', { name: 'Agregar ejercicio a Día A - Piernas' }))
  const panel = screen.getByRole('region', { name: 'Agregar ejercicio a Día A - Piernas' })
  if (filtrar) {
    await within(panel).findByRole('option', { name: 'Piernas' })
    await usuario.selectOptions(within(panel).getByRole('combobox', { name: 'Grupo muscular' }), 'Piernas')
  }
  return panel
}

beforeEach(() => {
  vi.resetAllMocks()
  gruposMock.mockResolvedValue(['Piernas', 'Pecho'])
  buscarMock.mockResolvedValue([
    { id: 9, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
    { id: 11, nombre: 'Prensa 45°', grupo_muscular: 'Piernas' },
  ])
})

describe('AgregarEjercicioDia', () => {
  it('abre el buscador del banco solo cuando se pide', async () => {
    const usuario = userEvent.setup()
    montar()

    expect(buscarMock).not.toHaveBeenCalled()

    const panel = await abrir(usuario, false)
    expect(within(panel).getByRole('searchbox', { name: 'Nombre' })).toHaveAttribute(
      'id',
      'dia-5-buscador-nombre',
    )
    // Sin nombre ni grupo no se lista el banco completo dentro del día.
    expect(
      within(panel).getByText('Elegí un grupo muscular o buscá por nombre para ver ejercicios.'),
    ).toBeInTheDocument()
    expect(buscarMock).not.toHaveBeenCalled()

    await within(panel).findByRole('option', { name: 'Piernas' })
    await usuario.selectOptions(within(panel).getByRole('combobox', { name: 'Grupo muscular' }), 'Piernas')

    expect(await within(panel).findByRole('button', { name: 'Agregar Sentadilla' })).toBeInTheDocument()
    expect(buscarMock).toHaveBeenCalledExactlyOnceWith({ nombre: '', grupo_muscular: 'Piernas' })
  })

  it('agrega el ejercicio elegido y deja el buscador abierto', async () => {
    const usuario = userEvent.setup()
    agregarMock.mockResolvedValue({ ejercicio_rutina_id: 50 })
    const { escribir, conDia } = montar()

    const panel = await abrir(usuario)
    await usuario.click(await within(panel).findByRole('button', { name: 'Agregar Prensa 45°' }))
    conDia(prensaEnElDia)

    expect(agregarMock).toHaveBeenCalledExactlyOnceWith(12, 5, { ejercicio_id: 11 })
    expect(escribir).toHaveBeenCalledOnce()
    const panelActual = screen.getByRole('region', { name: 'Agregar ejercicio a Día A - Piernas' })
    expect(within(panelActual).getByRole('status')).toHaveTextContent(
      'Se agregó Prensa 45° a Día A - Piernas.',
    )
    expect(within(panelActual).getByRole('button', { name: 'Agregar Sentadilla' })).toBeInTheDocument()

    // Si después se quita del día, el aviso ya no corresponde.
    conDia(dia)
    expect(screen.queryByText(/Se agregó/)).not.toBeInTheDocument()
  })

  it('oculta sola la confirmación flotante después de unos segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      agregarMock.mockResolvedValue({ ejercicio_rutina_id: 50 })
      const { conDia } = montar()

      const panel = await abrir(usuario)
      await usuario.click(await within(panel).findByRole('button', { name: 'Agregar Prensa 45°' }))
      conDia(prensaEnElDia)
      expect(screen.getByRole('status')).toHaveTextContent('Se agregó Prensa 45°')

      await act(() => vi.advanceTimersByTimeAsync(3500))
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('muestra el error del back mientras el día no cambie', async () => {
    const usuario = userEvent.setup()
    agregarMock.mockRejectedValue(new ApiError(400, 'El ejercicio ya está en este día.'))
    const { conDia } = montar()

    const panel = await abrir(usuario)
    await usuario.click(await within(panel).findByRole('button', { name: 'Agregar Sentadilla' }))

    expect(await within(panel).findByRole('alert')).toHaveTextContent('El ejercicio ya está en este día.')
    expect(within(panel).queryByText(/Se agregó/)).not.toBeInTheDocument()

    conDia({ ...dia, nombre: 'Día A - Piernas' })
    expect(screen.getByRole('alert')).toBeInTheDocument()

    conDia(prensaEnElDia)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('cierra el buscador', async () => {
    const usuario = userEvent.setup()
    montar()

    const panel = await abrir(usuario)
    await usuario.click(within(panel).getByRole('button', { name: 'Cerrar' }))

    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar ejercicio a Día A - Piernas' })).toBeInTheDocument()
  })

  it('no se puede abrir mientras otra escritura está en curso', () => {
    montar(true)

    expect(screen.getByRole('button', { name: 'Agregar ejercicio a Día A - Piernas' })).toBeDisabled()
  })
})
