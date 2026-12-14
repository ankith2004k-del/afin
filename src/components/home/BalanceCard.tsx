import { Wallet } from 'lucide-react'
import { money } from '../../lib/format'

interface BalanceCardProps {
  total: number
  accountCount: number
}

export default function BalanceCard({ total, accountCount }: BalanceCardProps) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent">
        <Wallet size={15} />
        Total balance
      </div>
      <div className="mt-3 break-words text-4xl font-bold tracking-tight text-ink">
        {money(total)}
      </div>
      <p className="mt-2 text-xs text-muted">
        {accountCount} account{accountCount === 1 ? '' : 's'} included
      </p>
    </section>
  )
}
