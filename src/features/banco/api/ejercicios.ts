import type { Ejercicio } from '../../../shared/types/api'
import { apiFetch } from '../../../shared/api/client'

export interface FiltrosEjercicios {
  nombre?: string
  grupo_muscular?: string
}

export function listarGruposMusculares(): Promise<string[]> {
  return apiFetch<string[]>('/grupos-musculares')
}

/** Los filtros vacíos no se envían; el nombre se manda sin espacios en los extremos. */
export function buscarEjercicios(filtros: FiltrosEjercicios = {}): Promise<Ejercicio[]> {
  const parametros: string[] = []
  const nombre = filtros.nombre?.trim() ?? ''
  const grupo = filtros.grupo_muscular ?? ''

  if (nombre !== '') {
    parametros.push(`nombre=${encodeURIComponent(nombre)}`)
  }

  if (grupo !== '') {
    parametros.push(`grupo_muscular=${encodeURIComponent(grupo)}`)
  }

  return apiFetch<Ejercicio[]>(
    parametros.length === 0 ? '/ejercicios' : `/ejercicios?${parametros.join('&')}`,
  )
}
