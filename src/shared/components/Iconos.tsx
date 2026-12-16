import type { ReactNode } from 'react'

// Íconos decorativos de trazo (estilo Lucide). Siempre acompañan un texto visible.
function Icono({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icono"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function IconoRutina() {
  return (
    <Icono>
      <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />
    </Icono>
  )
}

export function IconoRegistros() {
  return (
    <Icono>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M9 12h6M9 16h4" />
    </Icono>
  )
}

export function IconoProgresion() {
  return (
    <Icono>
      <path d="M3 3v18h18" />
      <path d="m7 15 4-4 3 3 6-6" />
    </Icono>
  )
}

export function IconoAlumnos() {
  return (
    <Icono>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </Icono>
  )
}

export function IconoEjercicios() {
  return (
    <Icono>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </Icono>
  )
}

export function IconoSubir() {
  return (
    <Icono>
      <path d="m18 15-6-6-6 6" />
    </Icono>
  )
}

export function IconoBajar() {
  return (
    <Icono>
      <path d="m6 9 6 6 6-6" />
    </Icono>
  )
}

export function IconoQuitar() {
  return (
    <Icono>
      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </Icono>
  )
}

export function IconoEditar() {
  return (
    <Icono>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Icono>
  )
}

export function IconoCerrar() {
  return (
    <Icono>
      <path d="M18 6 6 18M6 6l12 12" />
    </Icono>
  )
}
