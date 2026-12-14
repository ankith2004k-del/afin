import { Banknote, Smartphone } from 'lucide-react'
import { money } from '../../lib/format'

interface ChannelBalancesProps {
  cash: number
  online: number
}

export default function ChannelBalances({ cash, online }: ChannelBalancesProps) {
  const items = [
    { label: 'Cash', value: cash, Icon: Banknote },
    { label: 'Online', value: online, Icon: Smartphone },
  ]

  return (
    <section className="grid grid-cols-2 gap-3" aria-label="Balance by channel">
      {items.map(({ label, value, Icon }) => (
        <article
          key={label}
          className="rounded-2xl border border-line bg-panel p-4"
        >
          <div className="flex items-center gap-2 text-xs text-muted">
            <Icon size={15} />
            {label}
          </div>
          <div className="mt-2 break-words text-xl font-semibold text-ink">
            {money(value)}
          </div>
        </article>
      ))}
    </section>
  )
}
