import type { TransactionTypeFilter } from '../../hooks/useTransactionsView'

interface TypeFilterProps {
  value: TransactionTypeFilter
  onChange: (value: TransactionTypeFilter) => void
}

const options: ReadonlyArray<{ value: TransactionTypeFilter; label: string }> = [
  { value: 'all', label: 'All types' },
  { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' },
]

export default function TypeFilter({ value, onChange }: TypeFilterProps) {
  return (
    <div
      role="group"
      aria-label="Filter by type"
      className="flex gap-2 overflow-x-auto"
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`h-10 shrink-0 rounded-full border px-4 text-sm ${
              active
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-line text-muted'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
