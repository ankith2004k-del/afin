import type { ChannelFilterValue } from '../lib/finance'

interface ChannelFilterProps {
  value: ChannelFilterValue
  onChange: (value: ChannelFilterValue) => void
}

const options: ReadonlyArray<{ value: ChannelFilterValue; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'cash', label: 'Cash' },
  { value: 'online', label: 'Online' },
]

export default function ChannelFilter({ value, onChange }: ChannelFilterProps) {
  return (
    <div
      role="group"
      aria-label="Filter by payment channel"
      className="grid grid-cols-3 gap-1 rounded-full border border-line bg-panel p-1"
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`h-10 rounded-full text-sm font-medium transition-colors ${
              active ? 'bg-accent text-surface' : 'text-muted'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
