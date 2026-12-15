import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../../auth/session'
import type { MiRutinaResponse, RutinaVigenteResponse } from '../../../shared/types/api'
import { ApiError } from '../../../shared/api/client'
import { consultarMiRutina } from './mi-rutina'

const fetchMock = vi.fn<typeof fetch>()
const rutina: RutinaVigenteResponse = {
  id: 12,
  nombre: 'Fuerza',
  descripcion: null,
  fecha_inicio: '2026-12-01',
  fecha_fin: '2026-12-28',
  duracion_semanas: 4,
  semana_actual: 2,
  rir: 0,
  dias: [
    {
      id: 9,
      nombre: 'Tren inferior',
      orden: 1,
      ejercicios: [
        {
          ejercicio_rutina_id: 31,
          ejercicio: { id: 8, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
          orden: 1,
          descanso_segundos: null,
          indicaciones: null,
          series: [{ numero: 1, repeticiones: 10 }, { numero: 2, repeticiones: 8 }],
        },
        {
          ejercicio_rutina_id: 26,
          ejercicio: { id: 4, nombre: 'Prensa', grupo_muscular: 'Piernas' },
          orden: 2,
          descanso_segundos: 90,
          indicaciones: 'Controlá la bajada.',
          series: [],
        },
      ],
    },
    { id: 5, nombre: 'Tren superior', orden: 2, ejercicios: [] },
  ],
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('consultarMiRutina', () => {
  it('consulta con GET y Bearer, sin parámetros, y acepta un alumno sin rutina vigente', async () => {
    setSession({
      token: 'token-de-prueba',
      rol: 'ALUMNO',
      usuario: { id: 15, nombre: 'Luis', apellido: 'Gómez' },
    })
    fetchMock.mockResolvedValue(Response.json({ rutina: null }))

    await expect(consultarMiRutina()).resolves.toEqual({ rutina: null })
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/mi-rutina',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer token-de-prueba',
    )
  })

  it.each([0, null])('conserva la rutina y el orden de la planificación con RIR %s', async (rir) => {
    const respuesta: MiRutinaResponse = { rutina: { ...rutina, rir } }
    fetchMock.mockResolvedValue(Response.json(respuesta))

    await expect(consultarMiRutina()).resolves.toEqual(respuesta)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    [401, 'Necesitás iniciar sesión.'],
    [403, 'No tenés permiso para realizar esta acción.'],
  ])('propaga ApiError con el estado %i y el mensaje recibido', async (status, mensaje) => {
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status }))

    const consulta = consultarMiRutina()
    await expect(consulta).rejects.toBeInstanceOf(ApiError)
    await expect(consulta).rejects.toMatchObject({ status, message: mensaje })
  })
})
