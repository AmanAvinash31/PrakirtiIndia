import {
  Area,
  AreaChart,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts'
import { useId } from 'react'
export default function Trend({
  data,
  unit = '',
  bars = false,
}: {
  data: { label: string; value: number }[]
  unit?: string
  bars?: boolean
}) {
  const id = 'trend' + useId().replaceAll(':', '')
  if (!data.length) return <p className="meta">No observations in this selection.</p>
  const Chart = bars ? BarChart : AreaChart
  return (
    <div className="trend" aria-label={'Chart in ' + unit}>
      <ResponsiveContainer width="100%" height={194} minWidth={1}>
        <Chart data={data} margin={{ top: 12, right: 15, bottom: 0, left: -9 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4caa62" stopOpacity={0.48} />
              <stop offset="100%" stopColor="#4caa62" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#dce4df" strokeDasharray="3 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} minTickGap={12} />
          <YAxis
            width={61}
            tickLine={false}
            axisLine={false}
            fontSize={11}
            tickFormatter={(n) => (Math.abs(n) > 10000 ? +(n / 1000).toFixed(1) + 'k' : n)}
          />
          <Tooltip
            contentStyle={{ borderRadius: 10, fontSize: 13 }}
            cursor={{ stroke: '#478355', fill: '#e6f2e7' }}
          />
          {bars ? (
            <Bar
              dataKey="value"
              name={unit || 'Count'}
              fill="#198059"
              radius={[5, 5, 0, 0]}
              maxBarSize={55}
            />
          ) : (
            <Area
              dataKey="value"
              type="linear"
              name={unit || 'Count'}
              stroke="#14774f"
              strokeWidth={2}
              dot={data.length < 12}
              fill={'url(#' + id + ')'}
            />
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  )
}
