import { ChevronLeft, ChevronRight } from 'lucide-react'

interface MonthSwitcherProps {
  label: string
  onPrev: () => void
  onNext: () => void
  canGoNext: boolean
}

const buttonClass =
  'grid size-11 place-items-center rounded-full border border-line bg-panel text-ink disabled:opacity-30'

export default function MonthSwitcher({
  label,
  onPrev,
  onNext,
  canGoNext,
}: MonthSwitcherProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        className={buttonClass}
        onClick={onPrev}
        aria-label="Previous month"
      >
        <ChevronLeft size={20} />
      </button>

      <strong className="text-base text-ink" aria-live="polite">
        {label}
      </strong>

      <button
        type="button"
        className={buttonClass}
        onClick={onNext}
        disabled={!canGoNext}
        aria-label="Next month"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  )
}
