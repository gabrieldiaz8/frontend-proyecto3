import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearSession,
  getRol,
  getToken,
  getUsuario,
  setSession,
} from './session'
import type { AuthResponse, Rol, Usuario } from '../types/api'

interface EstadoSesion {
  token: string | null
  rol: Rol | null
  usuario: Usuario | null
}

export interface SessionValue extends EstadoSesion {
  isAuthenticated: boolean
  login: (respuesta: AuthResponse) => void
  logout: () => void
}

const SessionContext = createContext<SessionValue | null>(null)

const sesionVacia: EstadoSesion = { token: null, rol: null, usuario: null }

const leerSesionInicial = (): EstadoSesion => {
  const usuario = getUsuario()

  return {
    token: getToken(),
    rol: getRol(),
    usuario,
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSesion>(leerSesionInicial)

  const logout = useCallback(() => {
    clearSession()
    setEstado(sesionVacia)
  }, [])

  const login = useCallback((respuesta: AuthResponse) => {
    setSession(respuesta)
    setEstado({
      token: respuesta.token,
      rol: respuesta.rol,
      usuario: respuesta.usuario,
    })
  }, [])

  useEffect(() => {
    const manejarExpiracion = () => logout()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, manejarExpiracion)

    return () =>
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, manejarExpiracion)
  }, [logout])

  const valor = useMemo<SessionValue>(
    () => ({
      ...estado,
      isAuthenticated: estado.token !== null,
      login,
      logout,
    }),
    [estado, login, logout],
  )

  return (
    <SessionContext.Provider value={valor}>{children}</SessionContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSession(): SessionValue {
  const contexto = useContext(SessionContext)

  if (contexto === null) {
    throw new Error('useSession debe usarse dentro de SessionProvider')
  }

  return contexto
}
