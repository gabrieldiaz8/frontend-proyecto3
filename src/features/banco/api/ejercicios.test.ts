import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../../auth/session'
import { ApiError } from '../../../shared/api/client'
import { buscarEjercicios, listarGruposMusculares } from './ejercicios'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const urlLlamada = () => fetchMock.mock.calls[0][0]

describe('listarGruposMusculares', () => {
  it('pide los grupos por GET con Bearer y los devuelve', async () => {
    setSession({
      token: 'token-de-prueba',
      rol: 'ENTRENADOR',
      usuario: { id: 7, nombre: 'Ana', apellido: 'Pérez' },
    })
    fetchMock.mockResolvedValue(Response.json(['Pecho', 'Espalda']))

    await expect(listarGruposMusculares()).resolves.toEqual(['Pecho', 'Espalda'])
    expect(urlLlamada()).toBe('/api/grupos-musculares')
    const opciones = fetchMock.mock.calls[0][1]
    expect(opciones?.method).toBe('GET')
    expect(new Headers(opciones?.headers).get('Authorization')).toBe('Bearer token-de-prueba')
  })
})

describe('buscarEjercicios', () => {
  it('sin filtros pide el banco completo', async () => {
    fetchMock.mockResolvedValue(Response.json([]))

    await buscarEjercicios()

    expect(urlLlamada()).toBe('/api/ejercicios')
  })

  it('envía nombre y grupo, en ese orden y codificados', async () => {
    const ejercicios = [{ id: 1, nombre: 'Press banca', grupo_muscular: 'Pecho' }]
    fetchMock.mockResolvedValue(Response.json(ejercicios))

    await expect(
      buscarEjercicios({ nombre: '  press & co ', grupo_muscular: 'Glúteos' }),
    ).resolves.toEqual(ejercicios)

    expect(urlLlamada()).toBe(
      `/api/ejercicios?nombre=${encodeURIComponent('press & co')}&grupo_muscular=${encodeURIComponent('Glúteos')}`,
    )
  })

  it.each([
    [{ nombre: '   ', grupo_muscular: '' }, '/api/ejercicios'],
    [{ nombre: '', grupo_muscular: 'Pecho' }, '/api/ejercicios?grupo_muscular=Pecho'],
    [{ nombre: 'remo' }, '/api/ejercicios?nombre=remo'],
  ])('no envía los filtros vacíos (%o)', async (filtros, url) => {
    fetchMock.mockResolvedValue(Response.json([]))

    await buscarEjercicios(filtros)

    expect(urlLlamada()).toBe(url)
  })

  it('propaga ApiError con el mensaje del backend', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: 'No tenés permiso para esta acción.' }, { status: 403 }),
    )

    const busqueda = buscarEjercicios()
    await expect(busqueda).rejects.toBeInstanceOf(ApiError)
    await expect(busqueda).rejects.toMatchObject({
      status: 403,
      message: 'No tenés permiso para esta acción.',
    })
  })
})
