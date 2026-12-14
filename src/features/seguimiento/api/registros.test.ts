import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../../auth/session'
import type { RegistroDetalleResponse, RegistroListadoResponse } from '../../../shared/types/api'
import { ApiError } from '../../../shared/api/client'
import { listarRegistros, obtenerDetalleRegistro } from './registros'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('listarRegistros', () => {
  it('consulta los registros propios y conserva los datos y el orden del proveedor', async () => {
    const registros: RegistroListadoResponse[] = [
      { id: 82, fecha: '2026-12-04', dia_nombre: 'Día Pierna', rutina_nombre: 'Hipertrofia' },
      { id: 80, fecha: '2026-12-04', dia_nombre: null, rutina_nombre: null },
      { id: 95, fecha: '2026-12-01', dia_nombre: null, rutina_nombre: 'Fuerza' },
    ]
    fetchMock.mockResolvedValue(Response.json(registros))

    await expect(listarRegistros()).resolves.toEqual(registros)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/registros',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('envía el ID del alumno y el Bearer y conserva un listado vacío', async () => {
    setSession({
      token: 'token-de-prueba',
      rol: 'ENTRENADOR',
      usuario: { id: 7, nombre: 'Ana', apellido: 'Pérez' },
    })
    fetchMock.mockResolvedValue(Response.json([]))

    await expect(listarRegistros(15)).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/registros?alumno_id=15',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer token-de-prueba',
    )
  })

  it('propaga ApiError con el estado y el mensaje del backend', async () => {
    const mensaje = 'No tenés acceso a este alumno.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 403 }))

    const consulta = listarRegistros(15)
    await expect(consulta).rejects.toBeInstanceOf(ApiError)
    await expect(consulta).rejects.toMatchObject({ status: 403, message: mensaje })
  })
})

describe('obtenerDetalleRegistro', () => {
  it('consulta con Bearer y conserva íntegramente la copia histórica y lo realizado', async () => {
    setSession({
      token: 'token-de-prueba',
      rol: 'ALUMNO',
      usuario: { id: 15, nombre: 'Luis', apellido: 'Gómez' },
    })
    const detalle: RegistroDetalleResponse = {
      id: 25,
      fecha: '2026-12-04',
      dia: { id: 4, nombre: null },
      rutina_nombre: null,
      observacion_general: 'Entrenamiento sin molestias.',
      ejercicios: [
        {
          ejercicio_rutina_id: 31,
          ejercicio: { id: 8, nombre: null },
          observacion: null,
          plan: {
            semana: 3,
            rir: 0,
            series: [{ numero: 1, repeticiones: 10 }, { numero: 3, repeticiones: 8 }],
          },
          series: [
            { numero: 2, peso: 0, repeticiones: 12 },
            { numero: 3, peso: null, repeticiones: null },
          ],
        },
        {
          ejercicio_rutina_id: 22,
          ejercicio: { id: 12, nombre: 'Remo' },
          observacion: 'Ajusté la técnica.',
          plan: null,
          series: [{ numero: 1, peso: 20, repeticiones: 8 }],
        },
        {
          ejercicio_rutina_id: 19,
          ejercicio: { id: 6, nombre: 'Press' },
          observacion: null,
          plan: { semana: 3, rir: null, series: [] },
          series: [],
        },
      ],
    }
    fetchMock.mockResolvedValue(Response.json(detalle))

    await expect(obtenerDetalleRegistro(25)).resolves.toEqual(detalle)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/registros/25',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer token-de-prueba',
    )
  })

  it.each([
    [403, 'No tenés acceso a este alumno.'],
    [404, 'El registro no existe.'],
  ])('propaga ApiError con el estado %i y el mensaje del backend', async (status, mensaje) => {
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status }))

    const consulta = obtenerDetalleRegistro(25)
    await expect(consulta).rejects.toBeInstanceOf(ApiError)
    await expect(consulta).rejects.toMatchObject({ status, message: mensaje })
  })
})
