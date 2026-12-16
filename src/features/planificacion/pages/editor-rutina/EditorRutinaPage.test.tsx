import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { ApiError } from '../../../../shared/api/client'
import { agregarDia, configurarSeries, copiarSemana, obtenerRutina } from '../../api/rutinas'
import type { RutinaCompletaResponse } from '../../../../shared/types/api'
import { EditorRutinaPage } from './EditorRutinaPage'

vi.mock('../../api/rutinas')

const obtenerMock = vi.mocked(obtenerRutina)
const agregarDiaMock = vi.mocked(agregarDia)

const rutinaDePrueba = (cambios: Partial<RutinaCompletaResponse> = {}): RutinaCompletaResponse => ({
  id: 12,
  alumno_id: 3,
  nombre: 'Hipertrofia 1',
  descripcion: 'Primer bloque del año',
  situacion: 'VIGENTE',
  duracion_semanas: 3,
  fecha_inicio: '2026-12-07',
  fecha_fin: '2026-12-27',
  fecha_inicio_fijada: false,
  semanas: [
    { numero: 1, rir: 2 },
    { numero: 3, rir: null },
  ],
  dias: [
    {
      id: 5,
      nombre: 'Día A - Piernas',
      orden: 1,
      ejercicios: [
        {
          ejercicio_rutina_id: 40,
          ejercicio: { id: 9, nombre: 'Sentadilla', grupo_muscular: 'Piernas' },
          orden: 1,
          descanso_segundos: 120,
          indicaciones: 'Bajar controlado',
          semanas: [
            { numero: 1, series: [{ numero: 1, repeticiones: 10 }, { numero: 2, repeticiones: 8 }] },
            { numero: 2, series: [{ numero: 1, repeticiones: 6 }] },
          ],
        },
        {
          ejercicio_rutina_id: 41,
          ejercicio: { id: 11, nombre: 'Prensa 45°', grupo_muscular: 'Piernas' },
          orden: 2,
          descanso_segundos: null,
          indicaciones: null,
          semanas: [],
        },
      ],
    },
    { id: 6, nombre: 'Día B - Torso', orden: 2, ejercicios: [] },
  ],
  ...cambios,
})

function UbicacionActual() {
  const ubicacion = useLocation()
  return <p data-testid="ubicacion">{ubicacion.pathname}</p>
}

const montar = (props: { alumnoId?: number; rutinaId?: number; nombreAlumno?: string } = {}) =>
  render(
    <MemoryRouter initialEntries={['/alumnos/3/rutinas/12']}>
      <Routes>
        <Route
          path="/alumnos/:id/rutinas/:rutinaId"
          element={
            <EditorRutinaPage
              alumnoId={props.alumnoId ?? 3}
              rutinaId={props.rutinaId ?? 12}
              nombreAlumno={props.nombreAlumno}
            />
          }
        />
        <Route path="/alumnos/:id/rutinas" element={<UbicacionActual />} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  obtenerMock.mockReset()
  agregarDiaMock.mockReset()
  vi.mocked(configurarSeries).mockReset()
  vi.mocked(copiarSemana).mockReset()
})

describe('EditorRutinaPage', () => {
  it('muestra la cabecera con situación, alumno, descripción, duración y fechas', async () => {
    obtenerMock.mockResolvedValue(rutinaDePrueba())

    montar({ nombreAlumno: 'Lucas Medina' })

    expect(screen.getByRole('status')).toHaveTextContent('Cargando...')
    const cabecera = await screen.findByRole('region', { name: 'Hipertrofia 1' })
    expect(within(cabecera).getByRole('heading', { level: 1, name: 'Hipertrofia 1' })).toBeInTheDocument()
    expect(cabecera).toHaveTextContent('Vigente')
    expect(cabecera).toHaveTextContent('Para Lucas Medina')
    expect(cabecera).toHaveTextContent('Primer bloque del año')
    expect(cabecera).toHaveTextContent('3 semanas')
    expect(cabecera).toHaveTextContent('07/12/2026')
    expect(cabecera).toHaveTextContent('27/12/2026')
    expect(obtenerMock).toHaveBeenCalledExactlyOnceWith(12)
  })

  it('muestra un borrador sin fechas', async () => {
    obtenerMock.mockResolvedValue(
      rutinaDePrueba({ situacion: 'BORRADOR', fecha_inicio: null, fecha_fin: null, descripcion: null }),
    )

    montar()

    const cabecera = await screen.findByRole('region', { name: 'Hipertrofia 1' })
    expect(cabecera).toHaveTextContent('Borrador')
    expect(within(cabecera).getAllByText('Sin fecha')).toHaveLength(2)
    expect(cabecera).not.toHaveTextContent('Para ')
  })

  it('muestra los días en orden con sus ejercicios, series, descanso e indicaciones de la semana 1', async () => {
    obtenerMock.mockResolvedValue(rutinaDePrueba())

    montar()

    const diaA = await screen.findByRole('region', { name: 'Día A - Piernas' })
    const ejercicios = within(diaA).getAllByRole('article')
    expect(ejercicios.map((e) => within(e).getByRole('heading').textContent)).toEqual([
      'Sentadilla',
      'Prensa 45°',
    ])

    const series = within(ejercicios[0]).getByRole('list', { name: 'Series de la semana 1' })
    expect(within(series).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Serie 110 reps.',
      'Serie 28 reps.',
    ])
    expect(ejercicios[0]).toHaveTextContent('Descanso: 120 s')
    expect(ejercicios[0]).toHaveTextContent('Bajar controlado')
    expect(ejercicios[1]).toHaveTextContent('Sin series para esta semana.')
    expect(ejercicios[1]).not.toHaveTextContent('Descanso:')

    expect(screen.getByRole('region', { name: 'Día B - Torso' })).toHaveTextContent(
      'Este día todavía no tiene ejercicios.',
    )
    expect(screen.getByText(/RIR de la semana/)).toHaveTextContent('RIR de la semana: 2')
  })

  it('cambia de semana y muestra las series y el RIR de la semana elegida', async () => {
    const usuario = userEvent.setup()
    obtenerMock.mockResolvedValue(rutinaDePrueba())

    montar()

    const selector = await screen.findByRole('combobox', { name: 'Semana' })
    expect(within(selector).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Semana 1 de 3',
      'Semana 2 de 3',
      'Semana 3 de 3',
    ])

    await usuario.selectOptions(selector, '2')
    const sentadilla = screen.getAllByRole('article')[0]
    expect(within(sentadilla).getByRole('list', { name: 'Series de la semana 2' })).toHaveTextContent(
      'Serie 16 reps.',
    )
    expect(screen.getByText(/RIR de la semana/)).toHaveTextContent('RIR de la semana: Sin definir')

    await usuario.selectOptions(selector, '3')
    expect(within(screen.getAllByRole('article')[0]).getByText('Sin series para esta semana.')).toBeInTheDocument()
    expect(screen.getByText(/RIR de la semana/)).toHaveTextContent('RIR de la semana: Sin definir')
  })

  it('muestra el estado vacío si la rutina no tiene días', async () => {
    obtenerMock.mockResolvedValue(rutinaDePrueba({ dias: [] }))

    montar()

    expect(
      await screen.findByText('Esta rutina todavía no tiene días de entrenamiento.'),
    ).toBeInTheDocument()
  })

  it('avisa que una rutina finalizada no se puede modificar', async () => {
    obtenerMock.mockResolvedValue(rutinaDePrueba({ situacion: 'FINALIZADA' }))

    montar()

    expect(
      await screen.findByText('La rutina está finalizada y no se puede modificar.'),
    ).toBeInTheDocument()
  })

  it('no avisa nada si la rutina se puede modificar', async () => {
    obtenerMock.mockResolvedValue(rutinaDePrueba({ situacion: 'FUTURA' }))

    montar()

    await screen.findByRole('region', { name: 'Hipertrofia 1' })
    expect(screen.queryByText(/no se puede modificar/)).not.toBeInTheDocument()
  })

  it('muestra el mensaje del backend y permite reintentar', async () => {
    const usuario = userEvent.setup()
    obtenerMock
      .mockRejectedValueOnce(new ApiError(404, 'La rutina no existe.'))
      .mockResolvedValue(rutinaDePrueba())

    montar()

    expect(await screen.findByRole('alert')).toHaveTextContent('La rutina no existe.')
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('region', { name: 'Hipertrofia 1' })).toBeInTheDocument()
    expect(obtenerMock).toHaveBeenCalledTimes(2)
  })

  it('muestra un mensaje genérico si el error no viene de la API', async () => {
    obtenerMock.mockRejectedValue(new TypeError('Failed to fetch'))

    montar()

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar la rutina.')
  })

  it('no muestra la rutina si pertenece a otro alumno', async () => {
    obtenerMock.mockResolvedValue(rutinaDePrueba({ alumno_id: 8 }))

    montar({ alumnoId: 3 })

    expect(await screen.findByRole('alert')).toHaveTextContent('La rutina no corresponde a este alumno.')
    expect(screen.queryByRole('heading', { name: 'Hipertrofia 1' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
  })

  it('vuelve a la lista de rutinas del alumno', async () => {
    const usuario = userEvent.setup()
    obtenerMock.mockResolvedValue(rutinaDePrueba())

    montar()

    await usuario.click(await screen.findByRole('link', { name: 'Volver a las rutinas' }))

    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/alumnos/3/rutinas')
  })

  it('muestra el día agregado sin perder la semana elegida', async () => {
    const usuario = userEvent.setup()
    const inicial = rutinaDePrueba()
    obtenerMock
      .mockResolvedValueOnce(inicial)
      .mockResolvedValueOnce({
        ...inicial,
        dias: [...inicial.dias, { id: 7, nombre: 'Día C - Brazos', orden: 3, ejercicios: [] }],
      })
    agregarDiaMock.mockResolvedValue({ dia_id: 7 })

    montar()

    await usuario.selectOptions(await screen.findByRole('combobox', { name: 'Semana' }), '2')
    await usuario.type(screen.getByRole('textbox', { name: 'Nombre del nuevo día' }), 'Día C - Brazos')
    await usuario.click(screen.getByRole('button', { name: 'Agregar día' }))

    expect(await screen.findByRole('region', { name: 'Día C - Brazos' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Semana' })).toHaveValue('2')
    expect(obtenerMock).toHaveBeenCalledTimes(2)
  })

  it('no deja cambiar de semana mientras se edita el RIR', async () => {
    const usuario = userEvent.setup()
    obtenerMock.mockResolvedValue(rutinaDePrueba())

    montar()

    const selector = await screen.findByRole('combobox', { name: 'Semana' })
    await usuario.selectOptions(selector, '2')
    await usuario.click(screen.getByRole('button', { name: 'Editar RIR de la semana 2' }))

    expect(selector).toBeDisabled()
    expect(selector).toHaveAccessibleDescription('Guardá o cancelá los cambios para cambiar de semana.')
    expect(screen.getByRole('spinbutton', { name: 'RIR de la semana 2' })).toHaveValue(null)

    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(selector).toBeEnabled()
    expect(selector).toHaveValue('2')
  })

  it('bloquea el cambio de semana hasta cerrar todos los formularios de la semana', async () => {
    const usuario = userEvent.setup()
    obtenerMock.mockResolvedValue(rutinaDePrueba())

    montar()

    const selector = await screen.findByRole('combobox', { name: 'Semana' })
    await usuario.click(screen.getByRole('button', { name: 'Editar series de Sentadilla' }))
    await usuario.click(screen.getByRole('button', { name: 'Editar RIR de la semana 1' }))
    expect(selector).toBeDisabled()

    const rir = screen.getByRole('spinbutton', { name: 'RIR de la semana 1' }).closest('form')
    await usuario.click(within(rir as HTMLFormElement).getByRole('button', { name: 'Cancelar' }))
    expect(selector).toBeDisabled()

    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(selector).toBeEnabled()
  })

  it('guarda las series de la semana elegida y muestra la rutina actualizada', async () => {
    const usuario = userEvent.setup()
    const conSeriesNuevas = rutinaDePrueba()
    conSeriesNuevas.dias[0].ejercicios[0].semanas = [
      { numero: 1, series: [{ numero: 1, repeticiones: 10 }, { numero: 2, repeticiones: 8 }] },
      { numero: 2, series: [{ numero: 1, repeticiones: 6 }, { numero: 2, repeticiones: 5 }] },
    ]
    obtenerMock.mockResolvedValueOnce(rutinaDePrueba()).mockResolvedValueOnce(conSeriesNuevas)
    vi.mocked(configurarSeries).mockResolvedValue(undefined)

    montar()

    await usuario.selectOptions(await screen.findByRole('combobox', { name: 'Semana' }), '2')
    await usuario.click(screen.getByRole('button', { name: 'Editar series de Sentadilla' }))
    await usuario.click(screen.getByRole('button', { name: 'Agregar serie' }))
    await usuario.type(screen.getByRole('spinbutton', { name: 'Repeticiones de la serie 2' }), '5')
    await usuario.click(screen.getByRole('button', { name: 'Guardar series' }))

    expect(configurarSeries).toHaveBeenCalledExactlyOnceWith(12, 40, 2, {
      series: [{ repeticiones: 6 }, { repeticiones: 5 }],
    })
    const series = await screen.findByRole('list', { name: 'Series de la semana 2' })
    expect(within(series).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('combobox', { name: 'Semana' })).toBeEnabled()
    expect(screen.getByRole('combobox', { name: 'Semana' })).toHaveValue('2')
  })

  it('después de copiar la semana muestra la semana destino actualizada', async () => {
    const usuario = userEvent.setup()
    const copiada = rutinaDePrueba()
    copiada.dias[0].ejercicios[0].semanas = [
      { numero: 1, series: [{ numero: 1, repeticiones: 10 }, { numero: 2, repeticiones: 8 }] },
      { numero: 2, series: [{ numero: 1, repeticiones: 10 }, { numero: 2, repeticiones: 8 }] },
    ]
    copiada.semanas = [
      { numero: 1, rir: 2 },
      { numero: 2, rir: 2 },
    ]
    obtenerMock.mockResolvedValueOnce(rutinaDePrueba()).mockResolvedValueOnce(copiada)
    vi.mocked(copiarSemana).mockResolvedValue(undefined)

    montar()

    await usuario.click(await screen.findByRole('button', { name: 'Copiar series y RIR a la semana 2' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, reemplazar' }))

    expect(copiarSemana).toHaveBeenCalledExactlyOnceWith(12, 1)
    expect(await screen.findByRole('status')).toHaveTextContent('Semana 1 copiada.')
    expect(screen.getByRole('status')).toHaveFocus()
    expect(screen.getByRole('combobox', { name: 'Semana' })).toHaveValue('2')
    expect(screen.getByText(/RIR de la semana/)).toHaveTextContent('RIR de la semana: 2')
    const series = screen.getByRole('list', { name: 'Series de la semana 2' })
    expect(within(series).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 3' })).toBeInTheDocument()
  })

  it('no deja copiar la semana mientras se edita el RIR', async () => {
    const usuario = userEvent.setup()
    obtenerMock.mockResolvedValue(rutinaDePrueba())

    montar()

    await usuario.click(await screen.findByRole('button', { name: 'Editar RIR de la semana 1' }))
    expect(screen.getByRole('button', { name: 'Copiar series y RIR a la semana 2' })).toBeDisabled()
  })
})
