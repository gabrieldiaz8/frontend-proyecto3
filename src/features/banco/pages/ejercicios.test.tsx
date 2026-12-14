import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { ApiError, apiFetch } from '../../../shared/api/client'
import type { Ejercicio } from '../../../shared/types/api'
import { EjerciciosPage } from './EjerciciosPage'

vi.mock('../../../shared/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../shared/api/client')>()
  return {
    ...actual,
    apiFetch: vi.fn(),
  }
})

const apiFetchMock = vi.mocked(apiFetch)

type Implementacion = (ruta: string) => Promise<unknown>

const responderCon = (implementacion: Implementacion): void => {
  apiFetchMock.mockImplementation(
    implementacion as unknown as typeof apiFetch,
  )
}

const grupos = ['Pecho', 'Espalda']

const flush = () =>
  act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })

const avanzarDebounce = async () => {
  await act(async () => {
    vi.advanceTimersByTime(300)
    await Promise.resolve()
  })
  await flush()
}

beforeEach(() => {
  vi.useFakeTimers()
  apiFetchMock.mockReset()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('EjerciciosPage (US-05)', () => {
  it('carga los grupos musculares y lista nombre y grupo', async () => {
    responderCon((ruta) => {
      if (ruta === '/grupos-musculares') {
        return Promise.resolve(grupos)
      }
      return Promise.resolve([
        { id: 1, nombre: 'Press banca', grupo_muscular: 'Pecho' },
      ])
    })

    render(<EjerciciosPage />)
    await flush()

    expect(screen.getByRole('option', { name: 'Pecho' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Espalda' })).toBeInTheDocument()

    const item = screen.getByText('Press banca').closest('li') as HTMLElement
    expect(item).toHaveTextContent('Pecho')

    expect(apiFetchMock).toHaveBeenCalledWith('/grupos-musculares')
    expect(apiFetchMock).toHaveBeenCalledWith('/ejercicios')
  })

  it('combina los filtros de nombre y grupo muscular en los query params', async () => {
    responderCon((ruta) => {
      if (ruta === '/grupos-musculares') {
        return Promise.resolve(grupos)
      }
      return Promise.resolve([])
    })

    render(<EjerciciosPage />)
    await flush()

    fireEvent.change(screen.getByLabelText('Nombre'), {
      target: { value: 'press' },
    })
    await avanzarDebounce()

    fireEvent.change(screen.getByLabelText('Grupo muscular'), {
      target: { value: 'Espalda' },
    })
    await flush()

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/ejercicios?nombre=press&grupo_muscular=Espalda',
    )
  })

  it('muestra el estado vacío cuando no hay resultados', async () => {
    responderCon((ruta) =>
      ruta === '/grupos-musculares'
        ? Promise.resolve(grupos)
        : Promise.resolve([]),
    )

    render(<EjerciciosPage />)
    await flush()

    expect(
      screen.getByText('No encontramos ejercicios con esos filtros.'),
    ).toBeInTheDocument()
  })

  it('muestra el mensaje textual del backend y permite reintentar', async () => {
    let fallar = true

    responderCon((ruta) => {
      if (ruta === '/grupos-musculares') {
        return Promise.resolve(grupos)
      }
      if (fallar) {
        return Promise.reject(new ApiError(502, 'Servicio no disponible.'))
      }
      return Promise.resolve([
        { id: 1, nombre: 'Press banca', grupo_muscular: 'Pecho' },
      ])
    })

    render(<EjerciciosPage />)
    await flush()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Servicio no disponible.',
    )

    fallar = false
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await flush()

    expect(screen.getByText('Press banca')).toBeInTheDocument()
  })

  it('ignora una respuesta vieja que llega después de la nueva', async () => {
    let resolverVieja: (valor: Ejercicio[]) => void = () => undefined
    const vieja = new Promise<Ejercicio[]>((resolver) => {
      resolverVieja = resolver
    })

    responderCon((ruta) => {
      if (ruta === '/grupos-musculares') {
        return Promise.resolve(grupos)
      }
      if (ruta === '/ejercicios?nombre=viejo') {
        return vieja
      }
      if (ruta === '/ejercicios?nombre=nuevo') {
        return Promise.resolve([
          { id: 2, nombre: 'Ejercicio nuevo', grupo_muscular: 'Espalda' },
        ])
      }
      return Promise.resolve([])
    })

    render(<EjerciciosPage />)
    await flush()

    fireEvent.change(screen.getByLabelText('Nombre'), {
      target: { value: 'viejo' },
    })
    await avanzarDebounce()

    fireEvent.change(screen.getByLabelText('Nombre'), {
      target: { value: 'nuevo' },
    })
    await avanzarDebounce()

    expect(screen.getByText('Ejercicio nuevo')).toBeInTheDocument()

    await act(async () => {
      resolverVieja([
        { id: 1, nombre: 'Ejercicio viejo', grupo_muscular: 'Pecho' },
      ])
      await Promise.resolve()
    })
    await flush()

    expect(screen.queryByText('Ejercicio viejo')).not.toBeInTheDocument()
    expect(screen.getByText('Ejercicio nuevo')).toBeInTheDocument()
  })
})
