import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCompact, money } from '../../lib/format'
import type { MonthlyPoint } from '../../lib/finance'

interface CashFlowChartProps {
  months: MonthlyPoint[]
}

export default function CashFlowChart({ months }: CashFlowChartProps) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-base font-semibold text-ink">Cash flow</h2>
      <p className="text-xs text-muted">Income vs expenses, last 6 months</p>

      <div className="mt-4 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={months}
            margin={{ top: 8, right: 4, left: -16, bottom: 0 }}
          >
            <CartesianGrid
              stroke="#292e29"
              strokeDasharray="3 5"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: '#929990', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(value) => formatCompact(Number(value))}
              tick={{ fill: '#929990', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => money(Number(value))}
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            />
            <Bar
              dataKey="income"
              name="Income"
              fill="#b7e4a0"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="expenses"
              name="Expenses"
              fill="#8fa8e8"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <i className="size-2.5 rounded-sm bg-[#b7e4a0]" /> Income
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2.5 rounded-sm bg-[#8fa8e8]" /> Expenses
        </span>
      </div>
    </section>
  )
}
