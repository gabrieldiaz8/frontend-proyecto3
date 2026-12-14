import type { RegistroEjercicioDetalleResponse } from '../../../shared/types/api'

interface RegistroEjercicioAbiertoResponse extends RegistroEjercicioDetalleResponse {
  ejercicio: { id: number; nombre: string }
  ultima_carga: {
    fecha: string
    series: RegistroEjercicioDetalleResponse['series']
  } | null
}

export interface RegistroAbiertoResponse {
  registro_id: number | null
  dia: { id: number; nombre: string }
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string
  observacion_general: string | null
  ejercicios: RegistroEjercicioAbiertoResponse[]
}

export interface GuardarRegistroRequest {
  dia_id: number
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string
  observacion_general?: string | null
  ejercicios: {
    ejercicio_rutina_id: number
    observacion?: string | null
    series: {
      numero: number
      peso?: number | null
      repeticiones?: number | null
    }[]
  }[]
}

export interface RegistroGuardadoResponse {
  registro_id: number
  creado: boolean
  ejercicios_omitidos: number[]
}
