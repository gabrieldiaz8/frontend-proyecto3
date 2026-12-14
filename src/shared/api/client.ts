import {
  clearSession,
  getToken,
  notifySessionExpired,
} from '../../auth/session'
import type { ApiErrorBody } from '../types/api'

const BASE = import.meta.env.VITE_API_URL ?? '/api'

const RUTAS_PUBLICAS = ['/auth/login', '/cuentas']

const MENSAJE_ERROR_POR_DEFECTO = 'Ocurrió un error inesperado.'

type Opciones = Omit<RequestInit, 'body' | 'method'> & {
  method?: string
  body?: unknown
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const esRutaPublica = (path: string): boolean => {
  const ruta = path.split('?')[0]
  return RUTAS_PUBLICAS.includes(ruta)
}

const leerMensajeDeError = async (respuesta: Response): Promise<string> => {
  try {
    const cuerpo = (await respuesta.json()) as ApiErrorBody
    if (cuerpo && typeof cuerpo.error === 'string') {
      return cuerpo.error
    }
  } catch {
    // Si el cuerpo no es JSON válido, se usa el mensaje por defecto.
  }

  return MENSAJE_ERROR_POR_DEFECTO
}

export async function apiFetch<T>(
  path: string,
  opciones: Opciones = {},
): Promise<T> {
  const { method = 'GET', body, headers, ...resto } = opciones

  const cabeceras = new Headers(headers)
  const token = getToken()

  if (token !== null) {
    cabeceras.set('Authorization', `Bearer ${token}`)
  }

  let cuerpo: BodyInit | undefined

  if (body !== undefined) {
    cabeceras.set('Content-Type', 'application/json')
    cuerpo = JSON.stringify(body)
  }

  const respuesta = await fetch(`${BASE}${path}`, {
    ...resto,
    method,
    headers: cabeceras,
    body: cuerpo,
  })

  if (!respuesta.ok) {
    const mensaje = await leerMensajeDeError(respuesta)

    if (
      respuesta.status === 401 && !esRutaPublica(path) &&
      token !== null && token === getToken()
    ) {
      clearSession()
      notifySessionExpired()
    }

    throw new ApiError(respuesta.status, mensaje)
  }

  if (respuesta.status === 204) {
    return undefined as T
  }

  // Algunos 200 vienen sin cuerpo (PATCH y PUT de la estructura de la rutina): se lee una sola vez como texto.
  const texto = await respuesta.text()
  return (texto === '' ? undefined : JSON.parse(texto)) as T
}
