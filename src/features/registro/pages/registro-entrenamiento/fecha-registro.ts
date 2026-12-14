const calendario = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Cordoba',
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function hoyCalendario(instante = new Date()): string {
  const partes = calendario.formatToParts(instante)
  const anio = partes.find(({ type }) => type === 'year')?.value
  const mes = partes.find(({ type }) => type === 'month')?.value
  const dia = partes.find(({ type }) => type === 'day')?.value
  return `${anio?.padStart(4, '0')}-${mes}-${dia}`
}

export function esFechaCalendario(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha.startsWith('0000-')) {
    return false
  }

  const calendarioUtc = new Date(`${fecha}T00:00:00Z`)
  return !Number.isNaN(calendarioUtc.getTime()) && calendarioUtc.toISOString().slice(0, 10) === fecha
}

export function validarFechaRegistro(
  fecha: string,
  { inicio, fin, hoy }: { inicio: string; fin: string; hoy: string },
): string | null {
  if (fecha === '') return 'Tenés que seleccionar una fecha.'
  if (!esFechaCalendario(fecha)) return 'Seleccioná una fecha válida.'

  if (fecha > hoy) return 'No podés seleccionar una fecha futura.'
  if (fecha < inicio || fecha > fin) {
    return 'La fecha debe estar dentro del período de tu rutina vigente.'
  }

  return null
}
