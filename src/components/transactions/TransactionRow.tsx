import { useEffect, useState } from 'react'
import { ArrowDownRight, Pencil } from 'lucide-react'
import type { TransactionRowData } from '../../hooks/useTransactionsView'
import { getCategoryIcon } from '../../lib/categoryIcons'
import { money } from '../../lib/format'
import type { SavedTransaction, TransactionChannel } from '../../lib/finance'

interface TransactionRowProps {
  row: TransactionRowData
  onEdit: (transaction: SavedTransaction) => void
}

const channelLabel: Record<TransactionChannel, string> = {
  cash: 'Cash',
  online: 'Online',
  savings: 'Savings',
  unassigned: 'No account',
}

const EDIT_WINDOW_MS = 60_000

function getRemainingSeconds(createdAt?: string): number {
  if (!createdAt) return 0
  const createdMs = Date.parse(createdAt)
  if (Number.isNaN(createdMs)) return 0
  const remaining = EDIT_WINDOW_MS - (Date.now() - createdMs)
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0
}

export default function TransactionRow({ row, onEdit }: TransactionRowProps) {
  const { transaction, channel, accountName } = row
  const [secondsLeft, setSecondsLeft] = useState(() =>
    getRemainingSeconds(transaction.createdAt),
  )

  useEffect(() => {
    const initial = getRemainingSeconds(transaction.createdAt)
    setSecondsLeft(initial)
    if (initial <= 0) return

    const interval = window.setInterval(() => {
      const next = getRemainingSeconds(transaction.createdAt)
      setSecondsLeft(next)
      if (next <= 0) window.clearInterval(interval)
    }, 1000)

    return () => window.clearInterval(interval)
  }, [transaction.createdAt])

  const canEdit = secondsLeft > 0
  const isIncome = transaction.type === 'income'
  const Icon = isIncome ? ArrowDownRight : getCategoryIcon(transaction.category)

  const content = (
    <>
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-full bg-surface ${
          isIncome ? 'text-positive' : 'text-negative'
        }`}
      >
        <Icon size={17} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">
          {transaction.title}
        </span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
          <span>{transaction.category}</span>
          <span>{accountName}</span>
          <span className="rounded-full border border-line px-2 py-px">
            {channelLabel[channel]}
          </span>
          {canEdit && (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2 py-px font-medium text-accent">
              <Pencil size={10} />
              Edit · {secondsLeft}s
            </span>
          )}
        </span>
        {transaction.notes && (
          <span className="block truncate text-xs text-muted">
            {transaction.notes}
          </span>
        )}
      </span>

      <strong
        className={`shrink-0 text-sm ${
          isIncome ? 'text-positive' : 'text-ink'
        }`}
      >
        {isIncome ? '+' : '−'}
        {money(transaction.amount)}
      </strong>
    </>
  )

  if (!canEdit) {
    return <li className="flex min-w-0 items-center gap-3 py-3">{content}</li>
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => onEdit(transaction)}
        aria-label={`Edit ${transaction.title} (${secondsLeft}s left)`}
        className="flex w-full min-w-0 items-center gap-3 py-3 text-left transition hover:opacity-90"
      >
        {content}
      </button>
    </li>
  )
}