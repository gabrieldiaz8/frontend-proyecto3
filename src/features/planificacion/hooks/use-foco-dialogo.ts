import { useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'

export function useFocoDialogo(abierto: boolean, ocupado: boolean, cerrar: () => void) {
  const disparador = useRef<HTMLButtonElement>(null)
  const dialogo = useRef<HTMLElement>(null)
  const cancelar = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (!abierto) return
    const boton = disparador.current
    return () => {
      if (boton?.isConnected) boton.focus()
    }
  }, [abierto])

  useLayoutEffect(() => {
    const panel = dialogo.current
    if (!abierto || panel === null) return

    const foco = document.activeElement
    if (!panel.contains(foco) || foco?.matches(':disabled')) {
      if (ocupado) panel.focus()
      else cancelar.current?.focus()
    } else if (foco === panel && !ocupado) {
      cancelar.current?.focus()
    }
  }, [abierto, ocupado])

  function manejarTeclado(evento: KeyboardEvent<HTMLElement>) {
    if (evento.key === 'Escape') {
      if (!ocupado) {
        evento.preventDefault()
        cerrar()
      }
      return
    }

    if (evento.key !== 'Tab') return
    const panel = evento.currentTarget
    const opciones = Array.from(panel.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input'))
      .filter((control) => !control.disabled)
    const primero = opciones[0]
    const ultimo = opciones[opciones.length - 1]
    const foco = document.activeElement

    if (!primero) {
      evento.preventDefault()
      panel.focus()
    } else if (foco === panel || (evento.shiftKey ? foco === primero : foco === ultimo)) {
      evento.preventDefault()
      if (evento.shiftKey) ultimo.focus()
      else primero.focus()
    }
  }

  return { disparador, dialogo, cancelar, manejarTeclado }
}
