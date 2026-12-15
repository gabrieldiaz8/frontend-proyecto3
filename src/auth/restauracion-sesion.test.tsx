import { act, render, screen } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AuthResponse } from '../shared/types/api'
import { RequireRole } from './RequireRole'
import { SessionProvider, useSession } from './SessionContext'
import { AUTH_UNAUTHORIZED_EVENT, clearSession, getToken, setSession } from './session'

const alumnoA: AuthResponse = {
  token: 'token-a',
  rol: 'ALUMNO',
  usuario: { id: 1, nombre: 'Ana', apellido: 'Prueba' },
}
const alumnoB: AuthResponse = {
  token: 'token-b',
  rol: 'ALUMNO',
  usuario: { id: 2, nombre: 'Beto', apellido: 'Prueba' },
}
const entrenador: AuthResponse = { ...alumnoB, token: 'token-entrenador', rol: 'ENTRENADOR' }
const entrenadorA: AuthResponse = { ...alumnoA, rol: 'ENTRENADOR' }

function VistaPrivada({ tipo }: { tipo: string }) {
  const { usuario } = useSession()
  const [datosPrivados] = useState(() => 'Datos de ' + usuario?.nombre)
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <h1>{tipo}</h1>
      <p>{datosPrivados}</p>
      <button type="button" onClick={() => setAbierto(true)}>Ver más</button>
      {abierto && <p>Sección abierta</p>}
    </>
  )
}

function iniciar(sesion = alumnoA) {
  setSession(sesion)
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={['/protegida']}>
        <SessionProvider>
          <Routes>
            <Route path="/ingresar" element={<h1>Ingresar</h1>} />
            <Route
              path="/protegida"
              element={<RequireRole roles={['ALUMNO', 'ENTRENADOR']}><VistaProtegida /></RequireRole>}
            />
          </Routes>
        </SessionProvider>
      </MemoryRouter>
    </StrictMode>,
  )
}

function VistaProtegida() {
  const { rol } = useSession()
  return <VistaPrivada tipo={rol === 'ALUMNO' ? 'Vista de alumno' : 'Vista de entrenador'} />
}

function transicion(tipo: 'pageshow' | 'pagehide', persisted = true) {
  act(() => { window.dispatchEvent(new PageTransitionEvent(tipo, { persisted })) })
}

function notificarStorage(key: string | null, storageArea: Storage = localStorage) {
  window.dispatchEvent(new StorageEvent('storage', { key, storageArea }))
}

function repintar() {
  act(() => { vi.advanceTimersToNextFrame() })
}

function comprobarIngreso() {
  expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeVisible()
  expect(screen.queryByText('Datos de Ana')).not.toBeInTheDocument()
}

function jwtFicticio(exp: number, usuarioId = alumnoA.usuario.id): string {
  const payload = btoa(JSON.stringify({ exp, rol: alumnoA.rol, usuario_id: usuarioId }))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.firma-ficticia`
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('restauración de sesión', () => {
  it('oculta la vista antes de suspenderla y conserva la instancia cuando vuelve la misma sesión', () => {
    iniciar()
    const datos = screen.getByText('Datos de Ana')
    act(() => screen.getByRole('button', { name: 'Ver más' }).click())
    transicion('pagehide')
    expect(datos).not.toBeVisible()

    transicion('pageshow')

    expect(screen.getByText('Datos de Ana')).toBe(datos)
    expect(datos).toBeVisible()
    expect(screen.getByText('Sección abierta')).toBeVisible()
    expect(getToken()).toBe(alumnoA.token)
  })

  it.each([
    ['el token', () => localStorage.removeItem('tp3.token')],
    ['toda la sesión', clearSession],
    ['el rol', () => localStorage.removeItem('tp3.rol')],
    ['el usuario', () => localStorage.removeItem('tp3.usuario')],
    ['la identidad coherente', () => localStorage.setItem('tp3.usuario', '{"id":0}')],
  ])('redirige tras restaurar una página que perdió %s', (_, eliminar) => {
    iniciar()
    transicion('pagehide')
    eliminar()

    transicion('pageshow')

    comprobarIngreso()
  })

  it('retira una sesión cuyo JWT expiró mientras la página estaba suspendida', () => {
    const instante = 1_900_000_000_000
    const reloj = vi.spyOn(Date, 'now').mockReturnValue(instante)
    const exp = instante / 1000 + 60
    iniciar({ ...alumnoA, token: jwtFicticio(exp) })
    expect(screen.getByText('Datos de Ana')).toBeVisible()

    transicion('pagehide')
    reloj.mockReturnValue(exp * 1000)
    transicion('pageshow')

    comprobarIngreso()
  })

  it('rechaza los datos persistidos si el JWT identifica a otro usuario', () => {
    iniciar({ ...alumnoA, token: jwtFicticio(Date.now() / 1000 + 60, 20) })
    comprobarIngreso()
  })

  it.each([
    ['otro alumno', alumnoA, alumnoB, 'Vista de alumno'],
    ['un entrenador', alumnoA, entrenador, 'Vista de entrenador'],
    ['otro entrenador', entrenadorA, entrenador, 'Vista de entrenador'],
  ])('desmonta el estado privado anterior al restaurar con %s', (_, inicial, nueva, vista) => {
    iniciar(inicial)
    act(() => screen.getByRole('button', { name: 'Ver más' }).click())
    transicion('pagehide')
    setSession(nueva)
    transicion('pageshow')

    expect(screen.queryByText('Datos de Ana')).not.toBeInTheDocument()
    expect(screen.queryByText('Sección abierta')).not.toBeInTheDocument()
    expect(screen.getByText('Datos de Beto')).toBeVisible()
    expect(screen.getByRole('heading', { name: vista })).toBeVisible()
    expect(getToken()).toBe(nueva.token)
  })

  it('reinicia el árbol privado si cambia el token aunque se conserve la identidad', () => {
    iniciar()
    act(() => screen.getByRole('button', { name: 'Ver más' }).click())
    transicion('pagehide')
    setSession({ ...alumnoA, token: 'token-a-nuevo' })
    transicion('pageshow')

    expect(screen.getByText('Datos de Ana')).toBeVisible()
    expect(screen.queryByText('Sección abierta')).not.toBeInTheDocument()
  })

  it('conserva el comportamiento de una transición sin BFCache', () => {
    iniciar()
    transicion('pagehide', false)
    expect(screen.getByText('Datos de Ana')).toBeVisible()

    clearSession()
    transicion('pageshow', false)

    expect(screen.getByText('Datos de Ana')).toBeVisible()
  })

  it('registra un solo conjunto activo de listeners en StrictMode y lo limpia al desmontar', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    const agregar = vi.spyOn(window, 'addEventListener')
    const retirar = vi.spyOn(window, 'removeEventListener')
    const { unmount } = iniciar()

    for (const evento of ['pageshow', 'pagehide', 'storage', AUTH_UNAUTHORIZED_EVENT]) {
      const altas = agregar.mock.calls.filter(([tipo]) => tipo === evento)
      const bajas = retirar.mock.calls.filter(([tipo]) => tipo === evento)
      expect(altas.length - bajas.length).toBe(1)
    }

    notificarStorage('tp3.rol')
    expect(vi.getTimerCount()).toBe(1)
    unmount()

    for (const evento of ['pageshow', 'pagehide', 'storage', AUTH_UNAUTHORIZED_EVENT]) {
      const altas = agregar.mock.calls.filter(([tipo]) => tipo === evento)
      const bajas = retirar.mock.calls.filter(([tipo]) => tipo === evento)
      expect(bajas).toEqual(altas)
    }
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('conciliación de cambios en localStorage', () => {
  it.each([
    ['eliminación del token', 'tp3.token', () => localStorage.removeItem('tp3.token')],
    ['eliminación de las claves', 'tp3.usuario', clearSession],
    ['limpieza general', null, () => localStorage.clear()],
  ] as const)('retira la vista privada por %s en otro documento', (_, clave, eliminar) => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    iniciar()
    eliminar()
    notificarStorage(clave)
    repintar()
    comprobarIngreso()
  })

  it.each([alumnoB, entrenador])('aplica conjuntamente las claves sucesivas con rol $rol', (nueva) => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    iniciar()
    localStorage.setItem('tp3.rol', nueva.rol)
    notificarStorage('tp3.rol')
    localStorage.setItem('tp3.usuario', JSON.stringify(nueva.usuario))
    notificarStorage('tp3.usuario')
    localStorage.setItem('tp3.token', nueva.token)
    notificarStorage('tp3.token')

    expect(vi.getTimerCount()).toBe(1)
    repintar()

    expect(screen.getByText('Datos de Beto')).toBeVisible()
    expect(screen.queryByText('Datos de Ana')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Ingresar' })).not.toBeInTheDocument()
    expect(getToken()).toBe(nueva.token)
  })

  it('ignora otras claves y sessionStorage', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    iniciar()
    clearSession()
    notificarStorage('preferencias')
    notificarStorage('tp3.token', sessionStorage)
    expect(vi.getTimerCount()).toBe(0)
    expect(screen.getByText('Datos de Ana')).toBeVisible()
  })

  it('conciliación solo lee el almacenamiento y no borra claves durante un cambio parcial', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    iniciar()
    localStorage.removeItem('tp3.usuario')
    notificarStorage('tp3.usuario')

    repintar()

    comprobarIngreso()
    expect(getToken()).toBe(alumnoA.token)
  })

  it('una notificación de expiración vuelve a leer la sesión y no borra otra identidad persistida', () => {
    iniciar()
    setSession(alumnoB)
    act(() => { window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT)) })
    expect(screen.getByText('Datos de Beto')).toBeVisible()
    expect(screen.queryByText('Datos de Ana')).not.toBeInTheDocument()
    expect(getToken()).toBe(alumnoB.token)
  })
})
