export type Rol = 'ENTRENADOR' | 'ALUMNO'

export interface Usuario {
  id: number
  nombre: string
  apellido: string
}

export interface AuthResponse {
  token: string
  rol: Rol
  usuario: Usuario
}

export interface Alumno {
  id: number
  nombre: string
  apellido: string
}

export type SituacionRutina =
  | 'BORRADOR'
  | 'FUTURA'
  | 'VIGENTE'
  | 'FINALIZADA'

export interface Rutina {
  id: number
  nombre: string
  situacion: SituacionRutina
  fecha_inicio: string | null
  fecha_fin: string | null
}

export interface Ejercicio {
  id: number
  nombre: string
  grupo_muscular: string
}

export interface ApiErrorBody {
  error: string
}

export interface EjercicioProgresionResponse {
  ejercicio_id: number
  nombre: string | null
}

export interface ProgresionResponse {
  ejercicio: {
    id: number
    nombre: string | null
  }
  puntos: {
    /** Fecha calendario en formato YYYY-MM-DD. */
    fecha: string
    peso_maximo: number
  }[]
}

export interface RegistroListadoResponse {
  id: number
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string
  dia_nombre: string | null
  rutina_nombre: string | null
}

export interface RegistroDetalleResponse {
  id: number
  /** Fecha calendario en formato YYYY-MM-DD. */
  fecha: string
  dia: {
    id: number
    nombre: string | null
  }
  rutina_nombre: string | null
  observacion_general: string | null
  ejercicios: RegistroEjercicioDetalleResponse[]
}

export interface RegistroEjercicioDetalleResponse {
  ejercicio_rutina_id: number
  ejercicio: {
    id: number
    nombre: string | null
  }
  observacion: string | null
  plan: RegistroPlanCopiadoResponse | null
  series: {
    numero: number
    peso: number | null
    repeticiones: number | null
  }[]
}

export interface RegistroPlanCopiadoResponse {
  semana: number
  rir: number | null
  series: {
    numero: number
    repeticiones: number
  }[]
}
