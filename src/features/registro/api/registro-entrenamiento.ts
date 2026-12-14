import type {
  GuardarRegistroRequest,
  RegistroAbiertoResponse,
  RegistroGuardadoResponse,
} from '../types/registro-entrenamiento'
import { apiFetch } from '../../../shared/api/client'

export function abrirRegistro(diaId: number, fecha: string): Promise<RegistroAbiertoResponse> {
  const parametros = new URLSearchParams({ dia_id: String(diaId), fecha })
  return apiFetch<RegistroAbiertoResponse>(`/registros/abrir?${parametros}`)
}

export function guardarRegistro(cuerpo: GuardarRegistroRequest): Promise<RegistroGuardadoResponse> {
  return apiFetch<RegistroGuardadoResponse>('/registros', { method: 'PUT', body: cuerpo })
}
