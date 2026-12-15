import type { EjercicioProgresionResponse, ProgresionResponse } from '../../../shared/types/api'
import { apiFetch } from '../../../shared/api/client'

export function listarEjerciciosConPeso(
  alumnoId?: number,
): Promise<EjercicioProgresionResponse[]> {
  const ruta = '/progresion/ejercicios'
  if (alumnoId === undefined) {
    return apiFetch<EjercicioProgresionResponse[]>(ruta)
  }

  const parametros = new URLSearchParams({ alumno_id: String(alumnoId) })
  return apiFetch<EjercicioProgresionResponse[]>(`${ruta}?${parametros}`)
}

export function consultarProgresion(
  ejercicioId: number,
  alumnoId?: number,
): Promise<ProgresionResponse> {
  const parametros = new URLSearchParams({ ejercicio_id: String(ejercicioId) })
  if (alumnoId !== undefined) {
    parametros.set('alumno_id', String(alumnoId))
  }

  return apiFetch<ProgresionResponse>(`/progresion?${parametros}`)
}
