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

export interface DuracionRutinaResponse {
  duracion_semanas: number
}

export interface PropuestaFechaInicioResponse {
  fecha_inicio: string
}

export interface PublicarRutinaRequest {
  fecha_inicio?: string
}

export interface PublicarRutinaResponse {
  id: number
  situacion: Extract<SituacionRutina, 'FUTURA' | 'VIGENTE'>
  fecha_inicio: string
  fecha_fin: string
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

export interface MiRutinaResponse {
  rutina: RutinaVigenteResponse | null
}

export interface RutinaVigenteResponse {
  id: number
  nombre: string
  descripcion: string | null
  /** Fechas calendario en formato YYYY-MM-DD. */
  fecha_inicio: string
  fecha_fin: string
  duracion_semanas: number
  semana_actual: number
  rir: number | null
  dias: DiaMiRutinaResponse[]
}

export interface DiaMiRutinaResponse {
  id: number
  nombre: string
  orden: number
  ejercicios: EjercicioMiRutinaResponse[]
}

export interface EjercicioMiRutinaResponse {
  ejercicio_rutina_id: number
  ejercicio: Ejercicio
  orden: number
  descanso_segundos: number | null
  indicaciones: string | null
  series: {
    numero: number
    repeticiones: number
  }[]
}

/** Cuerpo de POST /rutinas (US-05). El entrenador sale del token. */
export interface CrearRutinaRequest {
  alumno_id: number
  nombre: string
  descripcion?: string
  duracion_semanas: number
}

export interface CrearRutinaResponse {
  id: number
  situacion: 'BORRADOR'
}

/** GET /rutinas/{id} (US-06). Días y ejercicios activos, en orden. */
export interface RutinaCompletaResponse {
  id: number
  alumno_id: number
  nombre: string
  descripcion: string | null
  situacion: SituacionRutina
  duracion_semanas: number
  fecha_inicio: string | null
  fecha_fin: string | null
  fecha_inicio_fijada: boolean
  /** Solo las semanas guardadas; el front completa de 1 a duracion_semanas. */
  semanas: { numero: number; rir: number | null }[]
  dias: DiaRutinaResponse[]
}

export interface ModificarRutinaRequest {
  nombre?: string
  descripcion?: string | null
  duracion_semanas?: number
  fecha_inicio?: string
}

export interface RutinaFuturaResumenResponse {
  id: number
  fecha_inicio: string
  fecha_fin: string
}

export interface ModificarRutinaResponse extends RutinaCompletaResponse {
  rutina_futura?: RutinaFuturaResumenResponse
}

export interface DiaRutinaResponse {
  id: number
  nombre: string
  orden: number
  ejercicios: EjercicioRutinaResponse[]
}

export interface EjercicioRutinaResponse {
  ejercicio_rutina_id: number
  ejercicio: Ejercicio
  orden: number
  descanso_segundos: number | null
  indicaciones: string | null
  /** Solo las semanas con series cargadas. */
  semanas: { numero: number; series: { numero: number; repeticiones: number }[] }[]
}

/** POST /rutinas/{id}/dias. El día va al final. */
export interface CrearDiaRequest {
  nombre: string
}

export interface CrearDiaResponse {
  dia_id: number
}

/** PATCH /rutinas/{id}/dias/{dia_id}. Un campo ausente no cambia. */
export interface ActualizarDiaRequest {
  nombre?: string
  orden?: number
}

/** POST /rutinas/{id}/dias/{dia_id}/ejercicios. Sin orden, va al final. */
export interface AgregarEjercicioRequest {
  ejercicio_id: number
  orden?: number
  descanso_segundos?: number
  indicaciones?: string
}

export interface AgregarEjercicioResponse {
  ejercicio_rutina_id: number
}

/** PATCH /rutinas/{id}/ejercicios/{ejercicio_rutina_id}. Ausente no cambia; null borra el valor. */
export interface ActualizarEjercicioRutinaRequest {
  orden?: number
  descanso_segundos?: number | null
  indicaciones?: string | null
}

/** Una serie planificada: el número lo da su posición en la lista; no hay peso planificado. */
export interface SeriePlanificadaRequest {
  repeticiones: number
}

/** PUT /rutinas/{id}/ejercicios/{ejercicio_rutina_id}/semanas/{semana}. Reemplaza todas las series de esa semana; `[]` las borra. */
export interface ConfigurarSeriesRequest {
  series: SeriePlanificadaRequest[]
}

/** PUT /rutinas/{id}/semanas/{semana}/rir. Único para toda la semana; `null` lo borra. */
export interface ConfigurarRirRequest {
  rir: number | null
}
