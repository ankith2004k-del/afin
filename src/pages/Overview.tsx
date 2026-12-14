import { Link } from 'react-router-dom'
import ChannelFilter from '../components/ChannelFilter'
import MonthSwitcher from '../components/MonthSwitcher'
import BalanceCard from '../components/home/BalanceCard'
import CashFlowChart from '../components/home/CashFlowChart'
import ChannelBalances from '../components/home/ChannelBalances'
import KpiRow from '../components/home/KpiRow'
import RecentList from '../components/home/RecentList'
import SavingsCard from '../components/home/SavingsCard'
import SpendingDonut from '../components/home/SpendingDonut'
import { useFilters } from '../hooks/useFilters'
import { useFinanceData } from '../hooks/useFinanceData'
import { useHomeData } from '../hooks/useHomeData'
import { formatMonth } from '../lib/format'

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function Overview() {
  const { data, loading, error } = useFinanceData()
  const { month, channel, setChannel, goPrev, goNext, canGoNext } =
    useFilters()
  const home = useHomeData(data, month, channel)

  const spendingTotal = home.categories.reduce(
    (sum, category) => sum + category.amount,
    0,
  )

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-28 pt-4 text-ink lg:pb-8">
      <header>
        <h1 className="text-2xl font-bold">{greeting()}</h1>
        <p className="text-sm text-muted">
          Here&rsquo;s what&rsquo;s happening with your money.
        </p>
      </header>

      <MonthSwitcher
        label={formatMonth(month)}
        onPrev={goPrev}
        onNext={goNext}
        canGoNext={canGoNext}
      />

      <ChannelFilter value={channel} onChange={setChannel} />

      {error && (
        <p role="alert" className="rounded-xl border border-line p-4 text-sm text-negative">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-muted">
          Loading your saved data&hellip;
        </p>
      ) : !home.hasAccounts ? (
        <section className="rounded-2xl border border-line bg-panel p-6 text-center">
          <p className="text-sm text-muted">
            You haven&rsquo;t created any accounts yet. Add a Cash and an
            Online account to start tracking.
          </p>
          <Link
            to="/accounts"
            className="mt-4 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-surface"
          >
            Add accounts
          </Link>
        </section>
      ) : (
        <>
          {home.unassignedCount > 0 && (
            <Link
              to="/transactions"
              className="rounded-xl border border-negative/40 p-3 text-sm text-negative"
            >
              {home.unassignedCount} transaction
              {home.unassignedCount === 1 ? ' has' : 's have'} no account.
              Tap to review.
            </Link>
          )}

          <BalanceCard
            total={home.totalBalance}
            accountCount={home.accountCount}
          />
          <ChannelBalances cash={home.cashBalance} online={home.onlineBalance} />
          <KpiRow
            income={home.income}
            expenses={home.expenses}
            net={home.net}
            keptPercent={home.keptPercent}
          />
          <SpendingDonut categories={home.categories} total={spendingTotal} />
          <CashFlowChart months={home.months} />
          <RecentList
            items={home.recent}
            total={home.monthTransactionCount}
          />
          <SavingsCard items={home.savings} />
        </>
      )}
    </div>
  )
}
