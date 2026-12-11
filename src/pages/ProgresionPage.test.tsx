import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { consultarProgresion, listarEjerciciosConPeso } from '../api/progresion'
import type { EjercicioProgresionResponse, ProgresionResponse } from '../types/api'
import { ProgresionPage } from './ProgresionPage'

vi.mock('../api/progresion', () => ({
  listarEjerciciosConPeso: vi.fn(),
  consultarProgresion: vi.fn(),
}))

vi.mock('../components/GraficoProgresion', () => ({
  GraficoProgresion: ({ puntos }: { puntos: ProgresionResponse['puntos'] }) => (
    <div role="img" aria-label="Gráfico de progresión">
      {puntos.map(({ fecha }) => fecha).join(', ')}
    </div>
  ),
}))

const listar = vi.mocked(listarEjerciciosConPeso)
const consultar = vi.mocked(consultarProgresion)

const ejercicios: EjercicioProgresionResponse[] = [
  { ejercicio_id: 8, nombre: 'Sentadilla' },
  { ejercicio_id: 4, nombre: 'Zancada' },
  { ejercicio_id: 9, nombre: null },
]

const progreso: ProgresionResponse = {
  ejercicio: { id: 8, nombre: 'Sentadilla' },
  puntos: [
    { fecha: '2026-12-04', peso_maximo: 22.5 },
    { fecha: '2026-12-06', peso_maximo: 0 },
  ],
}

function respuestaPendiente<T>() {
  let resolver!: (datos: T) => void
  const promesa = new Promise<T>((resolve) => {
    resolver = resolve
  })
  return {
    promesa,
    entregar: (datos: T) => act(async () => resolver(datos)),
  }
}

beforeEach(() => {
  listar.mockReset().mockResolvedValue(ejercicios)
  consultar.mockReset().mockResolvedValue(progreso)
})

describe('ProgresionPage', () => {
  it('carga los ejercicios propios y no consulta pesos hasta que se elige uno', async () => {
    const listado = respuestaPendiente<EjercicioProgresionResponse[]>()
    listar.mockReturnValueOnce(listado.promesa)

    render(<ProgresionPage />)

    expect(screen.getByRole('heading', { name: 'Mi progresión' })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
    expect(listar).toHaveBeenCalledWith(undefined)
    expect(consultar).not.toHaveBeenCalled()

    await listado.entregar(ejercicios)
    const selector = screen.getByRole('combobox', { name: 'Ejercicio' })
    expect(selector).toHaveValue('')
    expect(within(selector).getAllByRole('option').map((opcion) => opcion.textContent))
      .toEqual(['Seleccioná un ejercicio', 'Sentadilla', 'Zancada', 'Ejercicio #9'])
    expect(screen.getByText(/Elegí un ejercicio/)).toBeVisible()
    expect(consultar).not.toHaveBeenCalled()
  })

  it('consulta los ejercicios y la progresión del alumno recibido', async () => {
    const user = userEvent.setup()
    render(<ProgresionPage alumnoId={15} nombreAlumno="Ana" />)

    expect(screen.getByRole('heading', { name: 'Progresión de Ana' })).toBeVisible()
    expect(listar).toHaveBeenCalledWith(15)
    await user.selectOptions(await screen.findByRole('combobox'), '8')

    expect(consultar).toHaveBeenCalledWith(8, 15)
    expect(await screen.findByRole('table')).toBeVisible()
  })

  it('informa cuando no hay ejercicios con peso registrado', async () => {
    listar.mockResolvedValueOnce([])
    render(<ProgresionPage />)

    expect(await screen.findByText('No hay ejercicios con peso registrado.')).toBeVisible()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('muestra el error de ejercicios y permite reintentar el listado', async () => {
    listar.mockRejectedValueOnce(new ApiError(403, 'No tenés acceso a este alumno.'))
    const user = userEvent.setup()
    render(<ProgresionPage alumnoId={15} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('No tenés acceso a este alumno.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('combobox')).toBeVisible()
    expect(listar).toHaveBeenCalledTimes(2)
    expect(consultar).not.toHaveBeenCalled()
  })

  it('muestra la carga del ejercicio y presenta fechas locales, decimales y cero en orden', async () => {
    const pesos = respuestaPendiente<ProgresionResponse>()
    consultar.mockReturnValueOnce(pesos.promesa)
    const user = userEvent.setup()
    render(<ProgresionPage />)

    await user.selectOptions(await screen.findByRole('combobox'), '8')
    expect(consultar).toHaveBeenCalledWith(8, undefined)
    const resultados = within(screen.getByRole('region', { name: 'Resultados de progresión' }))
    expect(resultados.getByRole('status')).toBeVisible()

    await pesos.entregar(progreso)
    expect(resultados.getByRole('img', { name: 'Gráfico de progresión' })).toBeVisible()
    const tabla = resultados.getByRole('table', { name: 'Peso máximo por fecha' })
    const [, primero, segundo] = within(tabla).getAllByRole('row')
    expect(within(primero).getByText('04/12/2026')).toHaveAttribute('datetime', '2026-12-04')
    expect(primero).toHaveTextContent(/22,5\s*kg/)
    expect(segundo).toHaveTextContent(/06\/12\/2026.*0\s*kg/)
  })

  it('conserva un ejercicio histórico sin nombre con un único punto', async () => {
    consultar.mockResolvedValueOnce({
      ejercicio: { id: 9, nombre: null },
      puntos: [{ fecha: '2026-12-04', peso_maximo: 0 }],
    })
    const user = userEvent.setup()
    render(<ProgresionPage />)

    await user.selectOptions(await screen.findByRole('combobox'), '9')

    expect(await screen.findByRole('heading', { name: 'Ejercicio #9' })).toBeVisible()
    const tabla = screen.getByRole('table')
    expect(within(tabla).getAllByRole('row')).toHaveLength(2)
    expect(tabla).toHaveTextContent(/0\s*kg/)
  })

  it('muestra el error de progresión y reintenta solo esa consulta hasta mostrar el estado vacío', async () => {
    consultar
      .mockRejectedValueOnce(new ApiError(404, 'El ejercicio no existe en el banco.'))
      .mockResolvedValueOnce({ ...progreso, puntos: [] })
    const user = userEvent.setup()
    render(<ProgresionPage />)

    await user.selectOptions(await screen.findByRole('combobox'), '8')
    expect(await screen.findByRole('alert')).toHaveTextContent('El ejercicio no existe en el banco.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('No hay pesos registrados para este ejercicio.')).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Gráfico de progresión' })).not.toBeInTheDocument()
    expect(listar).toHaveBeenCalledTimes(1)
    expect(consultar.mock.calls).toEqual([[8, undefined], [8, undefined]])
  })

  it('limpia los resultados al cambiar de ejercicio e ignora una respuesta anterior', async () => {
    const zancada = respuestaPendiente<ProgresionResponse>()
    const historico = respuestaPendiente<ProgresionResponse>()
    consultar.mockReturnValueOnce(Promise.resolve(progreso))
      .mockReturnValueOnce(zancada.promesa)
      .mockReturnValueOnce(historico.promesa)
    const user = userEvent.setup()
    render(<ProgresionPage />)
    const selector = await screen.findByRole('combobox')

    await user.selectOptions(selector, '8')
    expect(await screen.findByRole('table')).toBeVisible()

    await user.selectOptions(selector, '4')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Gráfico de progresión' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toBeVisible()

    await user.selectOptions(selector, '9')
    await historico.entregar({
      ejercicio: { id: 9, nombre: null },
      puntos: [{ fecha: '2026-12-08', peso_maximo: 5 }],
    })
    await zancada.entregar({
      ejercicio: { id: 4, nombre: 'Zancada' },
      puntos: [{ fecha: '2026-12-09', peso_maximo: 90 }],
    })

    expect(screen.getByRole('heading', { name: 'Ejercicio #9' })).toBeVisible()
    expect(screen.getByRole('table')).toHaveTextContent('08/12/2026')
    expect(screen.getByRole('img', { name: 'Gráfico de progresión' })).toHaveTextContent('2026-12-08')
    expect(screen.queryByText('09/12/2026')).not.toBeInTheDocument()
  })

  it('reinicia la selección y los resultados al cambiar de alumno', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<ProgresionPage alumnoId={15} />)
    await user.selectOptions(await screen.findByRole('combobox'), '8')
    expect(await screen.findByRole('table')).toBeVisible()

    rerender(<ProgresionPage alumnoId={20} />)

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Gráfico de progresión' })).not.toBeInTheDocument()
    expect(await screen.findByRole('combobox')).toHaveValue('')
    expect(listar.mock.calls).toEqual([[15], [20]])
    expect(consultar.mock.calls).toEqual([[8, 15]])
  })

  it('ignora el listado tardío de un alumno anterior', async () => {
    const primero = respuestaPendiente<EjercicioProgresionResponse[]>()
    listar.mockReturnValueOnce(primero.promesa)
      .mockResolvedValueOnce([{ ejercicio_id: 12, nombre: 'Remo' }])
    const { rerender } = render(<ProgresionPage alumnoId={15} />)

    rerender(<ProgresionPage alumnoId={20} />)
    expect(await screen.findByRole('option', { name: 'Remo' })).toBeInTheDocument()

    await primero.entregar(ejercicios)
    expect(screen.queryByRole('option', { name: 'Sentadilla' })).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Remo' })).toBeInTheDocument()
  })
})
