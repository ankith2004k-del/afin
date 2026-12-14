import { ArrowDownRight, ArrowUpRight, ChartNoAxesCombined } from 'lucide-react'
import { money } from '../../lib/format'

interface KpiRowProps {
  income: number
  expenses: number
  net: number
  keptPercent: number | null
}

export default function KpiRow({
  income,
  expenses,
  net,
  keptPercent,
}: KpiRowProps) {
  const items = [
    {
      label: 'Income',
      value: money(income),
      Icon: ArrowDownRight,
      color: 'text-positive',
      note: null,
    },
    {
      label: 'Expenses',
      value: money(expenses),
      Icon: ArrowUpRight,
      color: 'text-negative',
      note: null,
    },
    {
      label: 'Net',
      value: money(net),
      Icon: ChartNoAxesCombined,
      color: net >= 0 ? 'text-positive' : 'text-negative',
      note: keptPercent === null ? null : `${keptPercent}% kept`,
    },
  ]

  return (
    <section className="grid grid-cols-3 gap-2" aria-label="This month">
      {items.map(({ label, value, Icon, color, note }) => (
        <article
          key={label}
          className="rounded-2xl border border-line bg-panel p-3"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            {label}
            <Icon size={14} className={color} />
          </div>
          <div className={`mt-2 break-words text-sm font-semibold ${color}`}>
            {value}
          </div>
          {note && <div className="mt-1 text-[11px] text-muted">{note}</div>}
        </article>
      ))}
    </section>
  )
}
