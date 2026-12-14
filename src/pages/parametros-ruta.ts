export function leerId(valor: string | undefined): number | null {
  if (!valor || /[^0-9]/.test(valor)) return null
  const id = Number(valor)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function leerNombreAlumno(contexto: unknown): string | undefined {
  if (contexto && typeof contexto === 'object' && 'nombreAlumno' in contexto) {
    const { nombreAlumno } = contexto
    if (typeof nombreAlumno === 'string') return nombreAlumno
  }
}
