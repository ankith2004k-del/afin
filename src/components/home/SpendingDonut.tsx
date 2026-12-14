import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { getCategoryIcon } from '../../lib/categoryIcons'
import { money } from '../../lib/format'
import type { CategoryTotal } from '../../lib/finance'

interface SpendingDonutProps {
  categories: CategoryTotal[]
  total: number
}

export default function SpendingDonut({
  categories,
  total,
}: SpendingDonutProps) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-ink">Spending</h2>
        <Link
          to="/analytics"
          className="inline-flex items-center gap-1 text-sm text-accent"
        >
          Analytics <ArrowUpRight size={15} />
        </Link>
      </div>

      {categories.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          No expenses recorded for this month.
        </p>
      ) : (
        <>
          <div className="relative mt-3 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categories}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="90%"
                  paddingAngle={2}
                  stroke="none"
                >
                  {categories.map((category) => (
                    <Cell key={category.name} fill={category.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => money(Number(value))} />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="text-xs text-muted">Spent</div>
                <div className="text-lg font-semibold text-ink">
                  {money(total)}
                </div>
              </div>
            </div>
          </div>

          <ul className="mt-4 space-y-3">
            {categories.map((category) => {
              const Icon = getCategoryIcon(category.name)
              return (
                <li
                  key={category.name}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="flex items-center gap-2 text-sm text-ink">
                    <span style={{ color: category.color }}>
                      <Icon size={16} />
                    </span>
                    {category.name}
                  </span>
                  <span className="text-sm text-ink">
                    <strong>{money(category.amount)}</strong>
                    <span className="ml-2 text-muted">
                      {Math.round(category.percent)}%
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
