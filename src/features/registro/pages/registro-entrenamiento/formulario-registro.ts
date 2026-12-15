import type { GuardarRegistroRequest, RegistroAbiertoResponse } from '../../types/registro-entrenamiento'
import { prepararFilasSeries } from '../../../seguimiento/utils/preparar-filas-series'

export type EjercicioAbierto = RegistroAbiertoResponse['ejercicios'][number]
type Carga = EjercicioAbierto['series'][number]
type EjercicioGuardado = GuardarRegistroRequest['ejercicios'][number]

export interface FilaRegistro {
  numero: number
  peso: string
  repeticiones: string
}

export interface BorradorEjercicio {
  ejercicio: EjercicioAbierto
  filas: FilaRegistro[]
  observacion: string
  observacionGuardada: string
  omitido: boolean
}

const numeroLocal = new Intl.NumberFormat('es-AR', { useGrouping: false, maximumFractionDigits: 2 })

export function textoCarga(valor: number | null | undefined): string {
  return valor == null ? '' : numeroLocal.format(valor)
}

export function iniciarEjercicio(ejercicio: EjercicioAbierto): BorradorEjercicio {
  const referencias = ejercicio.ultima_carga?.series ?? []
  const realizadas = prepararFilasSeries(ejercicio.plan?.series ?? null, ejercicio.series)
  const filas = new Map<number, FilaRegistro>()

  for (const { numero } of referencias) {
    filas.set(numero, { numero, peso: '', repeticiones: '' })
  }
  for (const { numero, pesoRealizado, repeticionesRealizadas } of realizadas) {
    filas.set(numero, {
      numero,
      peso: textoCarga(pesoRealizado),
      repeticiones: textoCarga(repeticionesRealizadas),
    })
  }

  return {
    ejercicio,
    filas: [...filas.values()].sort((a, b) => a.numero - b.numero),
    observacion: ejercicio.observacion ?? '',
    observacionGuardada: ejercicio.observacion ?? '',
    omitido: false,
  }
}

export function copiarUltimaCarga(filas: FilaRegistro[], referencias: Carga[]): FilaRegistro[] {
  const porNumero = new Map(filas.map((fila) => [fila.numero, fila]))
  for (const { numero, peso, repeticiones } of referencias) {
    const anterior = porNumero.get(numero)
    porNumero.set(numero, {
      numero,
      peso: peso === null ? anterior?.peso ?? '' : textoCarga(peso),
      repeticiones: repeticiones === null ? anterior?.repeticiones ?? '' : textoCarga(repeticiones),
    })
  }
  return [...porNumero.values()].sort((a, b) => a.numero - b.numero)
}

export function observacionModificada(actual: string, guardada: string): string | null | undefined {
  if (actual === guardada) return
  return actual === '' ? null : actual
}

export function prepararEjercicios(
  borradores: BorradorEjercicio[],
): { ejercicios: EjercicioGuardado[] } | { error: string } {
  const ejercicios: EjercicioGuardado[] = []

  for (const { ejercicio, filas, observacion, observacionGuardada, omitido } of borradores) {
    if (omitido) continue
    const series: EjercicioGuardado['series'] = []

    for (const { numero, peso, repeticiones } of filas) {
      if (peso === '' && repeticiones === '') continue
      const pesoNumerico = Number(peso.replace(',', '.'))
      const repsNumericas = Number(repeticiones)
      const contexto = `${ejercicio.ejercicio.nombre}, serie ${numero}`

      if (peso !== '' && (!/^(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(peso) ||
        !Number.isFinite(pesoNumerico))) {
        return { error: `${contexto}. Ingresá un peso no negativo con hasta dos decimales.` }
      }
      if (repeticiones !== '' && (!/^\d+$/.test(repeticiones) ||
        !Number.isInteger(repsNumericas) || repsNumericas <= 0)) {
        return { error: `${contexto}. Ingresá un número entero de repeticiones mayor que cero.` }
      }
      series.push({
        numero,
        ...(peso !== '' && { peso: pesoNumerico }),
        ...(repeticiones !== '' && { repeticiones: repsNumericas }),
      })
    }

    const cambio = observacionModificada(observacion, observacionGuardada)
    ejercicios.push({
      ejercicio_rutina_id: ejercicio.ejercicio_rutina_id,
      ...(cambio !== undefined && { observacion: cambio }),
      series,
    })
  }

  return { ejercicios }
}
