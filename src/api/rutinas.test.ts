import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import type { CrearRutinaResponse } from '../types/api'
import { ApiError } from './client'
import { crearRutina } from './rutinas'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('crearRutina', () => {
  it('envía POST con Bearer y el cuerpo en JSON, y devuelve el borrador creado', async () => {
    setSession({
      token: 'token-de-prueba',
      rol: 'ENTRENADOR',
      usuario: { id: 7, nombre: 'Ana', apellido: 'Pérez' },
    })
    const creada: CrearRutinaResponse = { id: 12, situacion: 'BORRADOR' }
    fetchMock.mockResolvedValue(Response.json(creada, { status: 201 }))

    await expect(
      crearRutina({
        alumno_id: 3,
        nombre: 'Hipertrofia 1',
        descripcion: 'Primer bloque',
        duracion_semanas: 4,
      }),
    ).resolves.toEqual(creada)

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/rutinas',
      expect.objectContaining({ method: 'POST' }),
    )
    const opciones = fetchMock.mock.calls[0][1]
    const cabeceras = new Headers(opciones?.headers)
    expect(cabeceras.get('Authorization')).toBe('Bearer token-de-prueba')
    expect(cabeceras.get('Content-Type')).toBe('application/json')
    expect(JSON.parse(String(opciones?.body))).toEqual({
      alumno_id: 3,
      nombre: 'Hipertrofia 1',
      descripcion: 'Primer bloque',
      duracion_semanas: 4,
    })
  })

  it('no envía la descripción cuando no se indica', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 13, situacion: 'BORRADOR' }, { status: 201 }))

    await crearRutina({ alumno_id: 3, nombre: 'Fuerza', duracion_semanas: 8 })

    const cuerpo: unknown = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
    expect(cuerpo).toEqual({ alumno_id: 3, nombre: 'Fuerza', duracion_semanas: 8 })
    expect(cuerpo).not.toHaveProperty('descripcion')
  })

  it.each([
    [403, 'No tenés acceso a este alumno.'],
    [422, 'La rutina necesita un nombre.'],
    [422, 'La duración no puede superar las 52 semanas.'],
  ])('propaga ApiError con el estado %i y el mensaje del backend', async (status, mensaje) => {
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status }))

    const creacion = crearRutina({ alumno_id: 3, nombre: '', duracion_semanas: 53 })
    await expect(creacion).rejects.toBeInstanceOf(ApiError)
    await expect(creacion).rejects.toMatchObject({ status, message: mensaje })
  })
})
