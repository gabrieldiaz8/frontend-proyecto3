import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../shared/api/client'
import { modificarRutina, obtenerRutina } from '../../api/rutinas'
import type { RutinaCompletaResponse } from '../../../../shared/types/api'
import { EditarDatosRutina } from './EditarDatosRutina'

vi.mock('../../api/rutinas', () => ({
  modificarRutina: vi.fn(),
  obtenerRutina: vi.fn(),
}))

const modificarMock = vi.mocked(modificarRutina)
const obtenerMock = vi.mocked(obtenerRutina)

const rutina: RutinaCompletaResponse = {
  id: 12,
  alumno_id: 3,
  nombre: 'Hipertrofia 1',
  descripcion: 'Bloque inicial',
  situacion: 'VIGENTE',
  duracion_semanas: 4,
  fecha_inicio: '2026-12-07',
  fecha_fin: '2027-01-03',
  fecha_inicio_fijada: false,
  semanas: [],
  dias: [],
}

beforeEach(() => {
  modificarMock.mockReset()
  obtenerMock.mockReset()
})

describe('EditarDatosRutina (US-10)', () => {
  it('envía solo los campos modificados y vuelve a consultar la rutina', async () => {
    const usuario = userEvent.setup()
    const actualizada = { ...rutina, nombre: 'Fuerza' }
    modificarMock.mockResolvedValue(actualizada)
    obtenerMock.mockResolvedValue(actualizada)
    const onGuardada = vi.fn()

    render(<EditarDatosRutina rutina={rutina} onGuardada={onGuardada} />)
    await usuario.click(screen.getByRole('button', { name: 'Editar datos de la rutina' }))
    await usuario.clear(screen.getByLabelText('Nombre'))
    await usuario.type(screen.getByLabelText('Nombre'), 'Fuerza')
    await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(modificarMock).toHaveBeenCalledExactlyOnceWith(12, { nombre: 'Fuerza' })
    expect(obtenerMock).toHaveBeenCalledExactlyOnceWith(12)
    expect(onGuardada).toHaveBeenCalledExactlyOnceWith(actualizada, undefined)
  })

  it('pide confirmación en la página al acortar y no envía cambios si se vuelve', async () => {
    const usuario = userEvent.setup()
    const confirmacionNativa = vi.spyOn(window, 'confirm')

    render(<EditarDatosRutina rutina={rutina} onGuardada={vi.fn()} />)
    await usuario.click(screen.getByRole('button', { name: 'Editar datos de la rutina' }))
    fireEvent.change(screen.getByLabelText('Duración en semanas'), {
      target: { value: '2' },
    })
    await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    const aviso = screen.getByRole('alertdialog', { name: 'Acortar la rutina a 2 semanas' })
    expect(aviso).toHaveTextContent('Se descartará la configuración de las semanas que quedan fuera')
    expect(screen.getByRole('button', { name: 'Volver' })).toHaveFocus()
    expect(confirmacionNativa).not.toHaveBeenCalled()

    await usuario.click(screen.getByRole('button', { name: 'Volver' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(modificarMock).not.toHaveBeenCalled()
    confirmacionNativa.mockRestore()
  })

  it('acorta la duración al confirmar el aviso', async () => {
    const usuario = userEvent.setup()
    const actualizada = { ...rutina, duracion_semanas: 2 }
    modificarMock.mockResolvedValue(actualizada)
    obtenerMock.mockResolvedValue(actualizada)
    const onGuardada = vi.fn()

    render(<EditarDatosRutina rutina={rutina} onGuardada={onGuardada} />)
    await usuario.click(screen.getByRole('button', { name: 'Editar datos de la rutina' }))
    fireEvent.change(screen.getByLabelText('Duración en semanas'), {
      target: { value: '2' },
    })
    await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, acortar y guardar' }))

    expect(modificarMock).toHaveBeenCalledExactlyOnceWith(12, { duracion_semanas: 2 })
    expect(onGuardada).toHaveBeenCalledExactlyOnceWith(actualizada, undefined)
  })

  it('no bloquea el envío con la validación del navegador y muestra el error del back', async () => {
    const usuario = userEvent.setup()
    modificarMock.mockRejectedValue(new ApiError(400, 'La duración debe ser de al menos 1 semana.'))

    render(<EditarDatosRutina rutina={rutina} onGuardada={vi.fn()} />)
    await usuario.click(screen.getByRole('button', { name: 'Editar datos de la rutina' }))
    fireEvent.change(screen.getByLabelText('Duración en semanas'), {
      target: { value: '5' },
    })
    const guardar = screen.getByRole('button', { name: 'Guardar cambios' })
    expect(guardar.closest('form')).toHaveAttribute('novalidate')
    await usuario.click(guardar)

    expect(await screen.findByRole('alert')).toHaveTextContent('La duración debe ser de al menos 1 semana.')
  })

  it('muestra el mensaje textual de validación del backend', async () => {
    const usuario = userEvent.setup()
    modificarMock.mockRejectedValue(new ApiError(422, 'La duración no es válida.'))

    render(<EditarDatosRutina rutina={rutina} onGuardada={vi.fn()} />)
    await usuario.click(screen.getByRole('button', { name: 'Editar datos de la rutina' }))
    await usuario.clear(screen.getByLabelText('Nombre'))
    await usuario.type(screen.getByLabelText('Nombre'), 'Fuerza')
    await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La duración no es válida.')
  })

  it('no permite editar una rutina finalizada', () => {
    render(
      <EditarDatosRutina
        rutina={{ ...rutina, situacion: 'FINALIZADA' }}
        onGuardada={vi.fn()}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Editar datos de la rutina' })).not.toBeInTheDocument()
  })
})
