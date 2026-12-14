import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../../auth/session'
import type { EjercicioProgresionResponse, ProgresionResponse } from '../../../shared/types/api'
import { ApiError } from '../../../shared/api/client'
import { consultarProgresion, listarEjerciciosConPeso } from './progresion'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('listarEjerciciosConPeso', () => {
  it('consulta los ejercicios propios y conserva los nombres nulos y el orden', async () => {
    const ejercicios: EjercicioProgresionResponse[] = [
      { ejercicio_id: 9, nombre: 'Sentadilla' },
      { ejercicio_id: 8, nombre: null },
    ]
    fetchMock.mockResolvedValue(Response.json(ejercicios))

    await expect(listarEjerciciosConPeso()).resolves.toEqual(ejercicios)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/progresion/ejercicios')
  })

  it('envía el ID del alumno, reutiliza el Bearer y conserva un listado vacío', async () => {
    setSession({
      token: 'token-de-prueba',
      rol: 'ENTRENADOR',
      usuario: { id: 7, nombre: 'Ana', apellido: 'Pérez' },
    })
    fetchMock.mockResolvedValue(Response.json([]))

    await expect(listarEjerciciosConPeso(15)).resolves.toEqual([])
    const [url, opciones] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/progresion/ejercicios?alumno_id=15')
    expect(new Headers(opciones?.headers).get('Authorization')).toBe(
      'Bearer token-de-prueba',
    )
  })

  it('propaga ApiError con el estado y mensaje del listado', async () => {
    const mensaje = 'No tenés acceso a este alumno.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 403 }))

    const consulta = listarEjerciciosConPeso(15)
    await expect(consulta).rejects.toBeInstanceOf(ApiError)
    await expect(consulta).rejects.toMatchObject({ status: 403, message: mensaje })
  })
})

describe('consultarProgresion', () => {
  it('consulta la progresión propia y conserva nombre nulo, fechas, orden y peso cero', async () => {
    const progresion: ProgresionResponse = {
      ejercicio: { id: 8, nombre: null },
      puntos: [
        { fecha: '2026-12-04', peso_maximo: 22.5 },
        { fecha: '2026-12-06', peso_maximo: 0 },
      ],
    }
    fetchMock.mockResolvedValue(Response.json(progresion))

    await expect(consultarProgresion(8)).resolves.toEqual(progresion)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/progresion?ejercicio_id=8')
  })

  it('consulta la progresión de un alumno y conserva un arreglo de puntos vacío', async () => {
    const progresion: ProgresionResponse = {
      ejercicio: { id: 8, nombre: 'Sentadilla' },
      puntos: [],
    }
    fetchMock.mockResolvedValue(Response.json(progresion))

    await expect(consultarProgresion(8, 15)).resolves.toEqual(progresion)
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/progresion?ejercicio_id=8&alumno_id=15',
    )
  })

  it('propaga ApiError con el estado y mensaje de la consulta', async () => {
    const mensaje = 'El ejercicio no existe en el banco.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 404 }))

    const consulta = consultarProgresion(8, 15)
    await expect(consulta).rejects.toBeInstanceOf(ApiError)
    await expect(consulta).rejects.toMatchObject({ status: 404, message: mensaje })
  })
})
