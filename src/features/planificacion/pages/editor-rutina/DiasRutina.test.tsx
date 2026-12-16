import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../../../../shared/api/client'
import { actualizarDia, agregarDia, obtenerRutina, quitarDia, quitarEjercicio } from '../../api/rutinas'
import type { RutinaCompletaResponse } from '../../../../shared/types/api'
import { DiasRutina } from './DiasRutina'

vi.mock('../../api/rutinas')

const agregarMock = vi.mocked(agregarDia)
const actualizarMock = vi.mocked(actualizarDia)
const quitarMock = vi.mocked(quitarDia)
const obtenerMock = vi.mocked(obtenerRutina)
const quitarEjercicioMock = vi.mocked(quitarEjercicio)

const rutinaDePrueba = (cambios: Partial<RutinaCompletaResponse> = {}): RutinaCompletaResponse => ({
  id: 12,
  alumno_id: 3,
  nombre: 'Hipertrofia 1',
  descripcion: null,
  situacion: 'BORRADOR',
  duracion_semanas: 2,
  fecha_inicio: null,
  fecha_fin: null,
  fecha_inicio_fijada: false,
  semanas: [],
  dias: [
    {
      id: 5,
      nombre: 'Día A - Piernas',
      orden: 1,
      ejercicios: [
        {
          ejercicio_rutina_id: 40,
          ejercicio: { id: 9, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
          orden: 1,
          descanso_segundos: null,
          indicaciones: null,
          semanas: [],
        },
        {
          ejercicio_rutina_id: 41,
          ejercicio: { id: 11, nombre: 'Prensa 45°', grupo_muscular: 'Piernas' },
          orden: 2,
          descanso_segundos: null,
          indicaciones: null,
          semanas: [],
        },
      ],
    },
    { id: 6, nombre: 'Día B - Torso', orden: 2, ejercicios: [] },
    { id: 7, nombre: 'Día C - Brazos', orden: 3, ejercicios: [] },
  ],
  ...cambios,
})

const rutinaRecargada = rutinaDePrueba({ nombre: 'Recargada' })

const montar = (rutina = rutinaDePrueba()) => {
  const onActualizada = vi.fn()
  render(<DiasRutina rutina={rutina} semana={1} onActualizada={onActualizada} />)
  return { onActualizada }
}

const tarjetaDe = (nombre: string) => screen.getByRole('region', { name: nombre })

beforeEach(() => {
  vi.resetAllMocks()
})

describe('DiasRutina', () => {
  it('no ofrece acciones sobre una rutina finalizada', () => {
    montar(rutinaDePrueba({ situacion: 'FINALIZADA' }))

    expect(tarjetaDe('Día A - Piernas')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Agregar día' })).not.toBeInTheDocument()
  })

  it('no ofrece subir el primer día ni bajar el último', () => {
    montar()

    expect(screen.queryByRole('button', { name: 'Subir Día A - Piernas' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bajar Día A - Piernas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Subir Día B - Torso' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bajar Día B - Torso' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Subir Día C - Brazos' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bajar Día C - Brazos' })).not.toBeInTheDocument()
  })

  it('agrega un día, vuelve a pedir la rutina y limpia el campo', async () => {
    const usuario = userEvent.setup()
    agregarMock.mockResolvedValue({ dia_id: 8 })
    obtenerMock.mockResolvedValue(rutinaRecargada)
    const { onActualizada } = montar()

    const campo = screen.getByRole('textbox', { name: 'Nombre del nuevo día' })
    await usuario.type(campo, 'Día D - Hombros')
    await usuario.click(screen.getByRole('button', { name: 'Agregar día' }))

    expect(agregarMock).toHaveBeenCalledExactlyOnceWith(12, { nombre: 'Día D - Hombros' })
    expect(obtenerMock).toHaveBeenCalledExactlyOnceWith(12)
    expect(onActualizada).toHaveBeenCalledExactlyOnceWith(rutinaRecargada)
    expect(campo).toHaveValue('')
  })

  it('deshabilita las acciones mientras se guarda y evita envíos duplicados', async () => {
    const usuario = userEvent.setup()
    let resolver: (valor: { dia_id: number }) => void = () => {}
    agregarMock.mockReturnValue(new Promise((r) => (resolver = r)))
    obtenerMock.mockResolvedValue(rutinaRecargada)
    montar()

    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del nuevo día' }), 'Día D')
    await usuario.click(screen.getByRole('button', { name: 'Agregar día' }))

    expect(screen.getByRole('button', { name: 'Agregando…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bajar Día A - Piernas' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Eliminar Día B - Torso' })).toBeDisabled()

    resolver({ dia_id: 8 })
    expect(await screen.findByRole('button', { name: 'Agregar día' })).toBeEnabled()
    expect(agregarMock).toHaveBeenCalledOnce()
  })

  it('muestra el error del back al agregar y conserva lo escrito', async () => {
    const usuario = userEvent.setup()
    agregarMock.mockRejectedValue(new ApiError(400, 'El nombre del día es obligatorio.'))
    const { onActualizada } = montar()

    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del nuevo día' }), '   ')
    await usuario.click(screen.getByRole('button', { name: 'Agregar día' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El nombre del día es obligatorio.')
    expect(screen.getByRole('textbox', { name: 'Nombre del nuevo día' })).toHaveValue('   ')
    expect(obtenerMock).not.toHaveBeenCalled()
    expect(onActualizada).not.toHaveBeenCalled()
  })

  it('muestra un mensaje genérico si el error no viene de la API', async () => {
    const usuario = userEvent.setup()
    agregarMock.mockRejectedValue(new TypeError('Failed to fetch'))
    montar()

    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del nuevo día' }), 'Día D')
    await usuario.click(screen.getByRole('button', { name: 'Agregar día' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo agregar el día.')
  })

  it('avisa si el cambio se guardó pero no se pudo volver a pedir la rutina', async () => {
    const usuario = userEvent.setup()
    agregarMock.mockResolvedValue({ dia_id: 8 })
    obtenerMock.mockRejectedValue(new ApiError(500, 'Error interno'))
    const { onActualizada } = montar()

    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del nuevo día' }), 'Día D')
    await usuario.click(screen.getByRole('button', { name: 'Agregar día' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Se guardó el cambio, pero no se pudo actualizar la rutina mostrada. Recargá la página para verla.',
    )
    expect(onActualizada).not.toHaveBeenCalled()
  })

  it('sube y baja un día mandando el orden vecino', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(rutinaRecargada)
    const { onActualizada } = montar()

    await usuario.click(screen.getByRole('button', { name: 'Subir Día B - Torso' }))
    expect(actualizarMock).toHaveBeenLastCalledWith(12, 6, { orden: 1 })

    await usuario.click(screen.getByRole('button', { name: 'Bajar Día B - Torso' }))
    expect(actualizarMock).toHaveBeenLastCalledWith(12, 6, { orden: 3 })

    expect(onActualizada).toHaveBeenCalledTimes(2)
  })

  it('muestra el error del back en la tarjeta del día que no se pudo mover', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockRejectedValue(new ApiError(422, 'La rutina está finalizada.'))
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Bajar Día A - Piernas' }))

    expect(await within(tarjetaDe('Día A - Piernas')).findByRole('alert')).toHaveTextContent(
      'La rutina está finalizada.',
    )
    expect(within(tarjetaDe('Día B - Torso')).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renombra un día', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(rutinaRecargada)
    const { onActualizada } = montar()

    await usuario.click(screen.getByRole('button', { name: 'Renombrar Día B - Torso' }))
    const campo = within(tarjetaDe('Día B - Torso')).getByRole('textbox', { name: 'Nombre del día' })
    expect(campo).toHaveValue('Día B - Torso')

    await usuario.clear(campo)
    await usuario.type(campo, 'Día B - Espalda')
    await usuario.click(screen.getByRole('button', { name: 'Guardar nombre' }))

    expect(actualizarMock).toHaveBeenCalledExactlyOnceWith(12, 6, { nombre: 'Día B - Espalda' })
    expect(onActualizada).toHaveBeenCalledExactlyOnceWith(rutinaRecargada)
    expect(screen.queryByRole('textbox', { name: 'Nombre del día' })).not.toBeInTheDocument()
  })

  it('no manda nada si el nombre no cambió y permite cancelar', async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Renombrar Día B - Torso' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar nombre' }))
    expect(screen.queryByRole('textbox', { name: 'Nombre del día' })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Renombrar Día B - Torso' }))
    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del día' }), ' bis')
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('textbox', { name: 'Nombre del día' })).not.toBeInTheDocument()

    expect(actualizarMock).not.toHaveBeenCalled()
  })

  it('mantiene abierto el formulario y muestra el error si no se pudo renombrar', async () => {
    const usuario = userEvent.setup()
    actualizarMock.mockRejectedValue(new ApiError(400, 'El nombre del día no es válido.'))
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Renombrar Día A - Piernas' }))
    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del día' }), ' extra')
    await usuario.click(screen.getByRole('button', { name: 'Guardar nombre' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El nombre del día no es válido.')
    expect(screen.getByRole('textbox', { name: 'Nombre del día' })).toHaveValue('Día A - Piernas extra')
  })

  it('pide confirmación antes de quitar un día y avisa cuántos ejercicios se quitan', async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Eliminar Día A - Piernas' }))

    const dialogo = screen.getByRole('dialog', { name: 'Eliminar día' })
    expect(dialogo).toHaveAccessibleDescription(
      '¿Querés eliminar «Día A - Piernas» de la rutina? También se eliminan sus 2 ejercicios.',
    )
    expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toHaveFocus()

    await usuario.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(quitarMock).not.toHaveBeenCalled()
  })

  it('cierra la confirmación con Escape', async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Eliminar Día B - Torso' }))
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      '¿Querés eliminar «Día B - Torso» de la rutina? El día no tiene ejercicios.',
    )

    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('quita el día al confirmar y vuelve a pedir la rutina', async () => {
    const usuario = userEvent.setup()
    quitarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(rutinaRecargada)
    const { onActualizada } = montar()

    await usuario.click(screen.getByRole('button', { name: 'Eliminar Día A - Piernas' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, eliminar día' }))

    expect(quitarMock).toHaveBeenCalledExactlyOnceWith(12, 5)
    expect(onActualizada).toHaveBeenCalledExactlyOnceWith(rutinaRecargada)
  })

  it('muestra el error dentro de la confirmación si no se pudo quitar', async () => {
    const usuario = userEvent.setup()
    quitarMock.mockRejectedValue(new ApiError(422, 'La rutina está finalizada.'))
    const { onActualizada } = montar()

    await usuario.click(screen.getByRole('button', { name: 'Eliminar Día A - Piernas' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, eliminar día' }))

    const dialogo = screen.getByRole('dialog', { name: 'Eliminar día' })
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('La rutina está finalizada.')
    expect(within(dialogo).getByRole('button', { name: 'Sí, eliminar día' })).toBeEnabled()
    expect(onActualizada).not.toHaveBeenCalled()

    // El foco vuelve a Cancelar, así Escape sigue cerrando el diálogo.
    expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await usuario.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('vuelve a pedir la rutina después de una acción sobre un ejercicio', async () => {
    const usuario = userEvent.setup()
    quitarEjercicioMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(rutinaRecargada)
    const { onActualizada } = montar()

    const diaA = tarjetaDe('Día A - Piernas')
    expect(within(diaA).getByRole('button', { name: 'Agregar ejercicio a Día A - Piernas' })).toBeInTheDocument()
    await usuario.click(within(diaA).getByRole('button', { name: 'Quitar Prensa 45°' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, quitar ejercicio' }))

    expect(quitarEjercicioMock).toHaveBeenCalledExactlyOnceWith(12, 41)
    expect(onActualizada).toHaveBeenCalledExactlyOnceWith(rutinaRecargada)
  })
})
