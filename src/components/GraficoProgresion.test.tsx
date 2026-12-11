import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GraficoProgresion } from './GraficoProgresion'

const nombreGrafico = 'Gráfico de progresión'

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(343)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(260)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const marcadores = () =>
  [...screen.getByRole('region', { name: nombreGrafico }).querySelectorAll('.recharts-line-dot')]

describe('GraficoProgresion', () => {
  it('no renderiza un gráfico sin puntos', () => {
    render(<GraficoProgresion puntos={[]} />)

    expect(screen.queryByRole('region', { name: nombreGrafico })).not.toBeInTheDocument()
  })

  it('conserva las fechas calendario, sus distancias temporales y los datos originales', () => {
    const puntos = Object.freeze([
      Object.freeze({ fecha: '2026-12-04', peso_maximo: 0 }),
      Object.freeze({ fecha: '2026-12-05', peso_maximo: 12.5 }),
      Object.freeze({ fecha: '2026-12-08', peso_maximo: 8 }),
    ])
    render(<GraficoProgresion puntos={puntos} />)

    const grafico = within(screen.getByRole('region', { name: nombreGrafico }))
    expect(grafico.getByText('4/12')).toBeInTheDocument()
    expect(grafico.getByText('8/12')).toBeInTheDocument()
    const coordenadas = marcadores().map((punto) => Number(punto.getAttribute('cx')))
    expect(coordenadas).toHaveLength(3)
    const [primera, segunda, tercera] = coordenadas
    expect((tercera - segunda) / (segunda - primera)).toBeCloseTo(3)
  })

  it('muestra un marcador para un único punto de peso cero y su tooltip', async () => {
    render(<GraficoProgresion puntos={[{ fecha: '2026-12-04', peso_maximo: 0 }]} />)

    expect(marcadores()).toHaveLength(1)
    fireEvent.focus(screen.getByRole('application'))
    expect(await screen.findByText('04/12/2026')).toBeInTheDocument()
    expect(within(screen.getByRole('status')).getByText(/^0\s*kg$/)).toBeInTheDocument()
  })

  it('mantiene visibles los puntos de pesos iguales y formatea el peso decimal', async () => {
    render(<GraficoProgresion puntos={[
      { fecha: '2026-12-04', peso_maximo: 12.5 },
      { fecha: '2026-12-08', peso_maximo: 12.5 },
    ]} />)

    const puntos = marcadores()
    expect(puntos).toHaveLength(2)
    expect(puntos[0].getAttribute('cx')).not.toBe(puntos[1].getAttribute('cx'))
    expect(puntos[0].getAttribute('cy')).toBe(puntos[1].getAttribute('cy'))
    fireEvent.focus(screen.getByRole('application'))
    expect(await screen.findByText(/^12,5\s*kg$/)).toBeInTheDocument()
  })
})
