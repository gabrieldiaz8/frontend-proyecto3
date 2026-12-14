import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { ApiError } from '../../../shared/api/client'
import { buscarEjercicios, listarGruposMusculares } from '../api/ejercicios'
import type { Ejercicio } from '../../../shared/types/api'
import { BuscadorEjercicios } from './BuscadorEjercicios'

vi.mock('../api/ejercicios')

const buscarMock = vi.mocked(buscarEjercicios)
const gruposMock = vi.mocked(listarGruposMusculares)

const pressBanca: Ejercicio = { id: 1, nombre: 'Press banca', grupo_muscular: 'Pecho' }
const remo: Ejercicio = { id: 2, nombre: 'Remo con barra', grupo_muscular: 'Espalda' }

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

const montar = (idPrefijo?: string) =>
  render(
    <BuscadorEjercicios
      idPrefijo={idPrefijo}
      renderEjercicio={(ejercicio) => (
        <button type="button">Agregar {ejercicio.nombre}</button>
      )}
    />,
  )

beforeEach(() => {
  vi.useFakeTimers()
  buscarMock.mockReset()
  gruposMock.mockReset()
  gruposMock.mockResolvedValue(['Pecho', 'Espalda'])
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('BuscadorEjercicios', () => {
  it('carga los grupos y muestra cada ejercicio con el contenido que indica la página', async () => {
    buscarMock.mockResolvedValue([pressBanca, remo])

    montar()
    await flush()

    expect(screen.getByRole('option', { name: 'Espalda' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar Press banca' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar Remo con barra' })).toBeInTheDocument()
    expect(buscarMock).toHaveBeenCalledWith({ nombre: '', grupo_muscular: '' })
  })

  it('busca con el nombre sin espacios después del debounce y con el grupo elegido', async () => {
    buscarMock.mockResolvedValue([])

    montar()
    await flush()

    fireEvent.change(screen.getByRole('searchbox', { name: 'Nombre' }), {
      target: { value: '  press ' },
    })
    await flush()
    expect(buscarMock).not.toHaveBeenCalledWith({ nombre: 'press', grupo_muscular: '' })

    await avanzarDebounce()
    expect(buscarMock).toHaveBeenLastCalledWith({ nombre: 'press', grupo_muscular: '' })

    fireEvent.change(screen.getByRole('combobox', { name: 'Grupo muscular' }), {
      target: { value: 'Pecho' },
    })
    await flush()
    expect(buscarMock).toHaveBeenLastCalledWith({ nombre: 'press', grupo_muscular: 'Pecho' })
  })

  it('limpia los filtros y vuelve a buscar el banco completo', async () => {
    buscarMock.mockResolvedValue([])

    montar()
    await flush()

    fireEvent.change(screen.getByRole('combobox', { name: 'Grupo muscular' }), {
      target: { value: 'Espalda' },
    })
    await flush()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    await flush()

    expect(screen.getByRole('combobox', { name: 'Grupo muscular' })).toHaveValue('')
    expect(buscarMock).toHaveBeenLastCalledWith({ nombre: '', grupo_muscular: '' })
  })

  it('muestra el estado vacío cuando no hay resultados', async () => {
    buscarMock.mockResolvedValue([])

    montar()
    await flush()

    expect(screen.getByText('No encontramos ejercicios con esos filtros.')).toBeInTheDocument()
  })

  it('muestra el mensaje del backend y permite reintentar', async () => {
    buscarMock
      .mockRejectedValueOnce(new ApiError(502, 'Servicio no disponible.'))
      .mockResolvedValue([pressBanca])

    montar()
    await flush()

    expect(screen.getByRole('alert')).toHaveTextContent('Servicio no disponible.')

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await flush()

    expect(screen.getByRole('button', { name: 'Agregar Press banca' })).toBeInTheDocument()
  })

  it('muestra un mensaje genérico si el error no viene de la API', async () => {
    buscarMock.mockRejectedValue(new TypeError('Failed to fetch'))

    montar()
    await flush()

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los ejercicios.')
  })

  it('ignora una respuesta vieja que llega después de la nueva', async () => {
    let resolverVieja: (valor: Ejercicio[]) => void = () => undefined
    buscarMock.mockImplementation(({ nombre } = {}) => {
      if (nombre === 'viejo') {
        return new Promise((resolver) => {
          resolverVieja = resolver
        })
      }
      return Promise.resolve(nombre === 'nuevo' ? [remo] : [])
    })

    montar()
    await flush()

    const campo = screen.getByRole('searchbox', { name: 'Nombre' })
    fireEvent.change(campo, { target: { value: 'viejo' } })
    await avanzarDebounce()
    fireEvent.change(campo, { target: { value: 'nuevo' } })
    await avanzarDebounce()

    await act(async () => {
      resolverVieja([pressBanca])
      await Promise.resolve()
    })
    await flush()

    expect(screen.queryByRole('button', { name: 'Agregar Press banca' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar Remo con barra' })).toBeInTheDocument()
  })

  it('usa el prefijo indicado en los ids de los campos', async () => {
    buscarMock.mockResolvedValue([])

    montar('banco-dia-5')
    await flush()

    expect(screen.getByRole('searchbox', { name: 'Nombre' })).toHaveAttribute('id', 'banco-dia-5-nombre')
    expect(screen.getByRole('combobox', { name: 'Grupo muscular' })).toHaveAttribute(
      'id',
      'banco-dia-5-grupo',
    )
  })

  describe('con requiereFiltro', () => {
    const SIN_FILTRO = 'Elegí un grupo muscular o buscá por nombre para ver ejercicios.'

    const montarConFiltro = () =>
      render(
        <BuscadorEjercicios
          requiereFiltro
          renderEjercicio={(ejercicio) => <button type="button">Agregar {ejercicio.nombre}</button>}
        />,
      )

    it('no busca hasta que haya un grupo o un nombre, y vuelve a esperar al limpiar', async () => {
      buscarMock.mockResolvedValue([pressBanca])

      montarConFiltro()
      await flush()

      expect(screen.getByText(SIN_FILTRO)).toBeInTheDocument()
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(buscarMock).not.toHaveBeenCalled()

      fireEvent.change(screen.getByRole('combobox', { name: 'Grupo muscular' }), {
        target: { value: 'Pecho' },
      })
      await flush()
      expect(buscarMock).toHaveBeenCalledExactlyOnceWith({ nombre: '', grupo_muscular: 'Pecho' })
      expect(screen.getByRole('button', { name: 'Agregar Press banca' })).toBeInTheDocument()
      expect(screen.queryByText(SIN_FILTRO)).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
      await avanzarDebounce()
      expect(screen.getByText(SIN_FILTRO)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Agregar Press banca' })).not.toBeInTheDocument()
      expect(buscarMock).toHaveBeenCalledOnce()
    })

    it('busca por nombre aunque no haya grupo elegido', async () => {
      buscarMock.mockResolvedValue([remo])

      montarConFiltro()
      await flush()

      fireEvent.change(screen.getByRole('searchbox', { name: 'Nombre' }), { target: { value: 'remo' } })
      await avanzarDebounce()

      expect(buscarMock).toHaveBeenCalledExactlyOnceWith({ nombre: 'remo', grupo_muscular: '' })
      expect(screen.getByRole('button', { name: 'Agregar Remo con barra' })).toBeInTheDocument()
    })

    it('un nombre de solo espacios no cuenta como filtro', async () => {
      montarConFiltro()
      await flush()

      fireEvent.change(screen.getByRole('searchbox', { name: 'Nombre' }), { target: { value: '   ' } })
      await avanzarDebounce()

      expect(screen.getByText(SIN_FILTRO)).toBeInTheDocument()
      expect(buscarMock).not.toHaveBeenCalled()
    })

    it('descarta una respuesta que llega después de limpiar los filtros', async () => {
      let resolver: (valor: Ejercicio[]) => void = () => undefined
      buscarMock.mockReturnValue(new Promise((r) => (resolver = r)))

      montarConFiltro()
      await flush()

      fireEvent.change(screen.getByRole('combobox', { name: 'Grupo muscular' }), {
        target: { value: 'Pecho' },
      })
      await flush()
      fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
      await flush()

      await act(async () => {
        resolver([pressBanca])
        await Promise.resolve()
      })
      await flush()

      expect(screen.getByText(SIN_FILTRO)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Agregar Press banca' })).not.toBeInTheDocument()
    })
  })
})
