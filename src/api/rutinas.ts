import type {
  CrearRutinaRequest,
  CrearRutinaResponse,
  DuracionRutinaResponse,
  PropuestaFechaInicioResponse,
  PublicarRutinaRequest,
  PublicarRutinaResponse,
} from '../types/api'
import { apiFetch } from './client'

export function crearRutina(datos: CrearRutinaRequest): Promise<CrearRutinaResponse> {
  return apiFetch<CrearRutinaResponse>('/rutinas', { method: 'POST', body: datos })
}

export function eliminarRutina(rutinaId: number): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}`, { method: 'DELETE' })
}

export function obtenerFechaInicioPropuesta(
  alumnoId: number,
): Promise<PropuestaFechaInicioResponse> {
  return apiFetch<PropuestaFechaInicioResponse>(
    `/alumnos/${alumnoId}/rutinas/fecha-inicio-propuesta`,
  )
}

export function obtenerDuracionRutina(
  rutinaId: number,
): Promise<DuracionRutinaResponse> {
  return apiFetch<DuracionRutinaResponse>(`/rutinas/${rutinaId}`)
}

export function publicarRutina(
  rutinaId: number,
  datos: PublicarRutinaRequest,
): Promise<PublicarRutinaResponse> {
  return apiFetch<PublicarRutinaResponse>(`/rutinas/${rutinaId}/publicar`, {
    method: 'POST',
    body: datos,
  })
}
