import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { actualizarEjercicio, configurarSeries, quitarEjercicio } from '../../api/rutinas'
import type { ActualizarEjercicioRutinaRequest, EjercicioRutinaResponse } from '../../../../shared/types/api'
import type { Escribir } from './DiasRutina'
import { IconoBajar, IconoCerrar, IconoEditar, IconoQuitar, IconoSubir } from '../../../../shared/components/Iconos'

interface Props {
  rutinaId: number
  ejercicio: EjercicioRutinaResponse
  semana: number
  editable: boolean
  esPrimero: boolean
  esUltimo: boolean
  ocupado: boolean
  escribir: Escribir
  /** Avisa cuando se abre o se cierra el formulario de series, para bloquear el cambio de semana. */
  onEditandoSemana?: (abierto: boolean) => void
}

type Accion = 'mover' | 'editar' | 'series' | 'quitar'

/** Lo que el formulario manda: solo los campos que cambiaron; vacío borra el valor. */
function cambiosDelFormulario(
  ejercicio: EjercicioRutinaResponse,
  descanso: string,
  indicaciones: string,
): ActualizarEjercicioRutinaRequest {
  const cambios: ActualizarEjercicioRutinaRequest = {}
  const descansoNuevo = descanso.trim() === '' ? null : Number(descanso)
  if (descansoNuevo !== ejercicio.descanso_segundos) cambios.descanso_segundos = descansoNuevo
  const indicacionesNuevas = indicaciones === '' ? null : indicaciones
  if (indicacionesNuevas !== (ejercicio.indicaciones === '' ? null : ejercicio.indicaciones)) {
    cambios.indicaciones = indicacionesNuevas
  }
  return cambios
}

interface FilaSerie {
  /** Identifica la fila mientras se edita; el número de serie sale de la posición. */
  clave: number
  repeticiones: string
}

/** Series del ejercicio en una semana: se edita la lista entera y se manda completa (el back la reemplaza). */
function FormularioSeries({
  id,
  nombre,
  semana,
  repeticionesGuardadas,
  ocupado,
  guardando,
  onGuardar,
  onCancelar,
}: {
  id: number
  nombre: string
  semana: number
  repeticionesGuardadas: number[]
  ocupado: boolean
  guardando: boolean
  onGuardar: (repeticiones: number[]) => void
  onCancelar: () => void
}) {
  const [filas, setFilas] = useState<FilaSerie[]>(() =>
    repeticionesGuardadas.map((repeticiones, indice) => ({ clave: indice, repeticiones: String(repeticiones) })),
  )
  const siguienteClave = useRef(repeticionesGuardadas.length)
  // Qué enfocar después del próximo render. Al abrir, la primera serie (o "Agregar serie" si no hay), porque el
  // botón que abrió el formulario desaparece; después, el campo de una serie nueva o "Agregar serie".
  const enfocar = useRef<number | 'agregar' | null>(repeticionesGuardadas.length > 0 ? 0 : 'agregar')
  const campos = useRef(new Map<number, HTMLInputElement>())
  const botonAgregar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const destino = enfocar.current
    if (destino === null) return
    enfocar.current = null
    if (destino === 'agregar') botonAgregar.current?.focus()
    else campos.current.get(destino)?.focus()
  })

  const agregar = () => {
    const clave = siguienteClave.current++
    setFilas((actuales) => [...actuales, { clave, repeticiones: '' }])
    enfocar.current = clave
  }

  const quitar = (clave: number) => {
    setFilas((actuales) => actuales.filter((fila) => fila.clave !== clave))
    enfocar.current = 'agregar'
  }

  const cambiar = (clave: number, repeticiones: string) => {
    setFilas((actuales) => actuales.map((fila) => (fila.clave === clave ? { ...fila, repeticiones } : fila)))
  }

  const guardar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (ocupado) return
    // Un campo vacío se manda como 0 y el back responde con su mensaje de repeticiones (no se valida acá).
    onGuardar(filas.map(({ repeticiones }) => Number(repeticiones)))
  }

  return (
    <form className="editor-rutina-editar-series" noValidate onSubmit={guardar}>
      <fieldset>
        {/* El bloque ya muestra "Series · semana N" a la vista; la leyenda queda para lectores de pantalla. */}
        <legend className="solo-lectores">
          Series de {nombre}, semana {semana}
        </legend>
        {filas.length === 0 && (
          <p className="editor-rutina-secundario">Sin series. Si guardás así, la semana queda sin series.</p>
        )}
        <div className="editor-rutina-fichas">
          {filas.length > 0 && (
            <ol className="editor-rutina-filas-series">
              {filas.map(({ clave, repeticiones }, indice) => {
                const idCampo = `ejercicio-${id}-serie-${clave}`
                return (
                  <li key={clave} className="editor-rutina-ficha">
                    <label htmlFor={idCampo}>Serie {indice + 1}</label>
                    <button
                      aria-label={`Quitar serie ${indice + 1}`}
                      className="editor-rutina-ficha-quitar"
                      disabled={guardando}
                      onClick={() => quitar(clave)}
                      title="Quitar serie"
                      type="button"
                    >
                      <IconoCerrar />
                    </button>
                    <span className="editor-rutina-ficha-valor">
                      <input
                        aria-label={`Repeticiones de la serie ${indice + 1}`}
                        id={idCampo}
                        inputMode="numeric"
                        onChange={(evento) => cambiar(clave, evento.target.value)}
                        ref={(campo) => {
                          if (campo === null) campos.current.delete(clave)
                          else campos.current.set(clave, campo)
                        }}
                        type="number"
                        value={repeticiones}
                      />
                      <span aria-hidden="true">reps.</span>
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
          <button
            className="editor-rutina-ficha-agregar"
            disabled={guardando}
            onClick={agregar}
            ref={botonAgregar}
            type="button"
          >
            <span aria-hidden="true">+</span>
            Agregar serie
          </button>
        </div>
      </fieldset>
      <div className="editor-rutina-editar-series-acciones">
        <button className="boton-secundario" disabled={guardando} onClick={onCancelar} type="button">
          Cancelar
        </button>
        <button className="boton" disabled={ocupado} type="submit">
          {guardando ? 'Guardando…' : 'Guardar series'}
        </button>
      </div>
    </form>
  )
}

/** El ejercicio es del día: quitarlo lo saca de todas las semanas, con sus series. */
function ConfirmarQuitarEjercicio({
  id,
  nombre,
  quitando,
  error,
  onCancelar,
  onConfirmar,
}: {
  id: number
  nombre: string
  quitando: boolean
  error: string | null
  onCancelar: () => void
  onConfirmar: () => void
}) {
  const cancelar = useRef<HTMLButtonElement>(null)

  // Al abrir, y otra vez si quitar falla: mientras espera, el botón de confirmar se deshabilita y el navegador le
  // saca el foco, así que el diálogo dejaría de recibir Escape.
  useEffect(() => {
    cancelar.current?.focus()
  }, [error])

  return (
    <div className="editor-rutina-overlay">
      <section
        aria-describedby={`quitar-ejercicio-${id}-descripcion`}
        aria-labelledby={`quitar-ejercicio-${id}-titulo`}
        aria-modal="true"
        className="editor-rutina-dialogo"
        onKeyDown={(evento) => {
          if (evento.key === 'Escape' && !quitando) onCancelar()
        }}
        role="dialog"
      >
        <h2 id={`quitar-ejercicio-${id}-titulo`}>Quitar ejercicio</h2>
        <p id={`quitar-ejercicio-${id}-descripcion`}>
          ¿Querés quitar «{nombre}»? Se quita de todas las semanas de la rutina, con sus series.
        </p>
        {error !== null && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}
        <div className="editor-rutina-dialogo-acciones">
          <button
            className="boton-secundario"
            disabled={quitando}
            onClick={onCancelar}
            ref={cancelar}
            type="button"
          >
            Cancelar
          </button>
          <button className="boton" disabled={quitando} onClick={onConfirmar} type="button">
            {quitando ? 'Quitando…' : 'Sí, quitar ejercicio'}
          </button>
        </div>
      </section>
    </div>
  )
}

export function EjercicioRutina({
  rutinaId,
  ejercicio,
  semana,
  editable,
  esPrimero,
  esUltimo,
  ocupado,
  escribir,
  onEditandoSemana,
}: Props) {
  const [editando, setEditando] = useState(false)
  const [editandoSeries, setEditandoSeries] = useState(false)
  const [descanso, setDescanso] = useState('')
  const [indicaciones, setIndicaciones] = useState('')
  const [accion, setAccion] = useState<Accion | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmandoQuitar, setConfirmandoQuitar] = useState(false)

  const nombre = ejercicio.ejercicio.nombre
  const id = ejercicio.ejercicio_rutina_id
  // El back solo devuelve las semanas con series cargadas.
  const series = ejercicio.semanas.find(({ numero }) => numero === semana)?.series ?? []

  // Mientras el formulario de series está abierto no se puede cambiar de semana. La limpieza también cubre que
  // el ejercicio deje de mostrarse con el formulario abierto (por ejemplo, si se quita su día).
  useEffect(() => {
    if (!editandoSeries || onEditandoSemana === undefined) return
    onEditandoSemana(true)
    return () => onEditandoSemana(false)
  }, [editandoSeries, onEditandoSemana])

  const ejecutar = async (tipo: Accion, operacion: () => Promise<unknown>, mensajeGenerico: string) => {
    setAccion(tipo)
    setError(null)
    const mensaje = await escribir(operacion, mensajeGenerico)
    setAccion(null)
    setError(mensaje)
    return mensaje === null
  }

  const mover = (desplazamiento: 1 | -1) => {
    void ejecutar(
      'mover',
      () => actualizarEjercicio(rutinaId, id, { orden: ejercicio.orden + desplazamiento }),
      'No se pudo cambiar el orden del ejercicio.',
    )
  }

  const abrirEdicion = () => {
    setDescanso(ejercicio.descanso_segundos === null ? '' : String(ejercicio.descanso_segundos))
    setIndicaciones(ejercicio.indicaciones ?? '')
    setError(null)
    setEditando(true)
  }

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (ocupado) return
    const cambios = cambiosDelFormulario(ejercicio, descanso, indicaciones)
    if (Object.keys(cambios).length === 0) {
      setEditando(false)
      setError(null)
      return
    }
    const ok = await ejecutar(
      'editar',
      () => actualizarEjercicio(rutinaId, id, cambios),
      'No se pudieron guardar los cambios del ejercicio.',
    )
    if (ok) setEditando(false)
  }

  const guardarSeries = async (repeticiones: number[]) => {
    const sinCambios =
      repeticiones.length === series.length &&
      repeticiones.every((valor, indice) => valor === series[indice].repeticiones)
    if (sinCambios) {
      setEditandoSeries(false)
      setError(null)
      return
    }
    const ok = await ejecutar(
      'series',
      () =>
        configurarSeries(rutinaId, id, semana, {
          series: repeticiones.map((valor) => ({ repeticiones: valor })),
        }),
      'No se pudieron guardar las series.',
    )
    if (ok) setEditandoSeries(false)
  }

  const quitar = async () => {
    const ok = await ejecutar('quitar', () => quitarEjercicio(rutinaId, id), 'No se pudo quitar el ejercicio.')
    if (ok) setConfirmandoQuitar(false)
  }

  // Las acciones se ven solo si se puede editar y no hay un formulario abierto en este ejercicio.
  const conAcciones = editable && !editando && !editandoSeries
  const sinDetalles =
    ejercicio.descanso_segundos === null && (ejercicio.indicaciones === null || ejercicio.indicaciones === '')

  return (
    <article className="editor-rutina-ejercicio" aria-labelledby={`ejercicio-${id}`}>
      <div className="editor-rutina-ejercicio-cabecera">
        <div className="editor-rutina-ejercicio-titulo">
          <h4 id={`ejercicio-${id}`}>{nombre}</h4>
          <p className="editor-rutina-secundario">{ejercicio.ejercicio.grupo_muscular}</p>
        </div>

        {conAcciones && (
          <div className="editor-rutina-herramientas">
            {!esPrimero && (
              <button
                aria-label={`Subir ${nombre}`}
                className="boton-secundario boton-icono"
                disabled={ocupado}
                onClick={() => mover(-1)}
                title="Subir"
                type="button"
              >
                <IconoSubir />
              </button>
            )}
            {!esUltimo && (
              <button
                aria-label={`Bajar ${nombre}`}
                className="boton-secundario boton-icono"
                disabled={ocupado}
                onClick={() => mover(1)}
                title="Bajar"
                type="button"
              >
                <IconoBajar />
              </button>
            )}
            <button
              aria-label={`Quitar ${nombre}`}
              className="boton-secundario boton-icono boton-peligro"
              disabled={ocupado}
              onClick={() => {
                setError(null)
                setConfirmandoQuitar(true)
              }}
              title="Quitar ejercicio"
              type="button"
            >
              {accion === 'quitar' ? <span aria-hidden="true">…</span> : <IconoQuitar />}
            </button>
          </div>
        )}
      </div>

      <section className="editor-rutina-bloque" aria-label={`Series de ${nombre}`}>
        <div className="editor-rutina-bloque-cabecera">
          <span className="editor-rutina-bloque-titulo">Series · semana {semana}</span>
          {conAcciones && (
            <button
              aria-label={`Editar series de ${nombre}`}
              className="boton-texto"
              disabled={ocupado}
              onClick={() => {
                setError(null)
                setEditandoSeries(true)
              }}
              type="button"
            >
              <IconoEditar />
              Editar
            </button>
          )}
        </div>

        {editable && editandoSeries ? (
          <FormularioSeries
            guardando={accion === 'series'}
            id={id}
            nombre={nombre}
            ocupado={ocupado}
            onCancelar={() => {
              setEditandoSeries(false)
              setError(null)
            }}
            onGuardar={(repeticiones) => void guardarSeries(repeticiones)}
            repeticionesGuardadas={series.map(({ repeticiones }) => repeticiones)}
            semana={semana}
          />
        ) : series.length === 0 ? (
          <p className="editor-rutina-secundario">Sin series para esta semana.</p>
        ) : (
          <ul className="editor-rutina-series" aria-label={`Series de la semana ${semana}`}>
            {series.map(({ numero, repeticiones }) => (
              <li key={numero}>
                <span>Serie {numero}</span>
                <strong>{repeticiones} reps.</strong>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="editor-rutina-bloque" aria-label={`Descanso e indicaciones de ${nombre}`}>
        <div className="editor-rutina-bloque-cabecera">
          <span className="editor-rutina-bloque-titulo">Descanso e indicaciones</span>
          {conAcciones && (
            <button
              aria-label={`Editar ${nombre}`}
              className="boton-texto"
              disabled={ocupado}
              onClick={abrirEdicion}
              type="button"
            >
              <IconoEditar />
              Editar
            </button>
          )}
        </div>

        {editable && editando ? (
          <form className="editor-rutina-editar-ejercicio" noValidate onSubmit={guardar}>
            <p className="editor-rutina-secundario">El descanso y las indicaciones valen para todas las semanas.</p>
            <div className="campo">
              <label htmlFor={`ejercicio-${id}-descanso`}>Descanso (segundos)</label>
              <input
                id={`ejercicio-${id}-descanso`}
                inputMode="numeric"
                onChange={(evento) => setDescanso(evento.target.value)}
                type="number"
                value={descanso}
              />
              <span className="ayuda">Dejalo vacío para no indicar descanso.</span>
            </div>
            <div className="campo">
              <label htmlFor={`ejercicio-${id}-indicaciones`}>Indicaciones</label>
              <textarea
                id={`ejercicio-${id}-indicaciones`}
                onChange={(evento) => setIndicaciones(evento.target.value)}
                rows={3}
                value={indicaciones}
              />
            </div>
            <div className="acciones">
              <button
                className="boton-secundario"
                disabled={accion === 'editar'}
                onClick={() => {
                  setEditando(false)
                  setError(null)
                }}
                type="button"
              >
                Cancelar
              </button>
              <button className="boton" disabled={ocupado} type="submit">
                {accion === 'editar' ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        ) : sinDetalles ? (
          <p className="editor-rutina-secundario">Sin descanso ni indicaciones.</p>
        ) : (
          <>
            {ejercicio.descanso_segundos !== null && <p>Descanso: {ejercicio.descanso_segundos} s</p>}
            {ejercicio.indicaciones !== null && ejercicio.indicaciones !== '' && (
              <p className="editor-rutina-descripcion">{ejercicio.indicaciones}</p>
            )}
          </>
        )}
      </section>

      {error !== null && !confirmandoQuitar && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}

      {confirmandoQuitar && (
        <ConfirmarQuitarEjercicio
          error={error}
          id={id}
          nombre={nombre}
          onCancelar={() => {
            setConfirmandoQuitar(false)
            setError(null)
          }}
          onConfirmar={() => void quitar()}
          quitando={accion === 'quitar'}
        />
      )}
    </article>
  )
}
