import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { obtenerDetalleRegistro } from '../api/registros'
import type { RegistroDetalleResponse } from '../../../shared/types/api'
import { RegistroDetallePage } from './RegistroDetallePage'

vi.mock('../api/registros', () => ({ obtenerDetalleRegistro: vi.fn() }))

const obtener = vi.mocked(obtenerDetalleRegistro)
const registro: RegistroDetalleResponse = {
  id: 25,
  fecha: '2026-12-04',
  dia: { id: 4, nombre: 'Tren inferior' },
  rutina_nombre: 'Fuerza',
  observacion_general: 'Completé el entrenamiento sin molestias.',
  ejercicios: [
    {
      ejercicio_rutina_id: 31,
      ejercicio: { id: 8, nombre: 'Sentadilla' },
      observacion: 'Cuidé la técnica.',
      plan: {
        semana: 3,
        rir: 0,
        series: [{ numero: 1, repeticiones: 10 }, { numero: 4, repeticiones: 8 }],
      },
      series: [
        { numero: 2, peso: 0, repeticiones: null },
        { numero: 4, peso: 12.5, repeticiones: 7 },
      ],
    },
    {
      ejercicio_rutina_id: 19,
      ejercicio: { id: 6, nombre: null },
      observacion: null,
      plan: null,
      series: [{ numero: 3, peso: null, repeticiones: 8 }],
    },
    {
      ejercicio_rutina_id: 20,
      ejercicio: { id: 8, nombre: 'Sentadilla con pausa' },
      observacion: null,
      plan: { semana: 3, rir: null, series: [] },
      series: [],
    },
  ],
}

function pagina(registroId = 25) {
  return (
    <MemoryRouter>
      <RegistroDetallePage registroId={registroId} destinoHistorial="/historial-de-prueba" />
    </MemoryRouter>
  )
}

function pendiente() {
  let resolver!: (datos: RegistroDetalleResponse) => void
  const promesa = new Promise<RegistroDetalleResponse>((resolve) => { resolver = resolve })
  return { promesa, entregar: (datos: RegistroDetalleResponse) => act(async () => resolver(datos)) }
}

beforeEach(() => {
  obtener.mockReset()
})

describe('RegistroDetallePage', () => {
  it('carga el registro y compara el plan histórico con lo realizado en orden', async () => {
    const respuesta = pendiente()
    obtener.mockReturnValueOnce(respuesta.promesa)
    render(pagina())

    expect(obtener.mock.calls).toEqual([[25]])
    expect(screen.getByRole('status')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toHaveAttribute(
      'href', '/historial-de-prueba',
    )

    await respuesta.entregar(registro)

    expect(screen.getByRole('heading', { name: 'Tren inferior' })).toBeVisible()
    expect(screen.getByText('04/12/2026')).toHaveAttribute('datetime', '2026-12-04')
    expect(screen.getByText('Fuerza')).toBeVisible()
    expect(screen.getByText('Completé el entrenamiento sin molestias.')).toBeVisible()
    expect(screen.getByText('Cuidé la técnica.')).toBeVisible()
    const ejercicios = screen.getAllByRole('article')
    expect(ejercicios.map((ejercicio) => within(ejercicio).getByRole('heading').textContent)).toEqual([
      'Sentadilla', 'Ejercicio #6', 'Sentadilla con pausa',
    ])
    expect(within(ejercicios[0]).getByText('Semana 3')).toBeVisible()
    expect(within(ejercicios[0]).getByText('RIR objetivo 0')).toBeVisible()
    const tabla = within(screen.getByRole('table', { name: 'Series de Sentadilla' }))
    expect(tabla.getByRole('columnheader', { name: 'Planificado' })).toBeVisible()
    expect(tabla.getByRole('columnheader', { name: 'Realizado' })).toBeVisible()
    expect(tabla.getByRole('columnheader', { name: 'Peso (kg)' })).toBeVisible()
    const filas = tabla.getAllByRole('row').slice(2)
    expect(filas.map((fila) => [
      within(fila).getByRole('rowheader').textContent,
      ...within(fila).getAllByRole('cell').map((celda) => celda.textContent),
    ])).toEqual([
      ['1', '10', '—', '—'],
      ['2', '—', '0', '—'],
      ['4', '8', '12,5', '7'],
    ])
    expect(within(ejercicios[1]).getByText('Sin plan copiado')).toBeVisible()
    expect(within(ejercicios[1]).getAllByRole('cell').map((celda) => celda.textContent)).toEqual([
      '—', '—', '8',
    ])
    expect(within(ejercicios[2]).getByText('RIR objetivo no especificado')).toBeVisible()
    expect(within(ejercicios[2]).getByText('El plan no contiene series planificadas.')).toBeVisible()
    expect(within(ejercicios[2]).getByText('No hay series para mostrar.')).toBeVisible()
  })

  it('muestra el registro sin ejercicios ni nombres y omite la observación ausente', async () => {
    obtener.mockResolvedValueOnce({
      ...registro, dia: { id: 4, nombre: null }, rutina_nombre: null,
      observacion_general: null, ejercicios: [],
    })
    render(pagina())

    expect(await screen.findByRole('heading', { name: 'Día de entrenamiento no disponible' })).toBeVisible()
    expect(screen.getByText('Rutina no disponible')).toBeVisible()
    expect(screen.queryByText('Observación general')).not.toBeInTheDocument()
    expect(screen.getByText('Este registro no tiene ejercicios.')).toBeVisible()
  })

  it.each([
    [403, 'No tenés acceso a este alumno.'],
    [404, 'El registro no existe.'],
  ])('muestra el mensaje HTTP %i y mantiene el enlace de regreso', async (status, mensaje) => {
    obtener.mockRejectedValueOnce(new ApiError(status, mensaje))
    render(pagina())

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('permite reintentar el mismo registro después de un error de consulta', async () => {
    const user = userEvent.setup()
    const respuesta = pendiente()
    obtener.mockRejectedValueOnce(new Error('Error de red')).mockReturnValueOnce(respuesta.promesa)
    render(pagina())

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el detalle.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(screen.getByRole('status')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await respuesta.entregar(registro)
    expect(screen.getByRole('heading', { name: 'Tren inferior' })).toBeVisible()
    expect(obtener.mock.calls).toEqual([[25], [25]])
  })

  it('limpia datos y errores al cambiar el ID e ignora respuestas tardías', async () => {
    const demorada = pendiente()
    const vigente = pendiente()
    obtener.mockResolvedValueOnce(registro)
      .mockRejectedValueOnce(new ApiError(404, 'El registro no existe.'))
      .mockReturnValueOnce(demorada.promesa)
      .mockReturnValueOnce(vigente.promesa)
    const { rerender } = render(pagina())
    expect(await screen.findByText('Tren inferior')).toBeVisible()

    rerender(pagina(26))
    expect(screen.queryByText('Tren inferior')).not.toBeInTheDocument()
    expect(await screen.findByRole('alert')).toBeVisible()
    rerender(pagina(27))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeVisible()
    rerender(pagina(28))

    await vigente.entregar({ ...registro, id: 28, dia: { id: 6, nombre: 'Tren superior' } })
    await demorada.entregar({ ...registro, id: 27 })

    expect(screen.getByRole('heading', { name: 'Tren superior' })).toBeVisible()
    expect(screen.queryByText('Tren inferior')).not.toBeInTheDocument()
    expect(obtener.mock.calls).toEqual([[25], [26], [27], [28]])
  })
})
