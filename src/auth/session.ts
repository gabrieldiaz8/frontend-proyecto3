import type { AuthResponse, Rol, Usuario } from '../shared/types/api'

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
  const usuario = leerUsuario(crudo)
  if (crudo !== null && usuario === null) clearSession()
  return usuario
}

function leerUsuario(crudo: string | null): Usuario | null {
  if (crudo === null) return null
  try {
    const valor: unknown = JSON.parse(crudo)
    if (
      valor !== null && typeof valor === 'object' &&
      'id' in valor && typeof valor.id === 'number' &&
      Number.isSafeInteger(valor.id) && valor.id > 0 &&
      'nombre' in valor && typeof valor.nombre === 'string' &&
      'apellido' in valor && typeof valor.apellido === 'string'
    ) {
      return { id: valor.id, nombre: valor.nombre, apellido: valor.apellido }
    }
  } catch {
    // Una sesión ilegible no se considera autenticada.
  }
  return null
}

function tokenVigente({ token, rol, usuario }: AuthResponse): boolean {
  // Los tokens opacos no contienen una fecha que pueda comprobarse localmente.
  if (!token.includes('.')) return true

  const partes = token.split('.')
  if (partes.length !== 3 || partes.some((parte) => !parte)) return false

  try {
    const payload = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const datos: unknown = JSON.parse(atob(payload))
    // Esta lectura no verifica la firma. La autorización sigue en el servidor.
    return datos !== null && typeof datos === 'object' &&
      'exp' in datos && typeof datos.exp === 'number' && Number.isFinite(datos.exp) &&
      datos.exp > Date.now() / 1000 &&
      'rol' in datos && datos.rol === rol &&
      'usuario_id' in datos && datos.usuario_id === usuario.id
  } catch {
    return false
  }
}

export function leerSesionPersistida(): AuthResponse | null {
  const token = getToken()
  const rol = getRol()
  const usuario = leerUsuario(localStorage.getItem(USUARIO_KEY))
  if (!token?.trim() || rol === null || usuario === null || token !== getToken()) return null

  const sesion = { token, rol, usuario }
  return tokenVigente(sesion) ? sesion : null
}

export function esCambioDeSesion(evento: StorageEvent): boolean {
  return evento.storageArea === localStorage &&
    (evento.key === null || [TOKEN_KEY, ROL_KEY, USUARIO_KEY].includes(evento.key))
}

export function setSession(sesion: AuthResponse): void {
  localStorage.setItem(ROL_KEY, sesion.rol)
  localStorage.setItem(USUARIO_KEY, JSON.stringify(sesion.usuario))
  localStorage.setItem(TOKEN_KEY, sesion.token)
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(ROL_KEY)
  localStorage.removeItem(USUARIO_KEY)
}

export function notifySessionExpired(): void {
  window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
}
