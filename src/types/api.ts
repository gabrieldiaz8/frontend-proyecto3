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
