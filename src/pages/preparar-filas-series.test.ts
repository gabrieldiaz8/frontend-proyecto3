import { describe, expect, it } from 'vitest'
import { prepararFilasSeries } from './preparar-filas-series'

describe('prepararFilasSeries', () => {
  it('une por número, conserva datos y huecos y no modifica las entradas', () => {
    const planificadas = Object.freeze([
      Object.freeze({ numero: 8, repeticiones: 7 }),
      Object.freeze({ numero: 2, repeticiones: 10 }),
    ])
    const realizadas = Object.freeze([
      Object.freeze({ numero: 8, peso: null, repeticiones: null }),
      Object.freeze({ numero: 5, peso: 0, repeticiones: 12 }),
    ])

    expect(prepararFilasSeries(planificadas, realizadas)).toEqual([
      { numero: 2, repeticionesPlanificadas: 10 },
      { numero: 5, pesoRealizado: 0, repeticionesRealizadas: 12 },
      { numero: 8, repeticionesPlanificadas: 7, pesoRealizado: null, repeticionesRealizadas: null },
    ])
    expect(planificadas.map(({ numero }) => numero)).toEqual([8, 2])
    expect(realizadas.map(({ numero }) => numero)).toEqual([8, 5])
  })

  it('admite plan nulo, plan sin series y dos colecciones vacías', () => {
    const realizadas = [{ numero: 3, peso: 12.5, repeticiones: 8 }]
    const filas = [{ numero: 3, pesoRealizado: 12.5, repeticionesRealizadas: 8 }]

    expect(prepararFilasSeries(null, realizadas)).toEqual(filas)
    expect(prepararFilasSeries([], realizadas)).toEqual(filas)
    expect(prepararFilasSeries([], [])).toEqual([])
    expect(prepararFilasSeries(null, [])).toEqual([])
  })
})
