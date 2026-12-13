import { describe, expect, it, vi } from 'vitest'
import { leerParametrosRegistro } from './parametros-registro'

describe('leerParametrosRegistro', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['2147483647', 2_147_483_647],
    ['0042', 42],
  ])('lee el ID %s y conserva la fecha explícita', (valor, diaId) => {
    expect(leerParametrosRegistro(valor, '2026-12-10')).toEqual({
      diaId,
      fecha: '2026-12-10',
    })
  })

  it.each([
    undefined, '', '2147483648', '0', '-1', 'abc', '1.5', '1e3', '+1',
  ])('rechaza el ID inválido %j', (valor) => {
    expect(leerParametrosRegistro(valor, '2026-12-10')).toBeNull()
  })

  it.each(['', '10/12/2026', '2026-02-30', '2026-12-10\n'])(
    'rechaza la fecha explícita inválida %j',
    (fecha) => expect(leerParametrosRegistro('42', fecha)).toBeNull(),
  )

  it('conserva la representación de una fecha bisiesta válida', () => {
    expect(leerParametrosRegistro('42', '2024-02-29')).toEqual({
      diaId: 42,
      fecha: '2024-02-29',
    })
  })

  it('usa el día de Córdoba cuando falta la fecha, aunque en UTC sea el siguiente', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2026-12-11T02:59:59Z'))
      expect(leerParametrosRegistro('42', null)).toEqual({
        diaId: 42,
        fecha: '2026-12-10',
      })
    } finally {
      vi.useRealTimers()
    }
  })
})
