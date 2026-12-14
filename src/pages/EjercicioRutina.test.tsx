import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../api/client'
import { actualizarEjercicio, quitarEjercicio } from '../api/rutinas'
import type { EjercicioRutinaResponse } from '../types/api'
import type { Escribir } from './DiasRutina'
import { EjercicioRutina } from './EjercicioRutina'

vi.mock('../api/rutinas')

const actualizarMock = vi.mocked(actualizarEjercicio)
const quitarMock = vi.mocked(quitarEjercicio)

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
  }> = {},
) => {
  const escribir = escribirDePrueba()
  render(
    <EjercicioRutina
      editable={props.editable ?? true}
      ejercicio={props.ejercicio ?? sentadilla()}
      escribir={escribir}
      esPrimero={props.esPrimero ?? false}
      esUltimo={props.esUltimo ?? false}
      ocupado={props.ocupado ?? false}
      rutinaId={12}
      semana={1}
    />,
  )
  return { escribir }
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

  it('quita el ejercicio sin pedir confirmación', async () => {
    const usuario = userEvent.setup()
    quitarMock.mockResolvedValue(undefined)
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Quitar Sentadilla' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(quitarMock).toHaveBeenCalledExactlyOnceWith(12, 40)
  })

  it('muestra un mensaje genérico si no se pudo quitar', async () => {
    const usuario = userEvent.setup()
    quitarMock.mockRejectedValue(new TypeError('Failed to fetch'))
    montar()

    await usuario.click(screen.getByRole('button', { name: 'Quitar Sentadilla' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo quitar el ejercicio.')
  })

  it('deshabilita las acciones mientras otra escritura está en curso', () => {
    montar({ ocupado: true })

    for (const nombre of ['Subir', 'Bajar', 'Editar', 'Quitar']) {
      expect(screen.getByRole('button', { name: `${nombre} Sentadilla` })).toBeDisabled()
    }
  })
})
