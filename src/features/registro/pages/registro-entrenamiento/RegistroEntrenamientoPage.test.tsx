import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../shared/api/client'
import { abrirRegistro, guardarRegistro } from '../../api/registro-entrenamiento'
import type { RegistroAbiertoResponse, RegistroGuardadoResponse } from '../../types/registro-entrenamiento'
import { RegistroEntrenamientoPage } from './RegistroEntrenamientoPage'

vi.mock('../../api/registro-entrenamiento', () => ({
  abrirRegistro: vi.fn(),
  guardarRegistro: vi.fn(),
}))

const abrir = vi.mocked(abrirRegistro)
const guardar = vi.mocked(guardarRegistro)
const fecha = '2026-12-04'
const nuevo: RegistroAbiertoResponse = {
  registro_id: null,
  fecha,
  dia: { id: 5, nombre: 'Pierna' },
  observacion_general: null,
  ejercicios: [
    {
      ejercicio_rutina_id: 31,
      ejercicio: { id: 8, nombre: 'Sentadilla' },
      observacion: null,
      plan: {
        semana: 3,
        rir: 0,
        series: [{ numero: 1, repeticiones: 10 }, { numero: 3, repeticiones: 8 }],
      },
      ultima_carga: {
        fecha: '2026-11-27',
        series: [
          { numero: 1, peso: 0, repeticiones: null },
          { numero: 3, peso: 12.25, repeticiones: 9 },
          { numero: 5, peso: null, repeticiones: 4 },
        ],
      },
      series: [],
    },
    {
      ejercicio_rutina_id: 42,
      ejercicio: { id: 19, nombre: 'Estocada' },
      observacion: null,
      plan: null,
      ultima_carga: null,
      series: [],
    },
  ],
}
const existente: RegistroAbiertoResponse = {
  ...nuevo,
  registro_id: 77,
  observacion_general: 'Observación anterior',
  ejercicios: [
    {
      ...nuevo.ejercicios[0],
      observacion: 'Técnica anterior',
      series: [
        { numero: 1, peso: 0, repeticiones: 7 },
        { numero: 2, peso: 15.5, repeticiones: null },
      ],
    },
    nuevo.ejercicios[1],
  ],
}
const guardado: RegistroGuardadoResponse = { registro_id: 77, creado: true, ejercicios_omitidos: [] }

function pagina(diaId = 5, fechaRegistro = fecha) {
  return <RegistroEntrenamientoPage diaId={diaId} fecha={fechaRegistro} />
}

function ejercicio(nombre = 'Sentadilla') {
  return within(screen.getByRole('article', { name: nombre }))
}

function serie(numero: number) {
  return within(ejercicio().getByRole('rowheader', { name: String(numero) }).closest('tr')!)
}

function botonGuardar() {
  return screen.getByRole('button', { name: 'Guardar registro' })
}

async function montar(registro = nuevo) {
  abrir.mockResolvedValueOnce(registro)
  render(pagina())
  await screen.findByRole('heading', { name: 'Pierna' })
  return userEvent.setup()
}

beforeEach(() => {
  abrir.mockReset()
  guardar.mockReset()
  guardar.mockResolvedValue(guardado)
})

it('abre un registro nuevo con el plan separado y no envía los placeholders al guardar incompleto', async () => {
  const usuario = await montar()

  expect(abrir).toHaveBeenCalledExactlyOnceWith(5, fecha)
  expect(screen.getByRole('heading', { level: 1, name: 'Registro de entrenamiento' })).toBeVisible()
  expect(screen.getByText('04/12/2026')).toHaveAttribute('datetime', fecha)
  expect(screen.getAllByRole('heading', { level: 3 }).map((titulo) => titulo.textContent))
    .toEqual(['Sentadilla', 'Estocada'])
  expect(ejercicio().getByRole('heading', { name: 'Planificación' })).toBeVisible()
  expect(ejercicio().getByText('Semana 3 · RIR 0')).toBeVisible()
  expect(ejercicio().getByText('Serie 1 · 10 reps.')).toBeVisible()
  expect(ejercicio('Estocada').getByText('No existe planificación histórica para este ejercicio.'))
    .toBeVisible()
  expect(serie(1).getByLabelText(/^Peso \(kg\), serie /)).toHaveAttribute('placeholder', '0')
  expect(serie(1).getByLabelText(/^Peso \(kg\), serie /)).toHaveValue('')
  expect(serie(1).getByLabelText(/^Repeticiones, serie /)).toHaveAttribute('placeholder', '—')
  expect(serie(3).getByLabelText(/^Peso \(kg\), serie /)).toHaveAttribute('placeholder', '12,25')
  expect(serie(5).getByLabelText(/^Repeticiones, serie /)).toHaveAttribute('placeholder', '4')

  await usuario.click(botonGuardar())
  expect(await screen.findByText('Registro #77 guardado.')).toBeVisible()
  expect(guardar).toHaveBeenCalledExactlyOnceWith({
    dia_id: 5, fecha, ejercicios: [
      { ejercicio_rutina_id: 31, series: [] },
      { ejercicio_rutina_id: 42, series: [] },
    ],
  })
})

it.each([
  [[1, 2, 3], '3 series × 8 reps.'],
  [[1, 3, 5], '3 series × 8 reps. (n.º 1, 3, 5)'],
])('resume repeticiones iguales y conserva la numeración del plan %j', async (numeros, resumen) => {
  const sentadilla = nuevo.ejercicios[0]
  await montar({
    ...nuevo,
    ejercicios: [{
      ...sentadilla,
      plan: {
        semana: 3,
        rir: 0,
        series: numeros.map((numero) => ({ numero, repeticiones: 8 })),
      },
    }],
  })

  expect(ejercicio().getByText('Semana 3 · RIR 0')).toBeVisible()
  expect(ejercicio().getByText(resumen)).toBeVisible()
  expect(ejercicio().queryByText('Serie 1 · 8 reps.')).not.toBeInTheDocument()
})

it('identifica individualmente todas las series del plan con repeticiones diferentes', async () => {
  await montar()
  expect(ejercicio().getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Serie 1 · 10 reps.',
    'Serie 3 · 8 reps.',
  ])
})

it('presenta encabezados compartidos y permite recorrer y eliminar una serie con el teclado', async () => {
  const usuario = await montar()
  const tabla = ejercicio().getByRole('table', { name: 'Series realizadas de Sentadilla' })
  expect(within(tabla).getAllByRole('columnheader').map((campo) => campo.textContent))
    .toEqual(['Serie', 'Peso (kg)', 'Reps.', 'Acción'])
  const primera = serie(1)
  const peso = primera.getByRole('textbox', { name: 'Peso (kg), serie 1' })
  const repeticiones = primera.getByRole('textbox', { name: 'Repeticiones, serie 1' })
  const eliminar = primera.getByRole('button', { name: 'Eliminar serie 1' })

  peso.focus()
  await usuario.tab()
  expect(repeticiones).toHaveFocus()
  await usuario.tab()
  expect(eliminar).toHaveFocus()
  await usuario.keyboard('{Enter}')

  expect(within(tabla).queryByRole('rowheader', { name: '1' })).not.toBeInTheDocument()
  expect(ejercicio().getByText('Serie 1 · 10 reps.')).toBeVisible()
})

it('copia la última carga por número, permite editarla y agregar o quitar series sin modificar el plan', async () => {
  const usuario = await montar()
  await usuario.click(ejercicio().getByRole('button', { name: 'Usar última carga' }))
  expect(serie(1).getByLabelText(/^Peso \(kg\), serie /)).toHaveValue('0')
  expect(serie(1).getByLabelText(/^Repeticiones, serie /)).toHaveValue('')
  expect(serie(3).getByLabelText(/^Peso \(kg\), serie /)).toHaveValue('12,25')
  expect(serie(5).getByLabelText(/^Peso \(kg\), serie /)).toHaveValue('')
  expect(serie(5).getByLabelText(/^Repeticiones, serie /)).toHaveValue('4')

  await usuario.clear(serie(3).getByLabelText(/^Repeticiones, serie /))
  await usuario.click(ejercicio().getByRole('button', { name: 'Eliminar serie 5' }))
  expect(ejercicio().queryByRole('rowheader', { name: '5' })).not.toBeInTheDocument()
  await usuario.click(ejercicio().getByRole('button', { name: 'Agregar serie' }))
  await usuario.type(serie(6).getByLabelText(/^Repeticiones, serie /), '7')
  expect(ejercicio().getByText('Serie 3 · 8 reps.')).toBeVisible()

  await usuario.click(botonGuardar())
  expect(guardar.mock.calls[0][0].ejercicios[0].series).toEqual([
    { numero: 1, peso: 0 },
    { numero: 3, peso: 12.25 },
    { numero: 6, repeticiones: 7 },
  ])
})

it.each([
  ['Peso (kg)', '-2', 'peso no negativo'],
  ['Peso (kg)', '12,345', 'hasta dos decimales'],
  ['Repeticiones', '0', 'repeticiones mayor que cero'],
  ['Repeticiones', '2.5', 'número entero de repeticiones'],
])('valida %s con el valor %s antes de enviar', async (campo, valor, mensaje) => {
  const usuario = await montar()
  const input = serie(1).getByLabelText(campo, { exact: false })
  await usuario.type(input, valor)
  await usuario.click(botonGuardar())

  expect(screen.getByRole('alert')).toHaveTextContent('Sentadilla, serie 1')
  expect(screen.getByRole('alert')).toHaveTextContent(mensaje)
  expect(input).toHaveValue(valor)
  expect(guardar).not.toHaveBeenCalled()
})

it('abre los datos existentes y permite reemplazar todas las series por un arreglo vacío', async () => {
  const usuario = await montar(existente)
  expect(serie(1).getByLabelText(/^Peso \(kg\), serie /)).toHaveValue('0')
  expect(serie(1).getByLabelText(/^Repeticiones, serie /)).toHaveValue('7')
  expect(serie(2).getByLabelText(/^Peso \(kg\), serie /)).toHaveValue('15,5')
  expect(screen.getByLabelText('Observación general (opcional)')).toHaveValue('Observación anterior')
  expect(ejercicio().getByLabelText('Observación del ejercicio (opcional)')).toHaveValue('Técnica anterior')

  await usuario.click(ejercicio().getByRole('button', { name: 'Eliminar serie 1' }))
  await usuario.click(ejercicio().getByRole('button', { name: 'Eliminar serie 2' }))
  expect(ejercicio().getByText('Serie 1 · 10 reps.')).toBeVisible()
  await usuario.click(botonGuardar())

  expect(guardar.mock.calls[0][0].ejercicios[0]).toEqual({ ejercicio_rutina_id: 31, series: [] })
})

it('guarda observaciones nuevas, corrige y envía null al borrar una observación guardada', async () => {
  guardar.mockResolvedValueOnce(guardado).mockResolvedValue({ ...guardado, creado: false })
  const usuario = await montar()
  const general = screen.getByLabelText('Observación general (opcional)')
  const particular = ejercicio().getByLabelText('Observación del ejercicio (opcional)')

  await usuario.type(general, 'Me sentí bien')
  await usuario.type(particular, 'Cuidé la técnica')
  await usuario.click(botonGuardar())
  expect(await screen.findByText('Registro #77 guardado.')).toBeVisible()
  expect(guardar.mock.calls[0][0]).toMatchObject({ observacion_general: 'Me sentí bien' })
  expect(guardar.mock.calls[0][0].ejercicios[0]).toHaveProperty('observacion', 'Cuidé la técnica')

  await usuario.clear(general)
  await usuario.clear(particular)
  await usuario.type(particular, 'Ajusté la técnica')
  await usuario.click(botonGuardar())
  expect(await screen.findByText('Registro #77 guardado.')).toBeVisible()
  expect(guardar.mock.calls[1][0]).toMatchObject({ dia_id: 5, fecha, observacion_general: null })
  expect(guardar.mock.calls[1][0].ejercicios[0]).toHaveProperty('observacion', 'Ajusté la técnica')

  await usuario.click(botonGuardar())
  expect(guardar.mock.calls[2][0]).not.toHaveProperty('observacion_general')
  expect(guardar.mock.calls[2][0].ejercicios[0]).not.toHaveProperty('observacion')
  expect(guardar.mock.calls[2][0].ejercicios[1]).not.toHaveProperty('observacion')
})

it('bloquea la edición y el doble envío, conserva los datos tras un error y permite reintentar', async () => {
  let rechazar!: (error: Error) => void
  guardar.mockReturnValueOnce(new Promise((_, reject) => { rechazar = reject }))
  const usuario = await montar()
  const peso = serie(1).getByLabelText(/^Peso \(kg\), serie /)
  const boton = botonGuardar()
  const formulario = boton.closest('form')!
  await usuario.type(peso, '0')

  act(() => {
    fireEvent.submit(formulario)
    fireEvent.submit(formulario)
  })
  expect(guardar).toHaveBeenCalledTimes(1)
  expect(boton).toBeDisabled()
  expect(peso).toBeDisabled()

  await act(async () => rechazar(new ApiError(422, 'La fecha ya no está habilitada.')))
  expect(screen.getByRole('alert')).toHaveTextContent(
    'El guardado no fue confirmado. La fecha ya no está habilitada.',
  )
  expect(peso).toBeEnabled()
  expect(peso).toHaveValue('0')
  await usuario.click(botonGuardar())
  expect(await screen.findByText('Registro #77 guardado.')).toBeVisible()
  expect(guardar.mock.calls[1][0]).toEqual(guardar.mock.calls[0][0])
})

it('conserva el borrador ante un HTTP 409 y consulta de nuevo solo al volver a abrir', async () => {
  const servicio = await vi.importActual<typeof import('../../api/registro-entrenamiento')>(
    '../../api/registro-entrenamiento',
  )
  abrir.mockImplementation(servicio.abrirRegistro)
  guardar.mockImplementation(servicio.guardarRegistro)
  const mensaje = 'El registro fue modificado por otra operación. Volvé a abrirlo antes de guardar.'
  const actualizado = { ...existente, observacion_general: 'Guardado en otra sesión' }
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(existente))
    .mockResolvedValueOnce(Response.json({ error: mensaje }, { status: 409 }))
    .mockResolvedValueOnce(Response.json(actualizado))
  vi.stubGlobal('fetch', fetchMock)

  try {
    const usuario = userEvent.setup()
    const vista = render(pagina())
    await screen.findByRole('heading', { name: 'Pierna' })
    const peso = serie(1).getByLabelText('Peso (kg), serie 1')
    const repeticiones = serie(1).getByLabelText('Repeticiones, serie 1')
    const general = screen.getByLabelText('Observación general (opcional)')
    const particular = ejercicio().getByLabelText('Observación del ejercicio (opcional)')
    const cambios = [
      [peso, '12,25'],
      [repeticiones, '9'],
      [general, 'Borrador general'],
      [particular, 'Borrador del ejercicio'],
    ] as const
    for (const [campo, value] of cambios) fireEvent.change(campo, { target: { value } })

    await usuario.click(botonGuardar())

    expect((await screen.findByRole('alert')).textContent)
      .toBe(`El guardado no fue confirmado. ${mensaje}`)
    for (const [campo, valor] of cambios) {
      expect(campo).toBeInTheDocument()
      expect(campo).toHaveValue(valor)
    }
    expect(screen.queryByText('Registro #77 guardado.')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.map(([, opciones]) => opciones?.method)).toEqual(['GET', 'PUT'])

    vista.rerender(<></>)
    vista.rerender(pagina())
    expect(await screen.findByDisplayValue('Guardado en otra sesión')).toBeVisible()
    expect(abrir.mock.calls).toEqual([[5, fecha], [5, fecha]])
    expect(fetchMock.mock.calls.map(([, opciones]) => opciones?.method)).toEqual(['GET', 'PUT', 'GET'])
  } finally {
    vi.unstubAllGlobals()
  }
})

it('advierte qué ejercicio fue omitido, lo deshabilita y conserva el resto al corregir', async () => {
  guardar.mockResolvedValueOnce({ ...guardado, ejercicios_omitidos: [31] })
  const usuario = await montar()
  const estocada = ejercicio('Estocada')
  const observacion = estocada.getByLabelText('Observación del ejercicio (opcional)')
  await usuario.type(observacion, 'Ejercicio completo')
  await usuario.click(botonGuardar())

  expect(ejercicio().getByText('El ejercicio ya no forma parte de tu rutina.')).toBeVisible()
  expect(serie(1).getByLabelText(/^Peso \(kg\), serie /)).toBeDisabled()
  expect(ejercicio().getByRole('button', { name: 'Agregar serie' })).toBeDisabled()
  expect(observacion).toHaveValue('Ejercicio completo')
  expect(observacion).toBeEnabled()

  await usuario.click(botonGuardar())
  expect(guardar.mock.calls[1][0].ejercicios).toEqual([{ ejercicio_rutina_id: 42, series: [] }])
  expect(ejercicio().getByText('El ejercicio ya no forma parte de tu rutina.')).toBeVisible()
})

it('informa el error de apertura, permite reintentar y muestra el estado sin ejercicios', async () => {
  abrir
    .mockRejectedValueOnce(new ApiError(422, 'El día de entrenamiento ya no está disponible.'))
    .mockResolvedValueOnce({ ...nuevo, ejercicios: [] })
  render(pagina())
  expect(await screen.findByRole('alert')).toHaveTextContent('El día de entrenamiento ya no está disponible.')
  await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByText('Este día de entrenamiento no tiene ejercicios activos.')).toBeVisible()
  expect(abrir.mock.calls).toEqual([[5, fecha], [5, fecha]])
})

it('descarta una apertura anterior si cambian el día de entrenamiento y la fecha', async () => {
  let resolver!: (registro: RegistroAbiertoResponse) => void
  const otraFecha = '2026-12-06'
  abrir
    .mockReturnValueOnce(new Promise((resolve) => { resolver = resolve }))
    .mockResolvedValueOnce({ ...nuevo, dia: { id: 9, nombre: 'Empuje' }, fecha: otraFecha })
  const vista = render(pagina())
  expect(screen.getByRole('status')).toHaveTextContent('Cargando')
  vista.rerender(pagina(9, otraFecha))

  expect(await screen.findByRole('heading', { name: 'Empuje' })).toBeVisible()
  await act(async () => resolver(nuevo))
  expect(screen.getByRole('heading', { name: 'Empuje' })).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Pierna' })).not.toBeInTheDocument()
  expect(abrir.mock.calls).toEqual([[5, fecha], [9, otraFecha]])
})
