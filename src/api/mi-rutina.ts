import type { MiRutinaResponse } from '../types/api'
import { apiFetch } from './client'

export function consultarMiRutina(): Promise<MiRutinaResponse> {
  return apiFetch<MiRutinaResponse>('/mi-rutina')
}
