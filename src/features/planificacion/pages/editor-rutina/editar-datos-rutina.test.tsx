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

  it('pide confirmación al acortar y no envía cambios si se cancela', async () => {
    const usuario = userEvent.setup()
    const confirmacion = vi.spyOn(window, 'confirm').mockReturnValue(false)

    render(<EditarDatosRutina rutina={rutina} onGuardada={vi.fn()} />)
    await usuario.click(screen.getByRole('button', { name: 'Editar datos de la rutina' }))
    fireEvent.change(screen.getByLabelText('Duración en semanas'), {
      target: { value: '2' },
    })
    await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(confirmacion).toHaveBeenCalledOnce()
    expect(modificarMock).not.toHaveBeenCalled()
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
