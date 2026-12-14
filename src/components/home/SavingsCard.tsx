import { PiggyBank } from 'lucide-react'
import { money } from '../../lib/format'
import type { SavingsItem } from '../../hooks/useHomeData'

interface SavingsCardProps {
  items: SavingsItem[]
}

export default function SavingsCard({ items }: SavingsCardProps) {
  if (items.length === 0) return null

  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
        <PiggyBank size={17} className="text-accent" />
        Savings
      </div>
      <ul className="mt-3 space-y-2">
        {items.map(({ account, balance }) => (
          <li key={account.id} className="flex justify-between text-sm">
            <span className="text-muted">{account.name}</span>
            <strong className="text-ink">{money(balance)}</strong>
          </li>
        ))}
      </ul>
    </section>
  )
}
