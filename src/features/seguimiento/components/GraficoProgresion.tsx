import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ProgresionResponse } from '../../../shared/types/api'

interface GraficoProgresionProps {
  puntos: ReadonlyArray<Readonly<ProgresionResponse['puntos'][number]>>
}

const DIA_MS = 86_400_000
const fechaCorta = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
})
const fechaCompleta = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})
const pesoEnKg = new Intl.NumberFormat('es-AR', {
  style: 'unit',
  unit: 'kilogram',
  maximumSignificantDigits: 21,
})

const pesoParaEje = new Intl.NumberFormat('es-AR', {
  maximumSignificantDigits: 6,
})

export function GraficoProgresion({ puntos }: GraficoProgresionProps) {
  if (puntos.length === 0) return null

  const datos = puntos.map(({ fecha, peso_maximo }) => ({
    fechaUtc: Date.parse(`${fecha}T00:00:00Z`),
    peso_maximo,
  }))
  const primeraFecha = datos[0].fechaUtc
  const ultimaFecha = datos[datos.length - 1].fechaUtc
  const margenFecha = primeraFecha === ultimaFecha ? DIA_MS : 0
  const maximo = datos.reduce((peso, punto) => Math.max(peso, punto.peso_maximo), 0)

  return (
    <section aria-label="Gráfico de progresión" style={{ minWidth: 0 }}>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={datos} margin={{ top: 12, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="var(--color-borde)" vertical={false} />
          <XAxis
            dataKey="fechaUtc"
            type="number"
            scale="utc"
            domain={[primeraFecha - margenFecha, ultimaFecha + margenFecha]}
            ticks={datos.map(({ fechaUtc }) => fechaUtc)}
            tickFormatter={(fecha: number) => fechaCorta.format(fecha)}
            interval="preserveStartEnd"
            minTickGap={24}
            padding={{ left: 8, right: 12 }}
            stroke="var(--color-texto-suave)"
            tick={{ fontSize: 12 }}
          />
          <YAxis
            domain={[0, maximo > 0 ? maximo * 1.1 : 1]}
            unit=" kg"
            tickFormatter={(peso: number) => pesoParaEje.format(peso)}
            width="auto"
            stroke="var(--color-texto-suave)"
            tick={{ fontSize: 12 }}
          />
          <Tooltip
            labelFormatter={(fecha) =>
              typeof fecha === 'number' ? fechaCompleta.format(fecha) : fecha
            }
            formatter={(peso) =>
              typeof peso === 'number' ? pesoEnKg.format(peso) : peso
            }
            cursor={{ stroke: 'var(--color-borde)' }}
            contentStyle={{
              backgroundColor: 'var(--color-superficie)',
              borderColor: 'var(--color-borde)',
              color: 'var(--color-texto)',
            }}
            labelStyle={{ color: 'var(--color-texto)' }}
            itemStyle={{ color: 'var(--color-texto)' }}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="peso_maximo"
            name="Peso máximo"
            stroke="var(--color-primario)"
            strokeWidth={2}
            dot={{ r: 4, fill: 'var(--color-primario)' }}
            activeDot={{ r: 6, fill: 'var(--color-primario)', stroke: 'var(--color-fondo)' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </section>
  )
}
