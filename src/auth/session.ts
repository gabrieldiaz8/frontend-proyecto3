import type { AuthResponse, Rol, Usuario } from '../types/api'

const TOKEN_KEY = 'tp3.token'
const ROL_KEY = 'tp3.rol'
const USUARIO_KEY = 'tp3.usuario'

export const AUTH_UNAUTHORIZED_EVENT = 'auth:unauthorized'

const esRolValido = (valor: string | null): valor is Rol =>
  valor === 'ENTRENADOR' || valor === 'ALUMNO'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getRol(): Rol | null {
  const rol = localStorage.getItem(ROL_KEY)
  return esRolValido(rol) ? rol : null
}

export function getUsuario(): Usuario | null {
  const crudo = localStorage.getItem(USUARIO_KEY)

  if (crudo === null) {
    return null
  }

  try {
    const parseado: unknown = JSON.parse(crudo)

    if (typeof parseado !== 'object' || parseado === null) {
      clearSession()
      return null
    }

    return parseado as Usuario
  } catch {
    clearSession()
    return null
  }
}

export function setSession(sesion: AuthResponse): void {
  localStorage.setItem(TOKEN_KEY, sesion.token)
  localStorage.setItem(ROL_KEY, sesion.rol)
  localStorage.setItem(USUARIO_KEY, JSON.stringify(sesion.usuario))
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(ROL_KEY)
  localStorage.removeItem(USUARIO_KEY)
}

export function notifySessionExpired(): void {
  window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
}
