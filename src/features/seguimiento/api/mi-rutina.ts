import type { MiRutinaResponse } from '../../../shared/types/api'
import { apiFetch } from '../../../shared/api/client'

export function consultarMiRutina(): Promise<MiRutinaResponse> {
  return apiFetch<MiRutinaResponse>('/mi-rutina')
}
