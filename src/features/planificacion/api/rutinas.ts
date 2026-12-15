import type {
  ActualizarDiaRequest,
  ActualizarEjercicioRutinaRequest,
  AgregarEjercicioRequest,
  AgregarEjercicioResponse,
  ConfigurarRirRequest,
  ConfigurarSeriesRequest,
  CrearDiaRequest,
  CrearDiaResponse,
  CrearRutinaRequest,
  CrearRutinaResponse,
  DuracionRutinaResponse,
  ModificarRutinaRequest,
  ModificarRutinaResponse,
  PropuestaFechaInicioResponse,
  PublicarRutinaRequest,
  PublicarRutinaResponse,
  RutinaCompletaResponse,
} from '../../../shared/types/api'
import { apiFetch } from '../../../shared/api/client'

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

export function obtenerRutina(rutinaId: number): Promise<RutinaCompletaResponse> {
  return apiFetch<RutinaCompletaResponse>(`/rutinas/${rutinaId}`)
}

export function modificarRutina(
  rutinaId: number,
  datos: ModificarRutinaRequest,
): Promise<ModificarRutinaResponse> {
  return apiFetch<ModificarRutinaResponse>(`/rutinas/${rutinaId}`, {
    method: 'PATCH',
    body: datos,
  })
}

export function agregarDia(rutinaId: number, datos: CrearDiaRequest): Promise<CrearDiaResponse> {
  return apiFetch<CrearDiaResponse>(`/rutinas/${rutinaId}/dias`, { method: 'POST', body: datos })
}

export function actualizarDia(
  rutinaId: number,
  diaId: number,
  datos: ActualizarDiaRequest,
): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}/dias/${diaId}`, { method: 'PATCH', body: datos })
}

export function quitarDia(rutinaId: number, diaId: number): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}/dias/${diaId}`, { method: 'DELETE' })
}

export function agregarEjercicio(
  rutinaId: number,
  diaId: number,
  datos: AgregarEjercicioRequest,
): Promise<AgregarEjercicioResponse> {
  return apiFetch<AgregarEjercicioResponse>(`/rutinas/${rutinaId}/dias/${diaId}/ejercicios`, {
    method: 'POST',
    body: datos,
  })
}

export function actualizarEjercicio(
  rutinaId: number,
  ejercicioRutinaId: number,
  datos: ActualizarEjercicioRutinaRequest,
): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}/ejercicios/${ejercicioRutinaId}`, {
    method: 'PATCH',
    body: datos,
  })
}

export function quitarEjercicio(rutinaId: number, ejercicioRutinaId: number): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}/ejercicios/${ejercicioRutinaId}`, {
    method: 'DELETE',
  })
}

export function configurarSeries(
  rutinaId: number,
  ejercicioRutinaId: number,
  semana: number,
  datos: ConfigurarSeriesRequest,
): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}/ejercicios/${ejercicioRutinaId}/semanas/${semana}`, {
    method: 'PUT',
    body: datos,
  })
}

export function configurarRir(
  rutinaId: number,
  semana: number,
  datos: ConfigurarRirRequest,
): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}/semanas/${semana}/rir`, { method: 'PUT', body: datos })
}

/** Copia las series y el RIR de `semana` a la siguiente, reemplazando lo que tenga. Sin cuerpo; 200 sin cuerpo. */
export function copiarSemana(rutinaId: number, semana: number): Promise<void> {
  return apiFetch<void>(`/rutinas/${rutinaId}/semanas/${semana}/copiar-a-siguiente`, { method: 'POST' })
}
