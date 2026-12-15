import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../../App'
import { SessionProvider } from '../../../auth/SessionContext'
import { setSession } from '../../../auth/session'
import type { RegistroDetalleResponse, Rol } from '../../../shared/types/api'

vi.mock('../components/GraficoProgresion', () => ({ GraficoProgresion: () => null }))

const fetchMock = vi.fn<typeof fetch>()
const alumnos = [
  { id: 15, nombre: 'Luis', apellido: 'Gómez', dni: '12345678' },
  { id: 28, nombre: 'Ana', apellido: 'Pérez' },
]
const detalle: RegistroDetalleResponse = {
  id: 82,
  fecha: '2026-12-04',
  dia: { id: 7, nombre: 'Tren inferior' },
  rutina_nombre: 'Fuerza',
  observacion_general: null,
  ejercicios: [],
}

function iniciar(ruta: string, rol: Rol | null = 'ENTRENADOR') {
  if (rol !== null) {
    setSession({ rol, token: 'token-de-prueba', usuario: { id: 1, nombre: 'Pat', apellido: 'Real' } })
  }
  return render(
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

describe('rutas del entrenador', () => {
  it('muestra los tres accesos de cada alumno, sin DNI, y conserva el nombre al abrir rutinas', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValueOnce(Response.json(alumnos)).mockResolvedValueOnce(Response.json([]))
    iniciar('/')

    expect(screen.getByRole('status')).toBeVisible()
    await screen.findByText('Luis Gómez')
    for (const { id, nombre, apellido } of alumnos) {
      const tarjeta = screen.getByText(`${nombre} ${apellido}`).closest('li')!
      expect(within(tarjeta).getAllByRole('link').map((enlace) => enlace.getAttribute('href'))).toEqual([
        `/alumnos/${id}/rutinas`, `/alumnos/${id}/registros`, `/alumnos/${id}/progresion`,
      ])
    }
    expect(screen.queryByText(/12345678|DNI/i)).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Rutinas de Luis Gómez' }))
    expect(await screen.findByRole('heading', { name: 'Rutinas de Luis Gómez' })).toBeVisible()
    expect(solicitudes()).toEqual(['/api/alumnos', '/api/alumnos/15/rutinas'])
  })

  it('permite reintentar el listado de alumnos y conserva el estado vacío', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'No se pudo cargar.' }, { status: 500 }))
      .mockResolvedValueOnce(Response.json([]))
    iniciar('/alumnos')

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Todavía no tenés alumnos.')).toBeVisible()
    expect(solicitudes()).toEqual(['/api/alumnos', '/api/alumnos'])
  })

  it('navega desde alumnos al historial, abre el detalle y regresa a ese historial', async () => {
    const user = userEvent.setup()
    const resumen = {
      id: detalle.id, fecha: detalle.fecha, dia_nombre: detalle.dia.nombre, rutina_nombre: detalle.rutina_nombre,
    }
    fetchMock.mockResolvedValueOnce(Response.json(alumnos))
      .mockResolvedValueOnce(Response.json([resumen]))
      .mockResolvedValueOnce(Response.json(detalle))
      .mockResolvedValueOnce(Response.json([resumen]))
    iniciar('/alumnos')

    await user.click(await screen.findByRole('link', { name: 'Registros de Luis Gómez' }))
    expect(await screen.findByRole('heading', { name: 'Registros del alumno' })).toBeVisible()
    expect(screen.getByText('Luis Gómez')).toBeVisible()
    await user.click(await screen.findByRole('link', { name: /Tren inferior/ }))
    expect(await screen.findByRole('heading', { name: 'Tren inferior' })).toBeVisible()
    expect(screen.queryByText('Luis Gómez')).not.toBeInTheDocument()
    const volver = screen.getByRole('link', { name: 'Volver al historial' })
    expect(volver).toHaveAttribute('href', '/alumnos/15/registros')
    await user.click(volver)
    expect(await screen.findByRole('link', { name: /Tren inferior/ })).toBeVisible()
    expect(solicitudes()).toEqual([
      '/api/alumnos', '/api/registros?alumno_id=15', '/api/registros/82', '/api/registros?alumno_id=15',
    ])
  })

  it('abre el historial por URL sin depender del nombre en state', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]))
    iniciar('/alumnos/28/registros')
    expect(await screen.findByText('El alumno todavía no tiene registros.')).toBeVisible()
    expect(solicitudes()).toEqual(['/api/registros?alumno_id=28'])
  })

  it('en detalle usa el ID del registro y el alumno de la URL solo para regresar', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(detalle))
    iniciar('/alumnos/654/registros/82')
    expect(await screen.findByRole('heading', { name: 'Tren inferior' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toHaveAttribute('href', '/alumnos/654/registros')
    expect(screen.queryByRole('heading', { name: /654/ })).not.toBeInTheDocument()
    expect(solicitudes()).toEqual(['/api/registros/82'])
  })

  it.each([
    [403, 'No tenés acceso a este alumno.'],
    [404, 'El registro no existe.'],
  ])('conserva el error %i del detalle', async (status, mensaje) => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: mensaje }, { status }))
    iniciar('/alumnos/15/registros/82')
    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toBeVisible()
    expect(solicitudes()).toEqual(['/api/registros/82'])
  })

  it('navega a progresión y consulta los ejercicios y el ejercicio seleccionado', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValueOnce(Response.json(alumnos))
      .mockResolvedValueOnce(Response.json([{ ejercicio_id: 8, nombre: 'Sentadilla' }]))
      .mockResolvedValueOnce(Response.json({
        ejercicio: { id: 8, nombre: 'Sentadilla' },
        puntos: [{ fecha: '2026-12-04', peso_maximo: 20 }],
      }))
    iniciar('/alumnos')
    await user.click(await screen.findByRole('link', { name: 'Progresión de Luis Gómez' }))
    expect(await screen.findByRole('heading', { name: 'Progresión de Luis Gómez' })).toBeVisible()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Ejercicio' }), '8')
    expect(await screen.findByRole('table', { name: 'Peso máximo por fecha' })).toBeVisible()
    expect(solicitudes()).toEqual([
      '/api/alumnos', '/api/progresion/ejercicios?alumno_id=15', '/api/progresion?ejercicio_id=8&alumno_id=15',
    ])
  })

  it('abre progresión por URL sin necesitar state', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]))
    iniciar('/alumnos/28/progresion')
    expect(await screen.findByText('No hay ejercicios con peso registrado.')).toBeVisible()
    expect(solicitudes()).toEqual(['/api/progresion/ejercicios?alumno_id=28'])
  })

  it.each(['0', '-1', '1.2', '1e2', '0x10', '2a', '9007199254740992', '%20'])(
    'rechaza el identificador de alumno %s sin consultar',
    (id) => {
      iniciar(`/alumnos/${id}/registros`)
      expect(screen.getByRole('alert')).toHaveTextContent('El identificador del alumno no es válido.')
      expect(screen.getByRole('link', { name: 'Volver a mis alumnos' })).toHaveAttribute('href', '/alumnos')
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it.each(['/alumnos/0/progresion', '/alumnos/0/registros/82'])(
    'valida el alumno también en %s', (ruta) => {
      iniciar(ruta)
      expect(screen.getByRole('alert')).toHaveTextContent('El identificador del alumno no es válido.')
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('rechaza un ID de registro inválido y ofrece regresar al historial', () => {
    iniciar('/alumnos/15/registros/1e2')
    expect(screen.getByRole('alert')).toHaveTextContent('El identificador del registro no es válido.')
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toHaveAttribute('href', '/alumnos/15/registros')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each(['/alumnos/15/registros', '/alumnos/15/registros/82', '/alumnos/15/progresion'])(
    'impide al alumno acceder a %s', (ruta) => {
      iniciar(ruta, 'ALUMNO')
      expect(screen.getByText('No tenés acceso a esta sección.')).toBeVisible()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('redirige a ingreso desde una ruta protegida sin sesión', () => {
    iniciar('/alumnos/15/registros/82', null)
    expect(screen.getByRole('heading', { name: 'Ingresar' })).toBeVisible()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('mantiene el acceso original a ejercicios en el layout del entrenador', async () => {
    fetchMock.mockResolvedValue(Response.json([]))
    iniciar('/ejercicios')
    expect(screen.getByRole('heading', { name: 'Ejercicios' })).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeVisible()
  })
})
