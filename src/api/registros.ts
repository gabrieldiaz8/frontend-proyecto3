import type { RegistroDetalleResponse, RegistroListadoResponse } from '../types/api'
import { apiFetch } from './client'

export function listarRegistros(alumnoId?: number): Promise<RegistroListadoResponse[]> {
  const ruta = '/registros'
  if (alumnoId === undefined) {
    return apiFetch<RegistroListadoResponse[]>(ruta)
  }

  const parametros = new URLSearchParams({ alumno_id: String(alumnoId) })
  return apiFetch<RegistroListadoResponse[]>(`${ruta}?${parametros}`)
}

export function obtenerDetalleRegistro(registroId: number): Promise<RegistroDetalleResponse> {
  return apiFetch<RegistroDetalleResponse>(`/registros/${registroId}`)
}
