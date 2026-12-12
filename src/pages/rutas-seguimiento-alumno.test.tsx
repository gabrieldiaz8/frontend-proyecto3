import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { SessionProvider } from '../auth/SessionContext'
import { getToken, setSession } from '../auth/session'
import type { RegistroDetalleResponse, Rol, RutinaVigenteResponse } from '../types/api'

vi.mock('../components/GraficoProgresion', () => ({ GraficoProgresion: () => null }))

const fetchMock = vi.fn<typeof fetch>()
const usuario = { id: 4, nombre: 'Pat', apellido: 'Prueba' }
const rutina: RutinaVigenteResponse = {
  id: 12,
  nombre: 'Fuerza',
  descripcion: null,
  fecha_inicio: '2026-12-01',
  fecha_fin: '2026-12-28',
  duracion_semanas: 4,
  semana_actual: 2,
  rir: 0,
  dias: [{ id: 7, nombre: 'Tren inferior', orden: 1, ejercicios: [] }],
}
const detalle: RegistroDetalleResponse = {
  id: 82,
  fecha: '2026-12-04',
  dia: { id: 7, nombre: 'Tren inferior' },
  rutina_nombre: 'Fuerza',
  observacion_general: null,
  ejercicios: [],
}
const resumen = {
  id: detalle.id,
  fecha: detalle.fecha,
  dia_nombre: detalle.dia.nombre,
  rutina_nombre: detalle.rutina_nombre,
}

function iniciar(ruta: string, rol: Rol | null = 'ALUMNO') {
  if (rol !== null) setSession({ rol, token: 'token-de-prueba', usuario })
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <SessionProvider><App /></SessionProvider>
    </MemoryRouter>,
  )
}

const solicitudes = () => fetchMock.mock.calls.map(([url]) => url)

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('rutas del alumno', () => {
  it.each(['/', '/mi-rutina', '/mis-registros', '/mis-registros/82', '/mi-progresion'])(
    'redirige a ingreso sin sesión desde %s',
    (ruta) => {
      iniciar(ruta, null)
      expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeVisible()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('dirige al entrenador autenticado desde el inicio a Alumnos', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]))
    iniciar('/', 'ENTRENADOR')
    expect(await screen.findByText('Todavía no tenés alumnos.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Alumnos' })).toHaveAttribute('aria-current', 'page')
    expect(solicitudes()).toEqual(['/api/alumnos'])
  })

  it.each(['/mi-rutina', '/mis-registros', '/mis-registros/82', '/mi-progresion'])(
    'impide al entrenador acceder a %s',
    (ruta) => {
      iniciar(ruta, 'ENTRENADOR')
      expect(screen.getByText('No tenés acceso a esta sección.')).toBeVisible()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('impide al alumno acceder al área del entrenador', () => {
    iniciar('/alumnos')
    expect(screen.getByText('No tenés acceso a esta sección.')).toBeVisible()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('dirige al alumno desde el inicio a su rutina y le permite cerrar sesión', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValueOnce(Response.json({ rutina }))
    iniciar('/')

    expect(await screen.findByRole('heading', { name: 'Fuerza' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Mi rutina' })).toHaveAttribute('aria-current', 'page')
    const cargar = screen.getByRole('button', { name: 'Cargar datos · Tren inferior' })
    expect(cargar).toBeDisabled()
    await user.click(cargar)
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(solicitudes()).toEqual(['/api/mi-rutina'])

    await user.click(screen.getByRole('button', { name: 'Salir' }))
    expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeVisible()
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('redirige a Mi rutina después del login de un alumno', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValueOnce(Response.json({ rol: 'ALUMNO', token: 'token-de-prueba', usuario }))
      .mockResolvedValueOnce(Response.json({ rutina: null }))
    iniciar('/ingresar', null)
    await user.type(screen.getByLabelText('Correo electrónico'), 'alumno@example.test')
    await user.type(screen.getByLabelText('Contraseña'), 'clave-de-prueba')
    await user.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByText('Por ahora no tenés una rutina vigente.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Mi rutina' })).toHaveAttribute('aria-current', 'page')
    expect(solicitudes()).toEqual(['/api/auth/login', '/api/mi-rutina'])
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer token-de-prueba')
  })

  it('navega entre las cuatro consultas propias conservando el layout', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValueOnce(Response.json({ rutina: null }))
      .mockResolvedValueOnce(Response.json([resumen]))
      .mockResolvedValueOnce(Response.json(detalle))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([]))
    iniciar('/mi-rutina')
    expect(await screen.findByText('Por ahora no tenés una rutina vigente.')).toBeVisible()

    const navegacion = screen.getByRole('navigation', { name: 'Principal' })
    await user.click(within(navegacion).getByRole('link', { name: 'Mis registros' }))
    await user.click(await screen.findByRole('link', { name: /Tren inferior/ }))
    expect(await screen.findByRole('heading', { name: 'Tren inferior' })).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBe(navegacion)
    expect(within(navegacion).getByRole('link', { name: 'Mis registros' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('link', { name: 'Volver al historial' }))
    expect(await screen.findByText('Todavía no tenés registros.')).toBeVisible()
    await user.click(within(navegacion).getByRole('link', { name: 'Progresión' }))
    expect(await screen.findByText('No hay ejercicios con peso registrado.')).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBe(navegacion)
    expect(solicitudes()).toEqual([
      '/api/mi-rutina', '/api/registros', '/api/registros/82', '/api/registros', '/api/progresion/ejercicios',
    ])
  })

  it('abre el detalle por URL sin state y conserva el mensaje HTTP del servidor', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'El registro no existe.' }, { status: 404 }))
    iniciar('/mis-registros/82')
    expect(await screen.findByRole('alert')).toHaveTextContent('El registro no existe.')
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toHaveAttribute('href', '/mis-registros')
    expect(solicitudes()).toEqual(['/api/registros/82'])
  })

  it.each(['0', '-1', '1.2', '1e2', '9007199254740992', '%20'])(
    'ofrece regresar sin consultar un registro con ID inválido %s',
    (id) => {
      iniciar(`/mis-registros/${id}`)
      expect(screen.getByRole('alert')).toHaveTextContent('El identificador del registro no es válido.')
      expect(screen.getByRole('link', { name: 'Volver al historial' })).toHaveAttribute('href', '/mis-registros')
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('vuelve a ingreso si el backend rechaza una sesión vencida', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'Tenés que iniciar sesión.' }, { status: 401 }))
    iniciar('/mis-registros')
    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeVisible()
    expect(getToken()).toBeNull()
    expect(solicitudes()).toEqual(['/api/registros'])
  })

  it('usa progresión propia por URL directa e ignora respuestas del ejercicio anterior', async () => {
    const user = userEvent.setup()
    let entregarAnterior!: (respuesta: Response) => void
    const anterior = new Promise<Response>((resolve) => {
      entregarAnterior = resolve
    })
    fetchMock.mockResolvedValueOnce(Response.json([
      { ejercicio_id: 8, nombre: 'Sentadilla' },
      { ejercicio_id: 9, nombre: 'Remo' },
    ]))
      .mockReturnValueOnce(anterior)
      .mockResolvedValueOnce(Response.json({
        ejercicio: { id: 9, nombre: 'Remo' },
        puntos: [{ fecha: '2026-12-04', peso_maximo: 0 }],
      }))
    iniciar('/mi-progresion')
    const selector = await screen.findByRole('combobox', { name: 'Ejercicio' })
    await user.selectOptions(selector, '8')
    await user.selectOptions(selector, '9')
    expect(await screen.findByRole('heading', { name: 'Remo' })).toBeVisible()
    expect(within(await screen.findByRole('table', { name: 'Peso máximo por fecha' })).getByText('0 kg')).toBeVisible()

    await act(async () => entregarAnterior(Response.json({
      ejercicio: { id: 8, nombre: 'Sentadilla' },
      puntos: [{ fecha: '2026-12-04', peso_maximo: 20 }],
    })))

    expect(screen.queryByRole('heading', { name: 'Sentadilla' })).not.toBeInTheDocument()
    expect(screen.queryByText('20 kg')).not.toBeInTheDocument()
    expect(solicitudes()).toEqual([
      '/api/progresion/ejercicios', '/api/progresion?ejercicio_id=8', '/api/progresion?ejercicio_id=9',
    ])
  })
})
