import type { RegistroEjercicioDetalleResponse } from '../../../shared/types/api'

type SerieRealizada = RegistroEjercicioDetalleResponse['series'][number]
type SeriePlanificada = NonNullable<RegistroEjercicioDetalleResponse['plan']>['series'][number]

interface FilaSerie {
  numero: number
  repeticionesPlanificadas?: number
  pesoRealizado?: number | null
  repeticionesRealizadas?: number | null
}

export function prepararFilasSeries(
  planificadas: readonly SeriePlanificada[] | null,
  realizadas: readonly SerieRealizada[],
): FilaSerie[] {
  const filas = new Map<number, FilaSerie>()

  for (const { numero, repeticiones } of planificadas ?? []) {
    filas.set(numero, { numero, repeticionesPlanificadas: repeticiones })
  }

  for (const { numero, peso, repeticiones } of realizadas) {
    filas.set(numero, {
      ...filas.get(numero),
      numero,
      pesoRealizado: peso,
      repeticionesRealizadas: repeticiones,
    })
  }

  return [...filas.values()].sort((primera, segunda) => primera.numero - segunda.numero)
}
