import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearSession, setSession } from '../../../auth/session'
import type { RegistroDetalleResponse, RegistroListadoResponse } from '../../../shared/types/api'
import type {
  GuardarRegistroRequest,
  RegistroAbiertoResponse,
  RegistroGuardadoResponse,
} from '../types/registro-entrenamiento'
import { ApiError } from '../../../shared/api/client'
import { abrirRegistro, guardarRegistro } from './registro-entrenamiento'
import { listarRegistros, obtenerDetalleRegistro } from '../../seguimiento/api/registros'

const fetchMock = vi.fn<typeof fetch>()
const fecha = '2026-12-04'
const registroNuevo: RegistroAbiertoResponse = {
  registro_id: null,
  dia: { id: 5, nombre: 'Pierna' },
  fecha,
  observacion_general: null,
  ejercicios: [
    {
      ejercicio_rutina_id: 31,
      ejercicio: { id: 8, nombre: 'Sentadilla' },
      plan: { semana: 3, rir: 0, series: [{ numero: 1, repeticiones: 10 }] },
      ultima_carga: {
        fecha: '2026-11-27',
        series: [{ numero: 1, peso: 12.25, repeticiones: null }],
      },
      observacion: null,
      series: [],
    },
  ],
}
const cuerpoMinimo: GuardarRegistroRequest = { dia_id: 5, fecha, ejercicios: [] }

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  setSession({
    token: 'token-de-prueba',
    rol: 'ALUMNO',
    usuario: { id: 15, nombre: 'Luis', apellido: 'Gomez' },
  })
})

afterEach(() => {
  clearSession()
  vi.unstubAllGlobals()
})

it('abre un registro nuevo con el día de entrenamiento, la fecha y el Bearer', async () => {
  fetchMock.mockResolvedValue(Response.json(registroNuevo))

  await expect(abrirRegistro(5, fecha)).resolves.toEqual(registroNuevo)
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    '/api/registros/abrir?dia_id=5&fecha=2026-12-04',
    expect.objectContaining({ method: 'GET', body: undefined }),
  )
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
    'Bearer token-de-prueba',
  )
})

it('abre un registro existente y conserva los datos guardados y los valores nulos', async () => {
  const registro: RegistroAbiertoResponse = {
    ...registroNuevo,
    registro_id: 77,
    observacion_general: 'Entrenamiento completo',
    ejercicios: [
      {
        ...registroNuevo.ejercicios[0],
        plan: null,
        ultima_carga: null,
        observacion: 'Ajusté la técnica',
        series: [
          { numero: 1, peso: 0, repeticiones: 10 },
          { numero: 2, peso: null, repeticiones: 8 },
          { numero: 3, peso: 12.25, repeticiones: null },
        ],
      },
    ],
  }
  fetchMock.mockResolvedValue(Response.json(registro))

  await expect(abrirRegistro(5, fecha)).resolves.toEqual(registro)
})

it('crea con PUT autenticado y envía cero, decimales, null y omisiones en JSON', async () => {
  const cuerpo: GuardarRegistroRequest = {
    ...cuerpoMinimo,
    observacion_general: null,
    ejercicios: [
      {
        ejercicio_rutina_id: 31,
        series: [
          { numero: 1, peso: 0, repeticiones: null },
          { numero: 2, peso: 12.25 },
          { numero: 3, repeticiones: 8 },
          { numero: 4, peso: null, repeticiones: 8 },
        ],
      },
    ],
  }
  const respuesta: RegistroGuardadoResponse = {
    registro_id: 77, creado: true, ejercicios_omitidos: [],
  }
  fetchMock.mockResolvedValue(Response.json(respuesta, { status: 201 }))

  await expect(guardarRegistro(cuerpo)).resolves.toEqual(respuesta)
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    '/api/registros',
    expect.objectContaining({ method: 'PUT', body: JSON.stringify(cuerpo) }),
  )
  const cabeceras = new Headers(fetchMock.mock.calls[0][1]?.headers)
  expect(cabeceras.get('Authorization')).toBe('Bearer token-de-prueba')
  expect(cabeceras.get('Content-Type')).toBe('application/json')
})

it('corrige y conserva los ejercicios omitidos informados por la API', async () => {
  const cuerpo: GuardarRegistroRequest = {
    ...cuerpoMinimo,
    ejercicios: [
      { ejercicio_rutina_id: 31, observacion: null, series: [] },
      { ejercicio_rutina_id: 32, observacion: '', series: [] },
    ],
  }
  const respuesta: RegistroGuardadoResponse = {
    registro_id: 77, creado: false, ejercicios_omitidos: [32],
  }
  fetchMock.mockResolvedValue(Response.json(respuesta, { status: 200 }))

  await expect(guardarRegistro(cuerpo)).resolves.toEqual(respuesta)
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    '/api/registros',
    expect.objectContaining({ method: 'PUT', body: JSON.stringify(cuerpo) }),
  )
})

it.each([
  { consultar: () => abrirRegistro(5, fecha), status: 422 },
  { consultar: () => guardarRegistro(cuerpoMinimo), status: 403 },
])('propaga ApiError con estado $status y el mensaje de la API', async ({ consultar, status }) => {
  const mensaje = 'El registro no está disponible.'
  fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status }))

  const consulta = consultar()
  await expect(consulta).rejects.toBeInstanceOf(ApiError)
  await expect(consulta).rejects.toMatchObject({ status, message: mensaje })
})

it('usa rutas y métodos compatibles con el listado y detalle de Seguimiento', async () => {
  const listado: RegistroListadoResponse[] = [
    { id: 77, fecha, dia_nombre: 'Pierna', rutina_nombre: 'Fuerza' },
  ]
  const detalle: RegistroDetalleResponse = {
    id: 77,
    fecha,
    dia: registroNuevo.dia,
    rutina_nombre: 'Fuerza',
    observacion_general: null,
    ejercicios: [],
  }
  fetchMock
    .mockResolvedValueOnce(Response.json(registroNuevo))
    .mockResolvedValueOnce(Response.json({
      registro_id: 77, creado: true, ejercicios_omitidos: [],
    }, { status: 201 }))
    .mockResolvedValueOnce(Response.json(listado))
    .mockResolvedValueOnce(Response.json(detalle))

  await abrirRegistro(5, fecha)
  await guardarRegistro(cuerpoMinimo)
  await expect(listarRegistros()).resolves.toEqual(listado)
  await expect(obtenerDetalleRegistro(77)).resolves.toEqual(detalle)
  expect(fetchMock.mock.calls.map(([url, opciones]) => [url, opciones?.method])).toEqual([
    ['/api/registros/abrir?dia_id=5&fecha=2026-12-04', 'GET'],
    ['/api/registros', 'PUT'],
    ['/api/registros', 'GET'],
    ['/api/registros/77', 'GET'],
  ])
})
