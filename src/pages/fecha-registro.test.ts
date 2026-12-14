import { describe, expect, it } from 'vitest'
import { hoyCalendario, validarFechaRegistro } from './fecha-registro'

describe('hoyCalendario', () => {
  it('cambia de fecha a medianoche en Córdoba', () => {
    expect(hoyCalendario(new Date('2026-12-11T02:59:59Z'))).toBe('2026-12-10')
    expect(hoyCalendario(new Date('2026-12-11T03:00:00Z'))).toBe('2026-12-11')
  })
})

describe('validarFechaRegistro', () => {
  const periodo = { inicio: '2024-02-01', fin: '2024-03-31', hoy: '2024-04-01' }

  it.each(['29/02/2024', '2024-02-30', '2024-04-31', '0000-01-01'])(
    'rechaza el valor calendario inválido %s',
    (fecha) => expect(validarFechaRegistro(fecha, periodo)).toBe('Seleccioná una fecha válida.'),
  )

  it('reconoce un día bisiesto real', () => {
    expect(validarFechaRegistro('2024-02-29', periodo)).toBeNull()
    expect(validarFechaRegistro('2100-02-29', periodo)).toBe('Seleccioná una fecha válida.')
  })
})
