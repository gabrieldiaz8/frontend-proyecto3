import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../../../../shared/api/client'
import { actualizarEjercicio, configurarSeries, quitarEjercicio } from '../../api/rutinas'
import type { EjercicioRutinaResponse } from '../../../../shared/types/api'
import type { Escribir } from './DiasRutina'
import { EjercicioRutina } from './EjercicioRutina'

vi.mock('../../api/rutinas')

const actualizarMock = vi.mocked(actualizarEjercicio)
const quitarMock = vi.mocked(quitarEjercicio)
const seriesMock = vi.mocked(configurarSeries)

const sentadilla = (cambios: Partial<EjercicioRutinaResponse> = {}): EjercicioRutinaResponse => ({
  ejercicio_rutina_id: 40,
  ejercicio: { id: 9, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
  orden: 2,
  descanso_segundos: 120,
  indicaciones: 'Bajar controlado',
  semanas: [{ numero: 1, series: [{ numero: 1, repeticiones: 10 }] }],
  ...cambios,
})

// Igual que la de DiasRutina, sin el GET posterior: corre la operación y traduce el error.
const escribirDePrueba = () =>
  vi.fn<Escribir>(async (operacion, mensajeGenerico) => {
    try {
      await operacion()
      return null
    } catch (err) {
      return err instanceof ApiError ? err.message : mensajeGenerico
    }
  })

const montar = (
  props: Partial<{
    ejercicio: EjercicioRutinaResponse
    editable: boolean
    esPrimero: boolean
    esUltimo: boolean
    ocupado: boolean
    semana: number
  }> = {},
) => {
  const escribir = escribirDePrueba()
  const onEditandoSemana = vi.fn()
  render(
    <EjercicioRutina
      editable={props.editable ?? true}
      ejercicio={props.ejercicio ?? sentadilla()}
      escribir={escribir}
      esPrimero={props.esPrimero ?? false}
      esUltimo={props.esUltimo ?? false}
      ocupado={props.ocupado ?? false}
      onEditandoSemana={onEditandoSemana}
      rutinaId={12}
      semana={props.semana ?? 1}
    />,
  )
  return { escribir, onEditandoSemana }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('EjercicioRutina', () => {
  it('muestra el ejercicio sin acciones si la rutina no se puede modificar', () => {
    montar({ editable: false })

    const ejercicio = screen.getByRole('article', { name: 'Sentadilla' })
    expect(ejercicio).toHaveTextContent('Serie 110 reps.')
    expect(ejercicio).toHaveTextContent('Descanso: 120 s')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('no ofrece subir el primero ni bajar el último', () => {
    montar({ esPrimero: true, esUltimo: true })

    expect(screen.queryByRole('button', { name: 'Subir Sentadilla' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bajar Sentadilla' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar Sentadilla' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quitar Sentadilla' })).toBeInTheDocument()
  })

  it('sube y baja el ejercicio mandando el orden vecino', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockResolvedValue(undefined)
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Subir Sentadilla' }))
    expect(actualizarMock).toHaveBeenLastCalledWith(12, 40, { orden: 1 })

    await usuario.click(screen.getByRole('button', { name: 'Bajar Sentadilla' }))
    expect(actualizarMock).toHaveBeenLastCalledWith(12, 40, { orden: 3 })
  })

  it('edita el descanso y las indicaciones mandando solo lo que cambió', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockResolvedValue(undefined)
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Editar Sentadilla' }))
    const descanso = screen.getByRole('spinbutton', { name: 'Descanso (segundos)' })
    const indicaciones = screen.getByRole('textbox', { name: 'Indicaciones' })
    expect(descanso).toHaveValue(120)
    expect(indicaciones).toHaveValue('Bajar controlado')

    await usuario.clear(descanso)
    await usuario.type(descanso, '90')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarMock).toHaveBeenCalledExactlyOnceWith(12, 40, { descanso_segundos: 90 })
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
  })

  it('manda null al vaciar el descanso y las indicaciones', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockResolvedValue(undefined)
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Editar Sentadilla' }))
    await usuario.clear(screen.getByRole('spinbutton', { name: 'Descanso (segundos)' }))
    await usuario.clear(screen.getByRole('textbox', { name: 'Indicaciones' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarMock).toHaveBeenCalledExactlyOnceWith(12, 40, {
      descanso_segundos: null,
      indicaciones: null,
    })
  })

  it('carga valores nuevos en un ejercicio sin descanso ni indicaciones', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockResolvedValue(undefined)
    montar({ ejercicio: sentadilla({ descanso_segundos: null, indicaciones: null }) })

    await usuario.click(screen.getByRole('button', { name: 'Editar Sentadilla' }))
    expect(screen.getByRole('spinbutton', { name: 'Descanso (segundos)' })).toHaveValue(null)
    await usuario.type(screen.getByRole('spinbutton', { name: 'Descanso (segundos)' }), '60')
    await usuario.type(screen.getByRole('textbox', { name: 'Indicaciones' }), 'Pausa abajo')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarMock).toHaveBeenCalledExactlyOnceWith(12, 40, {
      descanso_segundos: 60,
      indicaciones: 'Pausa abajo',
    })
  })

  it('no manda nada si no hubo cambios y permite cancelar', async () => {
    const usuario = userEvent.setup()
    const { escribir } = montar()

    await usuario.click(screen.getByRole('button', { name: 'Editar Sentadilla' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Editar Sentadilla' }))
    await usuario.type(screen.getByRole('textbox', { name: 'Indicaciones' }), ' extra')
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('article')).toHaveTextContent('Bajar controlado')

    expect(escribir).not.toHaveBeenCalled()
  })

  it('mantiene el formulario abierto y muestra el error del back', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockRejectedValue(new ApiError(400, 'El descanso no es válido.'))
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Editar Sentadilla' }))
    await usuario.clear(screen.getByRole('spinbutton', { name: 'Descanso (segundos)' }))
    await usuario.type(screen.getByRole('spinbutton', { name: 'Descanso (segundos)' }), '0')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El descanso no es válido.')
    expect(screen.getByRole('spinbutton', { name: 'Descanso (segundos)' })).toHaveValue(0)
  })

  it('pide confirmación antes de quitar y avisa que sale de todas las semanas', async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Quitar Sentadilla' }))

    const dialogo = screen.getByRole('dialog', { name: 'Quitar ejercicio' })
    expect(dialogo).toHaveAccessibleDescription(
      '¿Querés quitar «Sentadilla»? Se quita de todas las semanas de la rutina, con sus series.',
    )
    expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    expect(quitarMock).not.toHaveBeenCalled()
  })

  it('quita el ejercicio al confirmar', async () => {
    const usuario = userEvent.setup()
    quitarMock.mockResolvedValue(undefined)
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Quitar Sentadilla' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, quitar ejercicio' }))

    expect(quitarMock).toHaveBeenCalledExactlyOnceWith(12, 40)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('no quita al cancelar ni al apretar Escape', async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Quitar Sentadilla' }))
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Quitar Sentadilla' }))
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(quitarMock).not.toHaveBeenCalled()
  })

  it('muestra un mensaje genérico dentro del diálogo si no se pudo quitar', async () => {
    const usuario = userEvent.setup()
    quitarMock.mockRejectedValue(new TypeError('Failed to fetch'))
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Quitar Sentadilla' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, quitar ejercicio' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo quitar el ejercicio.')
    expect(screen.getByRole('dialog')).toContainElement(screen.getByRole('alert'))

    // El foco vuelve a Cancelar, así Escape sigue cerrando el diálogo.
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('avisa en el formulario que el descanso y las indicaciones valen para todas las semanas', async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Editar Sentadilla' }))

    expect(screen.getByText('El descanso y las indicaciones valen para todas las semanas.')).toBeInTheDocument()
  })

  it('deshabilita las acciones mientras otra escritura está en curso', () => {
    montar({ ocupado: true })

    for (const nombre of ['Subir', 'Bajar', 'Editar', 'Editar series de', 'Quitar']) {
      expect(screen.getByRole('button', { name: `${nombre} Sentadilla` })).toBeDisabled()
    }
  })

  describe('series de la semana', () => {
    const conSeries = sentadilla({
      semanas: [
        { numero: 1, series: [{ numero: 1, repeticiones: 10 }, { numero: 2, repeticiones: 8 }] },
      ],
    })

    const abrirSeries = async (usuario: ReturnType<typeof userEvent.setup>) => {
      await usuario.click(screen.getByRole('button', { name: 'Editar series de Sentadilla' }))
      return screen.getByRole('group', { name: /Series de Sentadilla, semana/ })
    }

    it('no ofrece editar series en una rutina que no se puede modificar', () => {
      montar({ editable: false })
      expect(screen.queryByRole('button', { name: 'Editar series de Sentadilla' })).not.toBeInTheDocument()
    })

    it('abre el formulario con las series de la semana y avisa que se está editando', async () => {
      const usuario = userEvent.setup()
      const { onEditandoSemana } = montar({ ejercicio: conSeries })

      const grupo = await abrirSeries(usuario)
      expect(within(grupo).getByRole('spinbutton', { name: 'Repeticiones de la serie 1' })).toHaveValue(10)
      expect(within(grupo).getByRole('spinbutton', { name: 'Repeticiones de la serie 1' })).toHaveFocus()
      expect(within(grupo).getByRole('spinbutton', { name: 'Repeticiones de la serie 2' })).toHaveValue(8)
      expect(onEditandoSemana).toHaveBeenLastCalledWith(true)
      expect(screen.queryByRole('button', { name: 'Quitar Sentadilla' })).not.toBeInTheDocument()
      // US-07 criterio 6: no se planifican pesos.
      expect(within(grupo).queryByRole('spinbutton', { name: /peso/i })).not.toBeInTheDocument()
    })

    it('agrega, cambia y quita series y manda la lista completa de la semana', async () => {
      const usuario = userEvent.setup()
      seriesMock.mockResolvedValue(undefined)
      const { escribir, onEditandoSemana } = montar({ ejercicio: conSeries, semana: 1 })

      await abrirSeries(usuario)
      await usuario.click(screen.getByRole('button', { name: 'Agregar serie' }))
      const nueva = screen.getByRole('spinbutton', { name: 'Repeticiones de la serie 3' })
      expect(nueva).toHaveFocus()
      await usuario.type(nueva, '6')

      await usuario.click(screen.getByRole('button', { name: 'Quitar serie 1' }))
      expect(screen.getByRole('button', { name: 'Agregar serie' })).toHaveFocus()
      const primera = screen.getByRole('spinbutton', { name: 'Repeticiones de la serie 1' })
      expect(primera).toHaveValue(8)
      await usuario.clear(primera)
      await usuario.type(primera, '12')

      await usuario.click(screen.getByRole('button', { name: 'Guardar series' }))

      expect(seriesMock).toHaveBeenCalledExactlyOnceWith(12, 40, 1, {
        series: [{ repeticiones: 12 }, { repeticiones: 6 }],
      })
      expect(escribir).toHaveBeenCalledWith(expect.any(Function), 'No se pudieron guardar las series.')
      expect(screen.queryByRole('group')).not.toBeInTheDocument()
      expect(onEditandoSemana).toHaveBeenLastCalledWith(false)
    })

    it('manda la lista vacía al quitar todas las series', async () => {
      const usuario = userEvent.setup()
      seriesMock.mockResolvedValue(undefined)
      montar({ semana: 1 })

      await abrirSeries(usuario)
      await usuario.click(screen.getByRole('button', { name: 'Quitar serie 1' }))
      expect(screen.getByText('Sin series. Si guardás así, la semana queda sin series.')).toBeInTheDocument()
      await usuario.click(screen.getByRole('button', { name: 'Guardar series' }))

      expect(seriesMock).toHaveBeenCalledExactlyOnceWith(12, 40, 1, { series: [] })
    })

    it('carga series en una semana que no tenía', async () => {
      const usuario = userEvent.setup()
      seriesMock.mockResolvedValue(undefined)
      montar({ semana: 2 })

      expect(screen.getByText('Sin series para esta semana.')).toBeInTheDocument()
      await abrirSeries(usuario)
      expect(screen.getByRole('button', { name: 'Agregar serie' })).toHaveFocus()
      await usuario.click(screen.getByRole('button', { name: 'Agregar serie' }))
      await usuario.type(screen.getByRole('spinbutton', { name: 'Repeticiones de la serie 1' }), '15')
      await usuario.click(screen.getByRole('button', { name: 'Guardar series' }))

      expect(seriesMock).toHaveBeenCalledExactlyOnceWith(12, 40, 2, { series: [{ repeticiones: 15 }] })
    })

    it('no manda nada si las series no cambiaron y permite cancelar', async () => {
      const usuario = userEvent.setup()
      const { onEditandoSemana } = montar({ ejercicio: conSeries })

      await abrirSeries(usuario)
      await usuario.click(screen.getByRole('button', { name: 'Guardar series' }))
      expect(screen.queryByRole('group')).not.toBeInTheDocument()

      await abrirSeries(usuario)
      await usuario.click(screen.getByRole('button', { name: 'Agregar serie' }))
      await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
      expect(screen.queryByRole('group')).not.toBeInTheDocument()
      expect(screen.getByRole('list', { name: 'Series de la semana 1' }).children).toHaveLength(2)

      expect(seriesMock).not.toHaveBeenCalled()
      expect(onEditandoSemana).toHaveBeenLastCalledWith(false)
    })

    it('mantiene el formulario abierto y muestra el error del back', async () => {
      const usuario = userEvent.setup()
      const mensaje = 'Las repeticiones no pueden superar las 1000.'
      seriesMock.mockRejectedValue(new ApiError(422, mensaje))
      montar()

      await abrirSeries(usuario)
      const campo = screen.getByRole('spinbutton', { name: 'Repeticiones de la serie 1' })
      await usuario.clear(campo)
      await usuario.type(campo, '1001')
      await usuario.click(screen.getByRole('button', { name: 'Guardar series' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
      expect(screen.getByRole('spinbutton', { name: 'Repeticiones de la serie 1' })).toHaveValue(1001)
    })

    it('manda un campo vacío como 0 para que el back responda su mensaje', async () => {
      const usuario = userEvent.setup()
      seriesMock.mockRejectedValue(
        new ApiError(422, 'Las repeticiones deben ser un número entero mayor a 0.'),
      )
      montar()

      await abrirSeries(usuario)
      await usuario.click(screen.getByRole('button', { name: 'Agregar serie' }))
      await usuario.click(screen.getByRole('button', { name: 'Guardar series' }))

      expect(seriesMock).toHaveBeenCalledExactlyOnceWith(12, 40, 1, {
        series: [{ repeticiones: 10 }, { repeticiones: 0 }],
      })
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Las repeticiones deben ser un número entero mayor a 0.',
      )
    })

    it('avisa que dejó de editar si el ejercicio desaparece con el formulario abierto', async () => {
      const usuario = userEvent.setup()
      const { onEditandoSemana } = montar()

      await abrirSeries(usuario)
      expect(onEditandoSemana).toHaveBeenLastCalledWith(true)
      cleanup()
      expect(onEditandoSemana).toHaveBeenLastCalledWith(false)
    })
  })
})
