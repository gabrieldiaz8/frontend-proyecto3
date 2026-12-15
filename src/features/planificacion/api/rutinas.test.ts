import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../../auth/session'
import type { CrearRutinaResponse, RutinaCompletaResponse } from '../../../shared/types/api'
import { ApiError } from '../../../shared/api/client'
import {
  actualizarDia,
  actualizarEjercicio,
  agregarDia,
  agregarEjercicio,
  configurarRir,
  configurarSeries,
  copiarSemana,
  crearRutina,
  obtenerRutina,
  quitarDia,
  quitarEjercicio,
} from './rutinas'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('crearRutina', () => {
  it('envía POST con Bearer y el cuerpo en JSON, y devuelve el borrador creado', async () => {
    setSession({
      token: 'token-de-prueba',
      rol: 'ENTRENADOR',
      usuario: { id: 7, nombre: 'Ana', apellido: 'Pérez' },
    })
    const creada: CrearRutinaResponse = { id: 12, situacion: 'BORRADOR' }
    fetchMock.mockResolvedValue(Response.json(creada, { status: 201 }))

    await expect(
      crearRutina({
        alumno_id: 3,
        nombre: 'Hipertrofia 1',
        descripcion: 'Primer bloque',
        duracion_semanas: 4,
      }),
    ).resolves.toEqual(creada)

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/rutinas',
      expect.objectContaining({ method: 'POST' }),
    )
    const opciones = fetchMock.mock.calls[0][1]
    const cabeceras = new Headers(opciones?.headers)
    expect(cabeceras.get('Authorization')).toBe('Bearer token-de-prueba')
    expect(cabeceras.get('Content-Type')).toBe('application/json')
    expect(JSON.parse(String(opciones?.body))).toEqual({
      alumno_id: 3,
      nombre: 'Hipertrofia 1',
      descripcion: 'Primer bloque',
      duracion_semanas: 4,
    })
  })

  it('no envía la descripción cuando no se indica', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 13, situacion: 'BORRADOR' }, { status: 201 }))

    await crearRutina({ alumno_id: 3, nombre: 'Fuerza', duracion_semanas: 8 })

    const cuerpo: unknown = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
    expect(cuerpo).toEqual({ alumno_id: 3, nombre: 'Fuerza', duracion_semanas: 8 })
    expect(cuerpo).not.toHaveProperty('descripcion')
  })

  it.each([
    [403, 'No tenés acceso a este alumno.'],
    [422, 'La rutina necesita un nombre.'],
    [422, 'La duración no puede superar las 52 semanas.'],
  ])('propaga ApiError con el estado %i y el mensaje del backend', async (status, mensaje) => {
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status }))

    const creacion = crearRutina({ alumno_id: 3, nombre: '', duracion_semanas: 53 })
    await expect(creacion).rejects.toBeInstanceOf(ApiError)
    await expect(creacion).rejects.toMatchObject({ status, message: mensaje })
  })
})

const llamada = (indice = 0) => {
  const [url, opciones] = fetchMock.mock.calls[indice]
  return {
    url,
    method: opciones?.method,
    cuerpo: opciones?.body === undefined ? undefined : (JSON.parse(String(opciones.body)) as unknown),
  }
}

const sinCuerpo = (status: number) => new Response(null, { status })

describe('obtenerRutina', () => {
  it('pide la rutina completa por GET y la devuelve', async () => {
    const rutina: RutinaCompletaResponse = {
      id: 12,
      alumno_id: 3,
      nombre: 'Hipertrofia 1',
      descripcion: null,
      situacion: 'BORRADOR',
      duracion_semanas: 4,
      fecha_inicio: null,
      fecha_fin: null,
      fecha_inicio_fijada: false,
      semanas: [{ numero: 1, rir: 2 }],
      dias: [
        {
          id: 5,
          nombre: 'Día A',
          orden: 1,
          ejercicios: [
            {
              ejercicio_rutina_id: 40,
              ejercicio: { id: 9, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
              orden: 1,
              descanso_segundos: 90,
              indicaciones: null,
              semanas: [{ numero: 1, series: [{ numero: 1, repeticiones: 10 }] }],
            },
          ],
        },
      ],
    }
    fetchMock.mockResolvedValue(Response.json(rutina))

    await expect(obtenerRutina(12)).resolves.toEqual(rutina)
    expect(llamada()).toEqual({ url: '/api/rutinas/12', method: 'GET', cuerpo: undefined })
  })

  it('propaga el 404 del backend', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: 'La rutina no existe.' }, { status: 404 }))

    await expect(obtenerRutina(99)).rejects.toMatchObject({ status: 404, message: 'La rutina no existe.' })
  })
})

describe('días', () => {
  it('agregarDia envía POST con el nombre y devuelve el id del día', async () => {
    fetchMock.mockResolvedValue(Response.json({ dia_id: 5 }, { status: 201 }))

    await expect(agregarDia(12, { nombre: 'Día A' })).resolves.toEqual({ dia_id: 5 })
    expect(llamada()).toEqual({ url: '/api/rutinas/12/dias', method: 'POST', cuerpo: { nombre: 'Día A' } })
  })

  it('actualizarDia envía PATCH solo con los campos indicados y acepta 200 sin cuerpo', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(200))

    await expect(actualizarDia(12, 5, { orden: 2 })).resolves.toBeUndefined()
    expect(llamada()).toEqual({ url: '/api/rutinas/12/dias/5', method: 'PATCH', cuerpo: { orden: 2 } })
  })

  it('quitarDia envía DELETE y acepta 204', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(204))

    await expect(quitarDia(12, 5)).resolves.toBeUndefined()
    expect(llamada()).toEqual({ url: '/api/rutinas/12/dias/5', method: 'DELETE', cuerpo: undefined })
  })

  it('propaga el 422 de una rutina finalizada', async () => {
    const mensaje = 'No se puede modificar una rutina finalizada.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 422 }))

    const alta = agregarDia(12, { nombre: 'Día B' })
    await expect(alta).rejects.toBeInstanceOf(ApiError)
    await expect(alta).rejects.toMatchObject({ status: 422, message: mensaje })
  })
})

describe('ejercicios de la rutina', () => {
  it('agregarEjercicio envía POST al día con el ejercicio del banco', async () => {
    fetchMock.mockResolvedValue(Response.json({ ejercicio_rutina_id: 40 }, { status: 201 }))

    await expect(
      agregarEjercicio(12, 5, { ejercicio_id: 9, descanso_segundos: 90 }),
    ).resolves.toEqual({ ejercicio_rutina_id: 40 })
    expect(llamada()).toEqual({
      url: '/api/rutinas/12/dias/5/ejercicios',
      method: 'POST',
      cuerpo: { ejercicio_id: 9, descanso_segundos: 90 },
    })
  })

  it('actualizarEjercicio envía null para borrar descanso e indicaciones y acepta 200 sin cuerpo', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(200))

    await expect(
      actualizarEjercicio(12, 40, { descanso_segundos: null, indicaciones: null }),
    ).resolves.toBeUndefined()
    expect(llamada()).toEqual({
      url: '/api/rutinas/12/ejercicios/40',
      method: 'PATCH',
      cuerpo: { descanso_segundos: null, indicaciones: null },
    })
  })

  it('quitarEjercicio envía DELETE y acepta 204', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(204))

    await expect(quitarEjercicio(12, 40)).resolves.toBeUndefined()
    expect(llamada()).toEqual({ url: '/api/rutinas/12/ejercicios/40', method: 'DELETE', cuerpo: undefined })
  })

  it('propaga el 422 de un ejercicio repetido en el día', async () => {
    const mensaje = 'El ejercicio ya está en este día de entrenamiento.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 422 }))

    await expect(agregarEjercicio(12, 5, { ejercicio_id: 9 })).rejects.toMatchObject({
      status: 422,
      message: mensaje,
    })
  })
})

describe('series y RIR por semana', () => {
  it('configurarSeries envía PUT con la lista completa de la semana y acepta 200 sin cuerpo', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(200))

    await expect(
      configurarSeries(12, 40, 2, { series: [{ repeticiones: 10 }, { repeticiones: 8 }] }),
    ).resolves.toBeUndefined()
    expect(llamada()).toEqual({
      url: '/api/rutinas/12/ejercicios/40/semanas/2',
      method: 'PUT',
      cuerpo: { series: [{ repeticiones: 10 }, { repeticiones: 8 }] },
    })
  })

  it('configurarSeries envía la lista vacía para dejar la semana sin series', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(200))

    await configurarSeries(12, 40, 1, { series: [] })
    expect(llamada().cuerpo).toEqual({ series: [] })
  })

  it('configurarRir envía PUT con el RIR de la semana y acepta 200 sin cuerpo', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(200))

    await expect(configurarRir(12, 3, { rir: 0 })).resolves.toBeUndefined()
    expect(llamada()).toEqual({ url: '/api/rutinas/12/semanas/3/rir', method: 'PUT', cuerpo: { rir: 0 } })
  })

  it('configurarRir envía null para borrar el RIR', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(200))

    await configurarRir(12, 3, { rir: null })
    expect(llamada().cuerpo).toEqual({ rir: null })
  })

  it('propaga el 422 de repeticiones inválidas con el mensaje del back', async () => {
    const mensaje = 'Las repeticiones no pueden superar las 1000.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 422 }))

    const envio = configurarSeries(12, 40, 1, { series: [{ repeticiones: 1001 }] })
    await expect(envio).rejects.toBeInstanceOf(ApiError)
    await expect(envio).rejects.toMatchObject({ status: 422, message: mensaje })
  })

  it('propaga el 422 de una semana fuera de la rutina', async () => {
    const mensaje = 'La semana no es válida.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 422 }))

    await expect(configurarRir(12, 9, { rir: 2 })).rejects.toMatchObject({ status: 422, message: mensaje })
  })
})

describe('copiar semana', () => {
  it('copiarSemana envía POST sin cuerpo a la semana de origen y acepta 200 sin cuerpo', async () => {
    fetchMock.mockResolvedValue(sinCuerpo(200))

    await expect(copiarSemana(12, 2)).resolves.toBeUndefined()
    expect(llamada()).toEqual({
      url: '/api/rutinas/12/semanas/2/copiar-a-siguiente',
      method: 'POST',
      cuerpo: undefined,
    })
  })

  it('propaga el 422 de la última semana con el mensaje del back', async () => {
    const mensaje = 'No hay una semana siguiente para copiar.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 422 }))

    const copia = copiarSemana(12, 4)
    await expect(copia).rejects.toBeInstanceOf(ApiError)
    await expect(copia).rejects.toMatchObject({ status: 422, message: mensaje })
  })

  it('propaga el 422 de una rutina finalizada', async () => {
    const mensaje = 'No se puede modificar una rutina finalizada.'
    fetchMock.mockResolvedValue(Response.json({ error: mensaje }, { status: 422 }))

    await expect(copiarSemana(12, 1)).rejects.toMatchObject({ status: 422, message: mensaje })
  })
})
