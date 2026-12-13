import type { CrearRutinaRequest, CrearRutinaResponse } from '../types/api'
import { apiFetch } from './client'

export function crearRutina(datos: CrearRutinaRequest): Promise<CrearRutinaResponse> {
  return apiFetch<CrearRutinaResponse>('/rutinas', { method: 'POST', body: datos })
}

export function eliminarRutina(rutinaId: number): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}`, { method: 'DELETE' })
}
