import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../../../../shared/api/client'
import { copiarSemana, obtenerRutina } from '../../api/rutinas'
import type { RutinaCompletaResponse } from '../../../../shared/types/api'
import { CopiarSemana } from './CopiarSemana'

vi.mock('../../api/rutinas')

const copiarMock = vi.mocked(copiarSemana)
const obtenerMock = vi.mocked(obtenerRutina)

// Semana 1: RIR 2 y series. Semana 2: solo series. Semana 3: solo RIR. Semana 4: vacía.
const rutinaDePrueba = (cambios: Partial<RutinaCompletaResponse> = {}): RutinaCompletaResponse => ({
  id: 12,
  alumno_id: 3,
  nombre: 'Hipertrofia 1',
  descripcion: null,
  situacion: 'VIGENTE',
  duracion_semanas: 5,
  fecha_inicio: '2026-12-07',
  fecha_fin: '2027-01-10',
  fecha_inicio_fijada: false,
  semanas: [
    { numero: 1, rir: 2 },
    { numero: 3, rir: 1 },
  ],
  dias: [
    {
      id: 5,
      nombre: 'Día A',
      orden: 1,
      ejercicios: [
        {
          ejercicio_rutina_id: 40,
          ejercicio: { id: 9, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
          orden: 1,
          descanso_segundos: null,
          indicaciones: null,
          semanas: [
            { numero: 1, series: [{ numero: 1, repeticiones: 10 }] },
            { numero: 2, series: [{ numero: 1, repeticiones: 8 }] },
            { numero: 4, series: [] },
          ],
        },
      ],
    },
  ],
  ...cambios,
})

const recargada = rutinaDePrueba({ nombre: 'Recargada' })

const montar = (
  props: Partial<{ rutina: RutinaCompletaResponse; semana: number; bloqueado: boolean }> = {},
) => {
  const onCopiada = vi.fn()
  const vista = render(
    <CopiarSemana
      bloqueado={props.bloqueado ?? false}
      onCopiada={onCopiada}
      rutina={props.rutina ?? rutinaDePrueba()}
      semana={props.semana ?? 1}
    />,
  )
  return { onCopiada, vista }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('CopiarSemana', () => {
  it('no se muestra en la última semana', () => {
    montar({ semana: 5 })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('no se muestra en una rutina finalizada', () => {
    montar({ rutina: rutinaDePrueba({ situacion: 'FINALIZADA' }) })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('queda deshabilitado mientras hay un formulario de la semana abierto', () => {
    montar({ bloqueado: true })
    expect(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 2' })).toBeDisabled()
  })

  it('copia sin preguntar si la semana siguiente está vacía y avisa la semana destino', async () => {
    const usuario = userEvent.setup()
    copiarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(recargada)
    const { onCopiada, vista } = montar({ semana: 3 })

    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 4' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(copiarMock).toHaveBeenCalledExactlyOnceWith(12, 3)
    expect(obtenerMock).toHaveBeenCalledExactlyOnceWith(12)
    expect(onCopiada).toHaveBeenCalledExactlyOnceWith(recargada, 4)

    // El editor pasa a la semana destino: ahí se ve el aviso.
    vista.rerender(<CopiarSemana bloqueado={false} onCopiada={onCopiada} rutina={recargada} semana={4} />)
    expect(screen.getByRole('status')).toHaveTextContent('Semana 3 copiada.')

    vista.rerender(<CopiarSemana bloqueado={false} onCopiada={onCopiada} rutina={recargada} semana={1} />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('el aviso se va solo y devuelve el foco al botón', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      copiarMock.mockResolvedValue(undefined)
      obtenerMock.mockResolvedValue(recargada)
      // La semana 3 queda vacía: copia sin diálogo.
      const { onCopiada, vista } = montar({ semana: 2, rutina: rutinaDePrueba({ semanas: [] }) })

      await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 3' }))
      expect(onCopiada).toHaveBeenCalledExactlyOnceWith(recargada, 3)
      vista.rerender(<CopiarSemana bloqueado={false} onCopiada={onCopiada} rutina={recargada} semana={3} />)

      expect(screen.getByRole('status')).toHaveTextContent('Semana 2 copiada.')
      expect(screen.getByRole('status')).toHaveFocus()

      await act(() => vi.advanceTimersByTimeAsync(3500))

      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 4' })).toHaveFocus()
    } finally {
      vi.useRealTimers()
    }
  })

  it('en la última semana, al irse el aviso el foco vuelve al selector de semana', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      copiarMock.mockResolvedValue(undefined)
      obtenerMock.mockResolvedValue(recargada)
      const onCopiada = vi.fn()
      const conSelector = (semana: number) => (
        <>
          <select aria-label="Semana" id="editor-rutina-semana" />
          <CopiarSemana bloqueado={false} onCopiada={onCopiada} rutina={recargada} semana={semana} />
        </>
      )
      // La semana 5 es la última de la rutina de prueba y está vacía.
      const vista = render(conSelector(4))

      await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 5' }))
      vista.rerender(conSelector(5))
      expect(screen.getByRole('status')).toHaveFocus()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()

      await act(() => vi.advanceTimersByTimeAsync(3500))

      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(screen.getByRole('combobox', { name: 'Semana' })).toHaveFocus()
    } finally {
      vi.useRealTimers()
    }
  })

  it.each([
    ['solo series', 1],
    ['solo RIR', 2],
  ])('pide confirmación si la semana siguiente tiene %s', async (_caso, semana) => {
    const usuario = userEvent.setup()
    montar({ semana })

    await usuario.click(screen.getByRole('button', { name: `Copiar series y RIR a la semana ${semana + 1}` }))

    const dialogo = screen.getByRole('dialog', { name: `Reemplazar la semana ${semana + 1}` })
    expect(dialogo).toHaveAccessibleDescription(
      `La semana ${semana + 1} ya tiene series o RIR. Si copiás la semana ${semana}, se reemplazan por los de la semana ${semana}.`,
    )
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    expect(copiarMock).not.toHaveBeenCalled()
  })

  it('copia al confirmar el reemplazo', async () => {
    const usuario = userEvent.setup()
    copiarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(recargada)
    const { onCopiada } = montar({ semana: 1 })

    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 2' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, reemplazar' }))

    expect(copiarMock).toHaveBeenCalledExactlyOnceWith(12, 1)
    expect(onCopiada).toHaveBeenCalledExactlyOnceWith(recargada, 2)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('no copia al cancelar ni al apretar Escape', async () => {
    const usuario = userEvent.setup()
    montar({ semana: 1 })

    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 2' }))
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 2' }))
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(copiarMock).not.toHaveBeenCalled()
  })

  it('una semana sin RIR y con ejercicios sin series cuenta como vacía', async () => {
    const usuario = userEvent.setup()
    copiarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(recargada)
    montar({ semana: 3 })

    // La semana 4 tiene una entrada con la lista de series vacía.
    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 4' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(copiarMock).toHaveBeenCalledOnce()
  })

  it('muestra el error del back dentro del diálogo y lo deja abierto', async () => {
    const usuario = userEvent.setup()
    const mensaje = 'No se puede modificar una rutina finalizada.'
    copiarMock.mockRejectedValue(new ApiError(422, mensaje))
    const { onCopiada } = montar({ semana: 1 })

    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 2' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, reemplazar' }))

    const dialogo = screen.getByRole('dialog')
    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
    expect(dialogo).toContainElement(screen.getByRole('alert'))
    expect(onCopiada).not.toHaveBeenCalled()

    // El foco vuelve a Cancelar, así Escape sigue cerrando el diálogo.
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('muestra un mensaje genérico si falla una copia sin confirmación', async () => {
    const usuario = userEvent.setup()
    copiarMock.mockRejectedValue(new TypeError('Failed to fetch'))
    montar({ semana: 3 })

    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 4' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo copiar la semana.')
    expect(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 4' })).toBeEnabled()
  })

  it('avisa si se copió pero no se pudo volver a pedir la rutina', async () => {
    const usuario = userEvent.setup()
    copiarMock.mockResolvedValue(undefined)
    obtenerMock.mockRejectedValue(new ApiError(500, 'Error interno'))
    const { onCopiada } = montar({ semana: 3 })

    await usuario.click(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 4' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Se guardó el cambio, pero no se pudo actualizar la rutina mostrada. Recargá la página para verla.',
    )
    expect(onCopiada).not.toHaveBeenCalled()
  })
})
