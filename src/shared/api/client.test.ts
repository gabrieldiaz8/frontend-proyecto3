import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AUTH_UNAUTHORIZED_EVENT,
  getToken,
  getUsuario,
  leerSesionPersistida,
  setSession,
} from '../../auth/session'
import { ApiError, apiFetch } from './client'

let fetchMock = vi.fn()

const respuestaMock = (status: number, body?: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(body === undefined ? '' : JSON.stringify(body)),
  }) as unknown as Response

const sesionDePrueba = () =>
  setSession({
    token: 'token-123',
    rol: 'ENTRENADOR',
    usuario: { id: 1, nombre: 'Ana', apellido: 'Pérez' },
  })

const initDeLaLlamada = (): RequestInit =>
  fetchMock.mock.calls[0][1] as RequestInit

beforeEach(() => {
  localStorage.clear()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiFetch', () => {
  it('construye la URL con la base /api', async () => {
    fetchMock.mockResolvedValue(respuestaMock(200, []))

    await apiFetch<unknown[]>('/alumnos')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/alumnos')
  })

  it('adjunta el Bearer cuando hay token en la sesión', async () => {
    sesionDePrueba()
    fetchMock.mockResolvedValue(respuestaMock(200, []))

    await apiFetch('/alumnos')

    const cabeceras = new Headers(initDeLaLlamada().headers)
    expect(cabeceras.get('Authorization')).toBe('Bearer token-123')
  })

  it('serializa el body como JSON y setea Content-Type', async () => {
    fetchMock.mockResolvedValue(respuestaMock(201, {}))

    await apiFetch('/cuentas', {
      method: 'POST',
      body: { email: 'ana@example.com', password: 'secreta', dni: '12345678' },
    })

    const init = initDeLaLlamada()
    expect(init.method).toBe('POST')
    expect(init.body).toBe(
      JSON.stringify({
        email: 'ana@example.com',
        password: 'secreta',
        dni: '12345678',
      }),
    )
    expect(new Headers(init.headers).get('Content-Type')).toBe(
      'application/json',
    )
  })

  it('lanza ApiError con el mensaje textual del backend', async () => {
    fetchMock.mockResolvedValue(
      respuestaMock(422, { error: 'El DNI ya tiene cuenta.' }),
    )

    let capturado: unknown

    try {
      await apiFetch('/cuentas', { method: 'POST', body: {} })
    } catch (error) {
      capturado = error
    }

    expect(capturado).toBeInstanceOf(ApiError)
    expect(capturado).toMatchObject({
      status: 422,
      message: 'El DNI ya tiene cuenta.',
    })
  })

  it('en un 401 normal limpia la sesión y dispara auth:unauthorized', async () => {
    sesionDePrueba()
    const manejador = vi.fn()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)
    fetchMock.mockResolvedValue(
      respuestaMock(401, { error: 'No autenticado.' }),
    )

    await expect(apiFetch('/alumnos')).rejects.toMatchObject({ status: 401 })

    expect(getToken()).toBeNull()
    expect(manejador).toHaveBeenCalledTimes(1)
    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)
  })

  it('conserva la sesión nueva cuando una solicitud anterior recibe un 401 tardío', async () => {
    sesionDePrueba()
    let resolver!: (respuesta: Response) => void
    const promise = new Promise<Response>((resolve) => { resolver = resolve })
    fetchMock.mockReturnValueOnce(promise)
    const manejador = vi.fn()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)

    try {
      const solicitudAnterior = apiFetch('/alumnos')
      expect(new Headers(initDeLaLlamada().headers).get('Authorization')).toBe('Bearer token-123')
      const sesionNueva = {
        token: 'token-sesion-nueva',
        rol: 'ENTRENADOR',
        usuario: { id: 2, nombre: 'Luis', apellido: 'Gómez' },
      } as const
      setSession(sesionNueva)
      resolver(respuestaMock(401, { error: 'No autenticado.' }))

      await expect(solicitudAnterior).rejects.toMatchObject({ status: 401 })
      expect(getToken()).toBe(sesionNueva.token)
      expect(getUsuario()).toEqual(sesionNueva.usuario)
      expect(manejador).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)
    }
  })

  it('en un 401 de /auth/login no limpia sesión ni dispara el evento', async () => {
    sesionDePrueba()
    const manejador = vi.fn()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)
    fetchMock.mockResolvedValue(
      respuestaMock(401, { error: 'Credenciales inválidas.' }),
    )

    await expect(
      apiFetch('/auth/login', {
        method: 'POST',
        body: { email: 'ana@example.com', password: 'incorrecta' },
      }),
    ).rejects.toMatchObject({
      status: 401,
      message: 'Credenciales inválidas.',
    })

    expect(getToken()).toBe('token-123')
    expect(manejador).not.toHaveBeenCalled()
    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)
  })

  it('devuelve un 401 de /cuentas sin invalidar la sesión previa', async () => {
    sesionDePrueba()
    const sesionPrevia = leerSesionPersistida()
    const manejador = vi.fn()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)
    fetchMock.mockResolvedValueOnce(
      respuestaMock(401, { error: 'No se pudo crear la cuenta.' }),
    )

    try {
      const operacion = apiFetch('/cuentas', { method: 'POST', body: {} })
      await expect(operacion).rejects.toBeInstanceOf(ApiError)
      await expect(operacion).rejects.toMatchObject({
        status: 401,
        message: 'No se pudo crear la cuenta.',
      })

      expect(sesionPrevia).not.toBeNull()
      expect(leerSesionPersistida()).toEqual(sesionPrevia)
      expect(manejador).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, manejador)
    }
  })

  it('maneja 204 sin intentar parsear JSON', async () => {
    const json = vi.fn()
    fetchMock.mockResolvedValue({
      ok: true,
      status: 204,
      json,
    } as unknown as Response)

    await expect(apiFetch('/alumnos', { method: 'DELETE' })).resolves.toBe(
      undefined,
    )
    expect(json).not.toHaveBeenCalled()
  })

  it('devuelve undefined en un 200 sin cuerpo', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }))

    await expect(
      apiFetch('/rutinas/12/dias/5', { method: 'PATCH', body: { orden: 2 } }),
    ).resolves.toBeUndefined()
  })
})

describe('sesión', () => {
  it('devuelve null y limpia si tp3.usuario contiene basura', () => {
    localStorage.setItem('tp3.token', 'token-123')
    localStorage.setItem('tp3.usuario', '{esto-no-es-json')

    expect(getUsuario()).toBeNull()
    expect(localStorage.getItem('tp3.token')).toBeNull()
  })
})
