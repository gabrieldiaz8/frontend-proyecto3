import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../../../../shared/api/client'
import { configurarRir, obtenerRutina } from '../../api/rutinas'
import type { RutinaCompletaResponse } from '../../../../shared/types/api'
import { RirSemana } from './RirSemana'

vi.mock('../../api/rutinas')

const configurarMock = vi.mocked(configurarRir)
const obtenerMock = vi.mocked(obtenerRutina)

const rutinaDePrueba = (cambios: Partial<RutinaCompletaResponse> = {}): RutinaCompletaResponse => ({
  id: 12,
  alumno_id: 3,
  nombre: 'Hipertrofia 1',
  descripcion: null,
  situacion: 'VIGENTE',
  duracion_semanas: 4,
  fecha_inicio: '2026-12-07',
  fecha_fin: '2027-01-03',
  fecha_inicio_fijada: false,
  semanas: [{ numero: 1, rir: 2 }],
  dias: [],
  ...cambios,
})

const recargada = rutinaDePrueba({ nombre: 'Recargada' })

const montar = (rutina = rutinaDePrueba(), semana = 1) => {
  const onActualizada = vi.fn()
  const onEditandoChange = vi.fn()
  render(
    <RirSemana
      onActualizada={onActualizada}
      onEditandoChange={onEditandoChange}
      rutina={rutina}
      semana={semana}
    />,
  )
  return { onActualizada, onEditandoChange }
}

const abrir = async (usuario: ReturnType<typeof userEvent.setup>, semana = 1) => {
  await usuario.click(screen.getByRole('button', { name: `Editar RIR de la semana ${semana}` }))
  return screen.getByRole('spinbutton', { name: `RIR de la semana ${semana}` })
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('RirSemana', () => {
  it('muestra el RIR de la semana', () => {
    montar()
    expect(screen.getByText(/RIR de la semana/)).toHaveTextContent('RIR de la semana: 2')
  })

  it('muestra "Sin definir" en una semana sin RIR', () => {
    montar(rutinaDePrueba(), 3)
    expect(screen.getByText(/RIR de la semana/)).toHaveTextContent('RIR de la semana: Sin definir')
  })

  it('no ofrece editar el RIR de una rutina finalizada', () => {
    montar(rutinaDePrueba({ situacion: 'FINALIZADA' }))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('guarda el RIR nuevo, vuelve a pedir la rutina y cierra el formulario', async () => {
    const usuario = userEvent.setup()
    configurarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(recargada)
    const { onActualizada, onEditandoChange } = montar()

    const campo = await abrir(usuario)
    expect(campo).toHaveValue(2)
    expect(onEditandoChange).toHaveBeenLastCalledWith(true)

    await usuario.clear(campo)
    await usuario.type(campo, '3')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(configurarMock).toHaveBeenCalledExactlyOnceWith(12, 1, { rir: 3 })
    expect(obtenerMock).toHaveBeenCalledExactlyOnceWith(12)
    expect(onActualizada).toHaveBeenCalledExactlyOnceWith(recargada)
    expect(onEditandoChange).toHaveBeenLastCalledWith(false)
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
  })

  it('manda null al vaciar el campo', async () => {
    const usuario = userEvent.setup()
    configurarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(recargada)
    montar()

    await usuario.clear(await abrir(usuario))
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(configurarMock).toHaveBeenCalledExactlyOnceWith(12, 1, { rir: null })
  })

  it('acepta RIR 0 en una semana que no tenía', async () => {
    const usuario = userEvent.setup()
    configurarMock.mockResolvedValue(undefined)
    obtenerMock.mockResolvedValue(recargada)
    montar(rutinaDePrueba(), 2)

    const campo = await abrir(usuario, 2)
    expect(campo).toHaveValue(null)
    await usuario.type(campo, '0')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(configurarMock).toHaveBeenCalledExactlyOnceWith(12, 2, { rir: 0 })
  })

  it('no manda nada si el RIR no cambió y permite cancelar', async () => {
    const usuario = userEvent.setup()
    const { onEditandoChange } = montar()

    await abrir(usuario)
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()

    await usuario.type(await abrir(usuario), '5')
    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
    expect(screen.getByText(/RIR de la semana/)).toHaveTextContent('RIR de la semana: 2')

    expect(configurarMock).not.toHaveBeenCalled()
    expect(onEditandoChange).toHaveBeenLastCalledWith(false)
  })

  it('mantiene el formulario abierto y muestra el error del back', async () => {
    const usuario = userEvent.setup()
    const mensaje = 'El RIR debe ser un número entero mayor o igual a 0.'
    configurarMock.mockRejectedValue(new ApiError(422, mensaje))
    const { onActualizada, onEditandoChange } = montar()

    const campo = await abrir(usuario)
    await usuario.clear(campo)
    await usuario.type(campo, '-1')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
    expect(screen.getByRole('spinbutton', { name: 'RIR de la semana 1' })).toHaveValue(-1)
    expect(onActualizada).not.toHaveBeenCalled()
    expect(onEditandoChange).toHaveBeenLastCalledWith(true)
  })

  it('muestra un mensaje genérico si el error no viene de la API', async () => {
    const usuario = userEvent.setup()
    configurarMock.mockRejectedValue(new TypeError('Failed to fetch'))
    montar()

    await usuario.type(await abrir(usuario), '1')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar el RIR.')
  })

  it('avisa si se guardó pero no se pudo volver a pedir la rutina', async () => {
    const usuario = userEvent.setup()
    configurarMock.mockResolvedValue(undefined)
    obtenerMock.mockRejectedValue(new ApiError(500, 'Error interno'))
    montar()

    await usuario.type(await abrir(usuario), '1')
    await usuario.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Se guardó el cambio, pero no se pudo actualizar la rutina mostrada. Recargá la página para verla.',
    )
  })
})
