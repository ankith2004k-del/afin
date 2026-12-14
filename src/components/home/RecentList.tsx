import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { getCategoryIcon } from '../../lib/categoryIcons'
import { formatDay, money } from '../../lib/format'
import type { RecentItem, TransactionChannel } from '../../lib/finance'

interface RecentListProps {
  items: RecentItem[]
  total: number
}

const channelLabel: Record<TransactionChannel, string> = {
  cash: 'Cash',
  online: 'Online',
  savings: 'Savings',
  unassigned: 'No account',
}

export default function RecentList({ items, total }: RecentListProps) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-ink">Recent</h2>
        <Link
          to="/transactions"
          className="inline-flex items-center gap-1 text-sm text-accent"
        >
          View all <ArrowUpRight size={15} />
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          No transactions recorded for this month.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {items.map(({ transaction, channel }) => {
            const isIncome = transaction.type === 'income'
            const Icon = isIncome
              ? ArrowDownRight
              : getCategoryIcon(transaction.category)

            return (
              <li
                key={transaction.id}
                className="flex items-center gap-3 py-3"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-full bg-surface ${
                    isIncome ? 'text-positive' : 'text-negative'
                  }`}
                >
                  <Icon size={17} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-ink">
                    {transaction.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span>{transaction.category}</span>
                    <span>{formatDay(transaction.date)}</span>
                    <span className="rounded-full border border-line px-2 py-px">
                      {channelLabel[channel]}
                    </span>
                  </div>
                </div>

                <strong
                  className={`shrink-0 text-sm ${
                    isIncome ? 'text-positive' : 'text-ink'
                  }`}
                >
                  {isIncome ? '+' : '−'}
                  {money(transaction.amount)}
                </strong>
              </li>
            )
          })}
        </ul>
      )}

      {total > items.length && (
        <p className="mt-3 text-xs text-muted">
          Showing {items.length} of {total} transactions
        </p>
      )}
    </section>
  )
}
