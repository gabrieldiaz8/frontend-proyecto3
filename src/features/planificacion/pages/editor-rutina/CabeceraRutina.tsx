import type { RutinaCompletaResponse, SituacionRutina } from '../../../../shared/types/api'

/*
 * Datos generales de la rutina en el editor (US-06). Es un bloque aparte para que US-10 lo pueda
 * reemplazar por el formulario de PATCH /rutinas/{id} sin tocar los días y ejercicios.
 */

const SITUACIONES: Record<SituacionRutina, { texto: string; clase: string }> = {
  BORRADOR: { texto: 'Borrador', clase: 'badge badge--borrador' },
  FUTURA: { texto: 'Futura', clase: 'badge badge--futura' },
  VIGENTE: { texto: 'Vigente', clase: 'badge badge--vigente' },
  FINALIZADA: { texto: 'Finalizada', clase: 'badge badge--finalizada' },
}

function Fecha({ valor }: { valor: string }) {
  const [anio, mes, dia] = valor.split('-')
  return <time dateTime={valor}>{`${dia}/${mes}/${anio}`}</time>
}

interface Props {
  rutina: RutinaCompletaResponse
  nombreAlumno?: string
}

export function CabeceraRutina({ rutina, nombreAlumno }: Props) {
  const situacion = SITUACIONES[rutina.situacion]

  return (
    <section className="tarjeta editor-rutina-cabecera" aria-labelledby="editor-rutina-titulo">
      <div className="editor-rutina-titulo">
        <h1 id="editor-rutina-titulo">{rutina.nombre}</h1>
        <span className={situacion.clase}>{situacion.texto}</span>
      </div>
      {nombreAlumno !== undefined && (
        <p className="editor-rutina-secundario">Para {nombreAlumno}</p>
      )}
      {rutina.descripcion !== null && rutina.descripcion !== '' && (
        <p className="editor-rutina-descripcion">{rutina.descripcion}</p>
      )}
      <dl className="editor-rutina-datos">
        <div>
          <dt>Duración</dt>
          <dd>
            {rutina.duracion_semanas} {rutina.duracion_semanas === 1 ? 'semana' : 'semanas'}
          </dd>
        </div>
        <div>
          <dt>Inicio</dt>
          <dd>{rutina.fecha_inicio === null ? 'Sin fecha' : <Fecha valor={rutina.fecha_inicio} />}</dd>
        </div>
        <div>
          <dt>Finalización</dt>
          <dd>{rutina.fecha_fin === null ? 'Sin fecha' : <Fecha valor={rutina.fecha_fin} />}</dd>
        </div>
      </dl>
    </section>
  )
}
