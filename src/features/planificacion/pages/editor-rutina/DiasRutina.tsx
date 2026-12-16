import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../../../shared/api/client'
import { actualizarDia, agregarDia, obtenerRutina, quitarDia } from '../../api/rutinas'
import { EmptyState } from '../../../../shared/components/AsyncStates'
import type { DiaRutinaResponse, RutinaCompletaResponse } from '../../../../shared/types/api'
import { AgregarEjercicioDia } from './AgregarEjercicioDia'
import { EjercicioRutina } from './EjercicioRutina'
import { IconoBajar, IconoEditar, IconoQuitar, IconoSubir } from '../../../../shared/components/Iconos'

interface Props {
  rutina: RutinaCompletaResponse
  semana: number
  onActualizada: (rutina: RutinaCompletaResponse) => void
  /** Avisa cuando se abre o se cierra un formulario de series, para bloquear el cambio de semana. */
  onEditandoSemana?: (abierto: boolean) => void
}

/** Hace una escritura y, si sale bien, vuelve a pedir la rutina. Devuelve el mensaje de error o `null`. */
export type Escribir = (operacion: () => Promise<unknown>, mensajeGenerico: string) => Promise<string | null>

export const ERROR_AL_REFRESCAR =
  'Se guardó el cambio, pero no se pudo actualizar la rutina mostrada. Recargá la página para verla.'

function ConfirmarQuitarDia({
  dia,
  quitando,
  error,
  onCancelar,
  onConfirmar,
}: {
  dia: DiaRutinaResponse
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

  const cantidad = dia.ejercicios.length
  const consecuencia =
    cantidad === 0
      ? 'El día no tiene ejercicios.'
      : `También se ${cantidad === 1 ? 'elimina su ejercicio' : `eliminan sus ${cantidad} ejercicios`}.`

  return (
    <div className="editor-rutina-overlay">
      <section
        aria-describedby={`quitar-dia-${dia.id}-descripcion`}
        aria-labelledby={`quitar-dia-${dia.id}-titulo`}
        aria-modal="true"
        className="editor-rutina-dialogo"
        onKeyDown={(evento) => {
          if (evento.key === 'Escape' && !quitando) onCancelar()
        }}
        role="dialog"
      >
        <h2 id={`quitar-dia-${dia.id}-titulo`}>Eliminar día</h2>
        <p id={`quitar-dia-${dia.id}-descripcion`}>
          ¿Querés eliminar «{dia.nombre}» de la rutina? {consecuencia}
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
            {quitando ? 'Eliminando…' : 'Sí, eliminar día'}
          </button>
        </div>
      </section>
    </div>
  )
}

function DiaDeEntrenamiento({
  rutinaId,
  dia,
  semana,
  editable,
  esPrimero,
  esUltimo,
  ocupado,
  escribir,
  onEditandoSemana,
}: {
  rutinaId: number
  dia: DiaRutinaResponse
  semana: number
  editable: boolean
  esPrimero: boolean
  esUltimo: boolean
  ocupado: boolean
  escribir: Escribir
  onEditandoSemana?: (abierto: boolean) => void
}) {
  const [renombrando, setRenombrando] = useState(false)
  const [nombre, setNombre] = useState(dia.nombre)
  const [confirmandoQuitar, setConfirmandoQuitar] = useState(false)
  const [accion, setAccion] = useState<'renombrar' | 'mover' | 'quitar' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const ejecutar = async (
    tipo: 'renombrar' | 'mover' | 'quitar',
    operacion: () => Promise<unknown>,
    mensajeGenerico: string,
  ) => {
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
      () => actualizarDia(rutinaId, dia.id, { orden: dia.orden + desplazamiento }),
      'No se pudo cambiar el orden del día.',
    )
  }

  const guardarNombre = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (ocupado) return
    if (nombre === dia.nombre) {
      setRenombrando(false)
      setError(null)
      return
    }
    const ok = await ejecutar(
      'renombrar',
      () => actualizarDia(rutinaId, dia.id, { nombre }),
      'No se pudo renombrar el día.',
    )
    if (ok) setRenombrando(false)
  }

  const quitar = async () => {
    const ok = await ejecutar(
      'quitar',
      () => quitarDia(rutinaId, dia.id),
      'No se pudo quitar el día.',
    )
    // Si salió bien, el día desaparece de la rutina y este componente se desmonta.
    if (ok) setConfirmandoQuitar(false)
  }

  const idNombre = `editor-rutina-dia-${dia.id}-nombre`

  return (
    <section className="tarjeta editor-rutina-dia" aria-labelledby={`dia-${dia.id}`}>
      <div className="editor-rutina-dia-cabecera">
        <h3 id={`dia-${dia.id}`}>{dia.nombre}</h3>

        {editable && !renombrando && (
          <div className="editor-rutina-herramientas">
            {!esPrimero && (
              <button
                aria-label={`Subir ${dia.nombre}`}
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
                aria-label={`Bajar ${dia.nombre}`}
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
              aria-label={`Renombrar ${dia.nombre}`}
              className="boton-secundario"
              disabled={ocupado}
              onClick={() => {
                setNombre(dia.nombre)
                setError(null)
                setRenombrando(true)
              }}
              type="button"
            >
              <IconoEditar />
              Renombrar
            </button>
            <button
              aria-label={`Eliminar ${dia.nombre}`}
              className="boton-secundario boton-peligro"
              disabled={ocupado}
              onClick={() => {
                setError(null)
                setConfirmandoQuitar(true)
              }}
              type="button"
            >
              <IconoQuitar />
              Eliminar
            </button>
          </div>
        )}
      </div>

      {editable && renombrando && (
        <form className="editor-rutina-renombrar" noValidate onSubmit={guardarNombre}>
          <div className="campo">
            <label htmlFor={idNombre}>Nombre del día</label>
            <input
              id={idNombre}
              onChange={(evento) => setNombre(evento.target.value)}
              value={nombre}
            />
          </div>
          <div className="acciones">
            <button
              className="boton-secundario"
              disabled={accion === 'renombrar'}
              onClick={() => {
                setNombre(dia.nombre)
                setRenombrando(false)
                setError(null)
              }}
              type="button"
            >
              Cancelar
            </button>
            <button className="boton" disabled={ocupado} type="submit">
              {accion === 'renombrar' ? 'Guardando…' : 'Guardar nombre'}
            </button>
          </div>
        </form>
      )}

      {error !== null && !confirmandoQuitar && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}

      {dia.ejercicios.length === 0 ? (
        <p className="editor-rutina-secundario">Este día todavía no tiene ejercicios.</p>
      ) : (
        <ol className="editor-rutina-ejercicios">
          {dia.ejercicios.map((ejercicio, indice) => (
            <li key={ejercicio.ejercicio_rutina_id}>
              <EjercicioRutina
                editable={editable}
                ejercicio={ejercicio}
                escribir={escribir}
                esPrimero={indice === 0}
                esUltimo={indice === dia.ejercicios.length - 1}
                ocupado={ocupado}
                onEditandoSemana={onEditandoSemana}
                rutinaId={rutinaId}
                semana={semana}
              />
            </li>
          ))}
        </ol>
      )}

      {editable && (
        <AgregarEjercicioDia dia={dia} escribir={escribir} ocupado={ocupado} rutinaId={rutinaId} />
      )}

      {confirmandoQuitar && (
        <ConfirmarQuitarDia
          dia={dia}
          error={error}
          onCancelar={() => {
            setConfirmandoQuitar(false)
            setError(null)
          }}
          onConfirmar={() => void quitar()}
          quitando={accion === 'quitar'}
        />
      )}
    </section>
  )
}

function AgregarDia({ rutinaId, ocupado, escribir }: { rutinaId: number; ocupado: boolean; escribir: Escribir }) {
  const [nombre, setNombre] = useState('')
  const [agregando, setAgregando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const agregar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    if (ocupado) return
    setAgregando(true)
    setError(null)
    const mensaje = await escribir(() => agregarDia(rutinaId, { nombre }), 'No se pudo agregar el día.')
    setAgregando(false)
    setError(mensaje)
    if (mensaje === null) setNombre('')
  }

  return (
    <form
      aria-label="Agregar día"
      className="formulario editor-rutina-agregar-dia"
      noValidate
      onSubmit={agregar}
    >
      <div className="campo">
        <label htmlFor="editor-rutina-nuevo-dia">Nombre del nuevo día</label>
        <input
          id="editor-rutina-nuevo-dia"
          onChange={(evento) => setNombre(evento.target.value)}
          placeholder="Por ejemplo: Día A - Piernas"
          value={nombre}
        />
      </div>
      {error !== null && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}
      <button className="boton" disabled={ocupado} type="submit">
        {agregando ? 'Agregando…' : 'Agregar día'}
      </button>
    </form>
  )
}

export function DiasRutina({ rutina, semana, onActualizada, onEditandoSemana }: Props) {
  const [ocupado, setOcupado] = useState(false)
  const editable = rutina.situacion !== 'FINALIZADA'

  // Una escritura por vez; después se vuelve a pedir la rutina porque el back recalcula los órdenes.
  const escribir: Escribir = async (operacion, mensajeGenerico) => {
    setOcupado(true)
    try {
      try {
        await operacion()
      } catch (err: unknown) {
        return err instanceof ApiError ? err.message : mensajeGenerico
      }
      try {
        onActualizada(await obtenerRutina(rutina.id))
        return null
      } catch {
        return ERROR_AL_REFRESCAR
      }
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="editor-rutina-dias" aria-labelledby="editor-rutina-dias-titulo">
      <h2 id="editor-rutina-dias-titulo">Días de entrenamiento</h2>
      {rutina.dias.length === 0 ? (
        <EmptyState message="Esta rutina todavía no tiene días de entrenamiento." />
      ) : (
        rutina.dias.map((dia, indice) => (
          <DiaDeEntrenamiento
            key={dia.id}
            dia={dia}
            editable={editable}
            escribir={escribir}
            esPrimero={indice === 0}
            esUltimo={indice === rutina.dias.length - 1}
            ocupado={ocupado}
            onEditandoSemana={onEditandoSemana}
            rutinaId={rutina.id}
            semana={semana}
          />
        ))
      )}
      {editable && <AgregarDia escribir={escribir} ocupado={ocupado} rutinaId={rutina.id} />}
    </section>
  )
}
