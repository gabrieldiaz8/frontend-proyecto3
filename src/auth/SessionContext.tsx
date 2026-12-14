import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearSession,
  esCambioDeSesion,
  leerSesionPersistida,
  setSession,
} from './session'
import type { AuthResponse, Rol, Usuario } from '../shared/types/api'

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

export function SessionProvider({ children }: { children: ReactNode }) {
  const contenido = useRef<HTMLDivElement>(null)
  const [{ sesion, generacion }, setEstado] = useState(() => ({
    sesion: leerSesionPersistida(),
    generacion: 0,
  }))

  const conciliar = useCallback(() => {
    const persistida = leerSesionPersistida()
    setEstado((anterior) => {
      const previa = anterior.sesion
      const mismaSesion = previa?.token === persistida?.token &&
        previa?.rol === persistida?.rol &&
        previa?.usuario.id === persistida?.usuario.id

      if (mismaSesion &&
          previa?.usuario.nombre === persistida?.usuario.nombre &&
          previa?.usuario.apellido === persistida?.usuario.apellido) return anterior

      return {
        sesion: persistida,
        generacion: anterior.generacion + (mismaSesion ? 0 : 1),
      }
    })
  }, [])

  const logout = useCallback(() => {
    clearSession()
    conciliar()
  }, [conciliar])

  const login = useCallback((respuesta: AuthResponse) => {
    setSession(respuesta)
    conciliar()
  }, [conciliar])

  useLayoutEffect(() => {
    const vista = contenido.current
    let cuadroPendiente: number | null = null

    function cancelarConciliacionPendiente() {
      if (cuadroPendiente === null) return
      window.cancelAnimationFrame(cuadroPendiente)
      cuadroPendiente = null
    }

    function alCambiarAlmacenamiento(evento: StorageEvent) {
      if (!esCambioDeSesion(evento) || cuadroPendiente !== null) return
      // Las escrituras de una sesión son consecutivas. Leer el conjunto antes
      // del próximo repintado, en vez de aplicar el valor de cada evento.
      cuadroPendiente = window.requestAnimationFrame(() => {
        cuadroPendiente = null
        flushSync(conciliar)
      })
    }

    function alOcultarPagina(evento: PageTransitionEvent) {
      if (evento.persisted && vista) vista.style.display = 'none'
    }

    function alMostrarPagina(evento: PageTransitionEvent) {
      if (!evento.persisted) return
      cancelarConciliacionPendiente()
      // La vista guardada sigue oculta hasta reconciliar y desmontar la
      // identidad anterior, incluso si el navegador la restaura antes de React.
      flushSync(conciliar)
      if (vista) vista.style.display = 'contents'
    }

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, conciliar)
    window.addEventListener('storage', alCambiarAlmacenamiento)
    window.addEventListener('pagehide', alOcultarPagina)
    window.addEventListener('pageshow', alMostrarPagina)

    return () => {
      cancelarConciliacionPendiente()
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, conciliar)
      window.removeEventListener('storage', alCambiarAlmacenamiento)
      window.removeEventListener('pagehide', alOcultarPagina)
      window.removeEventListener('pageshow', alMostrarPagina)
    }
  }, [conciliar])

  const valor = useMemo<SessionValue>(
    () => ({
      ...(sesion ?? sesionVacia),
      isAuthenticated: sesion !== null,
      login,
      logout,
    }),
    [sesion, login, logout],
  )

  return (
    <SessionContext.Provider value={valor}>
      <div ref={contenido} style={{ display: 'contents' }}>
        <Fragment key={generacion}>{children}</Fragment>
      </div>
    </SessionContext.Provider>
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
