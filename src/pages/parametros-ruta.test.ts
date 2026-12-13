import { describe, expect, it } from 'vitest'
import { leerId, leerNombreAlumno } from './parametros-ruta'

describe('leerId', () => {
  it.each([
    ['1', 1],
    ['00042', 42],
    [String(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER],
  ])('convierte el identificador decimal %s en %i', (valor, esperado) => {
    expect(leerId(valor)).toBe(esperado)
  })

  it.each([
    undefined,
    '',
    '0',
    '-1',
    '+1',
    '1.5',
    '1e2',
    '0x10',
    ' 1',
    '1\n',
    String(Number.MAX_SAFE_INTEGER + 1),
  ])('rechaza el identificador inválido %j', (valor) => {
    expect(leerId(valor)).toBeNull()
  })
})

describe('leerNombreAlumno', () => {
  it.each(['Luis Gómez', ''])('conserva el nombre de tipo string %j', (nombreAlumno) => {
    expect(leerNombreAlumno({ nombreAlumno })).toBe(nombreAlumno)
  })

  it.each([
    undefined,
    null,
    'Luis Gómez',
    {},
    { nombreAlumno: null },
    { nombreAlumno: 12 },
  ])('devuelve undefined si el state %j no contiene un nombre válido', (contexto) => {
    expect(leerNombreAlumno(contexto)).toBeUndefined()
  })
})
