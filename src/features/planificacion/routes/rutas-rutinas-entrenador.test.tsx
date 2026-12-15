import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../../App'
import { SessionProvider } from '../../../auth/SessionContext'
import { setSession } from '../../../auth/session'
import type { Rol, Rutina, RutinaCompletaResponse } from '../../../shared/types/api'

const fetchMock = vi.fn<typeof fetch>()
const borrador: Rutina = {
  id: 12,
  nombre: 'Hipertrofia 1',
  situacion: 'BORRADOR',
  fecha_inicio: null,
  fecha_fin: null,
}

function iniciar(ruta: string | { pathname: string; state: unknown }, rol: Rol = 'ENTRENADOR') {
  setSession({ rol, token: 'token-de-prueba', usuario: { id: 1, nombre: 'Pat', apellido: 'Real' } })
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SessionProvider><App /></SessionProvider>
    </MemoryRouter>,
  )
}

const solicitudes = () =>
  fetchMock.mock.calls.map(([url, opciones]) => `${opciones?.method ?? 'GET'} ${String(url)}`)

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ruta de nueva rutina del entrenador', () => {
  it('abre el formulario desde las rutinas del alumno, crea el borrador y lo muestra en la lista', async () => {
    const usuario = userEvent.setup()
    fetchMock
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json({ id: 12, situacion: 'BORRADOR' }, { status: 201 }))
      .mockResolvedValueOnce(Response.json([borrador]))
    iniciar({ pathname: '/alumnos/15/rutinas', state: { nombreAlumno: 'Luis Gómez' } })

    await screen.findByText('Este alumno todavía no tiene rutinas.')
    const enlace = screen.getByRole('link', { name: 'Nueva rutina' })
    expect(enlace).toHaveAttribute('href', '/alumnos/15/rutinas/nueva')
    await usuario.click(enlace)

    expect(screen.getByRole('heading', { name: 'Nueva rutina' })).toBeVisible()
    expect(screen.getByText('Para Luis Gómez')).toBeVisible()
    await usuario.type(screen.getByLabelText('Nombre'), 'Hipertrofia 1')
    await usuario.click(screen.getByRole('button', { name: '4 semanas' }))
    await usuario.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    expect(await screen.findByRole('heading', { name: 'Rutinas de Luis Gómez' })).toBeVisible()
    expect(await screen.findByText('Hipertrofia 1')).toBeVisible()
    expect(screen.getByText('Borrador')).toBeVisible()
    expect(solicitudes()).toEqual([
      'GET /api/alumnos/15/rutinas',
      'POST /api/rutinas',
      'GET /api/alumnos/15/rutinas',
    ])
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      alumno_id: 15,
      nombre: 'Hipertrofia 1',
      duracion_semanas: 4,
    })
  })

  it('funciona por URL directa sin el nombre del alumno', () => {
    iniciar('/alumnos/15/rutinas/nueva')

    expect(screen.getByRole('heading', { name: 'Nueva rutina' })).toBeVisible()
    expect(screen.queryByText(/^Para /)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a las rutinas' })).toHaveAttribute(
      'href',
      '/alumnos/15/rutinas',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each(['abc', '0', '-3', '1.5', '99999999999999999999'])(
    'rechaza el identificador de alumno "%s" sin consultar la API',
    (id) => {
      iniciar(`/alumnos/${id}/rutinas/nueva`)

      expect(screen.getByRole('alert')).toHaveTextContent('El identificador del alumno no es válido.')
      expect(screen.getByRole('link', { name: 'Volver a mis alumnos' })).toHaveAttribute('href', '/alumnos')
      expect(screen.queryByRole('heading', { name: 'Nueva rutina' })).not.toBeInTheDocument()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('un alumno no puede abrir el formulario', () => {
    iniciar('/alumnos/15/rutinas/nueva', 'ALUMNO')

    expect(screen.getByText('No tenés acceso a esta sección.')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Nueva rutina' })).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

const rutinaCompleta: RutinaCompletaResponse = {
  id: 12,
  alumno_id: 15,
  nombre: 'Hipertrofia 1',
  descripcion: null,
  situacion: 'BORRADOR',
  duracion_semanas: 4,
  fecha_inicio: null,
  fecha_fin: null,
  fecha_inicio_fijada: false,
  semanas: [],
  dias: [],
}

describe('ruta del editor de rutina', () => {
  it('abre el editor por URL directa y consulta la rutina completa', async () => {
    fetchMock.mockResolvedValue(Response.json(rutinaCompleta))

    iniciar('/alumnos/15/rutinas/12')

    expect(await screen.findByRole('heading', { level: 1, name: 'Hipertrofia 1' })).toBeVisible()
    expect(solicitudes()).toEqual(['GET /api/rutinas/12'])
    expect(screen.getByRole('link', { name: 'Volver a las rutinas' })).toHaveAttribute(
      'href',
      '/alumnos/15/rutinas',
    )
  })

  it('"nueva" no se toma como id de rutina: sigue abriendo el formulario de US-05', () => {
    iniciar('/alumnos/15/rutinas/nueva')

    expect(screen.getByRole('heading', { name: 'Nueva rutina' })).toBeVisible()
    expect(screen.queryByRole('combobox', { name: 'Semana' })).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each(['abc', '0', '-3', '1.5', '99999999999999999999'])(
    'rechaza el identificador de rutina "%s" sin consultar la API',
    (rutinaId) => {
      iniciar(`/alumnos/15/rutinas/${rutinaId}`)

      expect(screen.getByRole('alert')).toHaveTextContent('El identificador de la rutina no es válido.')
      expect(screen.getByRole('link', { name: 'Volver a las rutinas' })).toHaveAttribute(
        'href',
        '/alumnos/15/rutinas',
      )
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('rechaza un identificador de alumno inválido sin consultar la API', () => {
    iniciar('/alumnos/abc/rutinas/12')

    expect(screen.getByRole('alert')).toHaveTextContent('El identificador del alumno no es válido.')
    expect(screen.getByRole('link', { name: 'Volver a mis alumnos' })).toHaveAttribute('href', '/alumnos')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('un alumno no puede abrir el editor', () => {
    iniciar('/alumnos/15/rutinas/12', 'ALUMNO')

    expect(screen.getByText('No tenés acceso a esta sección.')).toBeVisible()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
