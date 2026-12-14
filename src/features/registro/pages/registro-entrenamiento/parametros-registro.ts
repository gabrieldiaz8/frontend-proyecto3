import { esFechaCalendario, hoyCalendario } from './fecha-registro'
import { leerId } from '../../../../shared/routes/parametros-ruta'

const MAX_ID_POSTGRES = 2_147_483_647

export function leerParametrosRegistro(
  dia: string | undefined,
  fecha: string | null,
): { diaId: number; fecha: string } | null {
  const diaId = leerId(dia)
  if (diaId === null || diaId > MAX_ID_POSTGRES) return null
  if (fecha !== null && !esFechaCalendario(fecha)) return null

  return { diaId, fecha: fecha ?? hoyCalendario() }
}

export function rutaRegistroEntrenamiento(diaId: number, fecha: string): string {
  return `/registro/${diaId}?${new URLSearchParams({ fecha })}`
}
