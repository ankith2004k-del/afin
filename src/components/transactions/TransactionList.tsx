import type { DayGroupData } from '../../hooks/useTransactionsView'
import type { SavedTransaction } from '../../lib/finance'
import TransactionRow from './TransactionRow'

interface TransactionListProps {
  groups: DayGroupData[]
  onEdit: (transaction: SavedTransaction) => void
}

export default function TransactionList({
  groups,
  onEdit,
}: TransactionListProps) {
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <section key={group.date}>
          <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-widest text-muted">
            {group.heading}
          </h3>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-panel px-4">
            {group.rows.map((row) => (
              <TransactionRow
                key={row.transaction.id}
                row={row}
                onEdit={onEdit}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}