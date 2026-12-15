import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { crearRutina } from '../api/rutinas'
import type { CrearRutinaResponse } from '../../../shared/types/api'
import { NuevaRutinaPage } from './NuevaRutinaPage'

vi.mock('../api/rutinas', () => ({ crearRutina: vi.fn() }))

const crear = vi.mocked(crearRutina)

function ListaDeRutinas() {
  const { state } = useLocation()
  const nombre = (state as { nombreAlumno?: string } | null)?.nombreAlumno
  return <h1>Lista de rutinas de {nombre ?? 'sin nombre'}</h1>
}

function pantalla(nombreAlumno?: string) {
  return (
    <MemoryRouter initialEntries={['/alumnos/3/rutinas/nueva']}>
      <Routes>
        <Route
          path="/alumnos/3/rutinas/nueva"
          element={<NuevaRutinaPage alumnoId={3} nombreAlumno={nombreAlumno} />}
        />
        <Route path="/alumnos/3/rutinas" element={<ListaDeRutinas />} />
      </Routes>
    </MemoryRouter>
  )
}

function respuestaPendiente() {
  let resolver!: (respuesta: CrearRutinaResponse) => void
  const promesa = new Promise<CrearRutinaResponse>((resolve) => {
    resolver = resolve
  })
  return { promesa, entregar: (datos: CrearRutinaResponse) => act(async () => resolver(datos)) }
}

beforeEach(() => {
  crear.mockReset()
})

describe('NuevaRutinaPage', () => {
  it('muestra el formulario con el alumno y el enlace de vuelta a sus rutinas', () => {
    render(pantalla('Luis Gómez'))

    expect(screen.getByRole('heading', { name: 'Nueva rutina' })).toBeVisible()
    expect(screen.getByText('Para Luis Gómez')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Volver a las rutinas' })).toHaveAttribute(
      'href',
      '/alumnos/3/rutinas',
    )
    expect(screen.getByLabelText('Nombre')).toHaveValue('')
    expect(screen.getByLabelText('Descripción (opcional)')).toHaveValue('')
    expect(screen.getByLabelText('Duración en semanas')).toHaveValue(null)
    expect(crear).not.toHaveBeenCalled()
  })

  it('crea el borrador con los datos cargados y vuelve a la lista de rutinas del alumno', async () => {
    const usuario = userEvent.setup()
    crear.mockResolvedValue({ id: 12, situacion: 'BORRADOR' })
    render(pantalla('Luis Gómez'))

    await usuario.type(screen.getByLabelText('Nombre'), 'Hipertrofia 1')
    await usuario.type(screen.getByLabelText('Descripción (opcional)'), 'Primer bloque')
    await usuario.type(screen.getByLabelText('Duración en semanas'), '10')
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    expect(crear).toHaveBeenCalledExactlyOnceWith({
      alumno_id: 3,
      nombre: 'Hipertrofia 1',
      descripcion: 'Primer bloque',
      duracion_semanas: 10,
    })
    expect(
      await screen.findByRole('heading', { name: 'Lista de rutinas de Luis Gómez' }),
    ).toBeVisible()
  })

  it('una duración sugerida completa el campo, queda marcada y se puede cambiar a mano', async () => {
    const usuario = userEvent.setup()
    render(pantalla())

    const sugerencias = screen.getByRole('group', { name: 'Duraciones sugeridas' })
    expect(sugerencias).toBeVisible()
    await usuario.click(screen.getByRole('button', { name: '8 semanas' }))

    const campo = screen.getByLabelText('Duración en semanas')
    expect(campo).toHaveValue(8)
    expect(screen.getByRole('button', { name: '8 semanas' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '4 semanas' })).toHaveAttribute('aria-pressed', 'false')

    await usuario.clear(campo)
    await usuario.type(campo, '6')
    expect(campo).toHaveValue(6)
    expect(screen.getByRole('button', { name: '8 semanas' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('no envía la descripción si quedó vacía o solo con espacios', async () => {
    const usuario = userEvent.setup()
    crear.mockResolvedValue({ id: 13, situacion: 'BORRADOR' })
    render(pantalla())

    await usuario.type(screen.getByLabelText('Nombre'), 'Fuerza')
    await usuario.type(screen.getByLabelText('Descripción (opcional)'), '   ')
    await usuario.click(screen.getByRole('button', { name: '12 semanas' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    expect(crear).toHaveBeenCalledExactlyOnceWith({
      alumno_id: 3,
      nombre: 'Fuerza',
      duracion_semanas: 12,
    })
  })

  it('no valida las reglas en el cliente: envía igual y deja que responda la API', async () => {
    const usuario = userEvent.setup()
    crear.mockRejectedValue(new ApiError(422, 'La rutina necesita un nombre.'))
    render(pantalla())

    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    expect(crear).toHaveBeenCalledExactlyOnceWith({ alumno_id: 3, nombre: '', duracion_semanas: 0 })
    expect(await screen.findByRole('alert')).toHaveTextContent('La rutina necesita un nombre.')
  })

  it('muestra el error de la API, conserva lo cargado y permite reintentar', async () => {
    const usuario = userEvent.setup()
    crear
      .mockRejectedValueOnce(new ApiError(422, 'La duración no puede superar las 52 semanas.'))
      .mockResolvedValueOnce({ id: 14, situacion: 'BORRADOR' })
    render(pantalla('Luis Gómez'))

    await usuario.type(screen.getByLabelText('Nombre'), 'Hipertrofia 2')
    await usuario.type(screen.getByLabelText('Duración en semanas'), '60')
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La duración no puede superar las 52 semanas.',
    )
    expect(screen.getByLabelText('Nombre')).toHaveValue('Hipertrofia 2')
    expect(screen.getByLabelText('Duración en semanas')).toHaveValue(60)
    expect(screen.getByRole('heading', { name: 'Nueva rutina' })).toBeVisible()

    const campo = screen.getByLabelText('Duración en semanas')
    await usuario.clear(campo)
    await usuario.type(campo, '12')
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    expect(crear).toHaveBeenCalledTimes(2)
    expect(
      await screen.findByRole('heading', { name: 'Lista de rutinas de Luis Gómez' }),
    ).toBeVisible()
  })

  it('muestra un mensaje genérico ante un error que no viene de la API', async () => {
    const usuario = userEvent.setup()
    crear.mockRejectedValue(new TypeError('Failed to fetch'))
    render(pantalla())

    await usuario.type(screen.getByLabelText('Nombre'), 'Fuerza')
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo crear la rutina. Intentá de nuevo.',
    )
  })

  it('bloquea el formulario mientras guarda y no envía dos veces', async () => {
    const usuario = userEvent.setup()
    const respuesta = respuestaPendiente()
    crear.mockReturnValue(respuesta.promesa)
    render(pantalla())

    await usuario.type(screen.getByLabelText('Nombre'), 'Fuerza')
    await usuario.click(screen.getByRole('button', { name: '4 semanas' }))
    const formulario = screen.getByRole('button', { name: 'Guardar borrador' }).closest('form')!
    await act(async () => {
      formulario.requestSubmit()
      formulario.requestSubmit()
    })

    expect(crear).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Guardando...' })).toBeDisabled()
    expect(screen.getByLabelText('Nombre')).toBeDisabled()
    expect(screen.getByLabelText('Duración en semanas')).toBeDisabled()
    expect(screen.getByRole('button', { name: '8 semanas' })).toBeDisabled()

    await respuesta.entregar({ id: 15, situacion: 'BORRADOR' })
    expect(await screen.findByRole('heading', { name: /Lista de rutinas/ })).toBeVisible()
  })
})
