import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../auth/session'
import type { RegistroListadoResponse } from '../types/api'
import { ApiError } from './client'
import { listarRegistros } from './registros'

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
