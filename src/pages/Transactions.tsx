import { useCallback, useEffect, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import ChannelFilter from '../components/ChannelFilter'
import MonthSwitcher from '../components/MonthSwitcher'
import KpiRow from '../components/home/KpiRow'
import TransactionList from '../components/transactions/TransactionList'
import TransactionSheet from '../components/transactions/TransactionSheet'
import TypeFilter from '../components/transactions/TypeFilter'
import { useFilters } from '../hooks/useFilters'
import { useFinanceData } from '../hooks/useFinanceData'
import {
  useTransactionsView,
  type TransactionTypeFilter,
} from '../hooks/useTransactionsView'
import { formatMonth } from '../lib/format'
import type { SavedTransaction } from '../lib/finance'

export default function Transactions() {
  const { data, loading, error } = useFinanceData()
  const { month, channel, setChannel, goPrev, goNext, canGoNext } =
    useFilters()

  const [typeFilter, setTypeFilter] = useState<TransactionTypeFilter>('all')
  const [search, setSearch] = useState('')

  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<SavedTransaction | null>(null)
  const [notice, setNotice] = useState('')

  const view = useTransactionsView(data, month, channel, typeFilter, search)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const closeSheet = useCallback(() => setSheetOpen(false), [])

  function openAdd() {
    setEditing(null)
    setSheetOpen(true)
  }

  function openEdit(transaction: SavedTransaction) {
    setEditing(transaction)
    setSheetOpen(true)
  }

  function handleSaved(message: string) {
    setSheetOpen(false)
    setNotice(message)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-28 pt-4 text-ink lg:pb-8">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Transactions</h1>
          <p className="text-sm text-muted">
            {view.count} transaction{view.count === 1 ? '' : 's'}
            {view.searching ? ' found in all months' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="hidden h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-surface sm:inline-flex"
        >
          <Plus size={17} />
          Add
        </button>
      </header>

      <MonthSwitcher
        label={formatMonth(month)}
        onPrev={goPrev}
        onNext={goNext}
        canGoNext={canGoNext}
      />

      <ChannelFilter value={channel} onChange={setChannel} />

      <div className="relative">
        <Search
          size={17}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          aria-label="Search transactions"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, category, account, notes"
          className="h-12 w-full rounded-xl border border-line bg-panel pl-10 pr-3 text-base text-ink placeholder:text-muted"
        />
      </div>

      <TypeFilter value={typeFilter} onChange={setTypeFilter} />

      {error && (
        <p role="alert" className="rounded-xl border border-line p-4 text-sm text-negative">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-xl border border-line p-3 text-sm text-positive">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-muted">
          Loading your transactions&hellip;
        </p>
      ) : (
        <>
          <KpiRow
            income={view.totals.income}
            expenses={view.totals.expenses}
            net={view.totals.net}
            keptPercent={view.totals.keptPercent}
          />

          {view.groups.length === 0 ? (
            <section className="rounded-2xl border border-line bg-panel p-8 text-center">
              <p className="text-sm font-medium text-ink">
                No transactions found
              </p>
              <p className="mt-1 text-xs text-muted">
                Tap the + button to add one, or change the filters.
              </p>
            </section>
          ) : (
            <TransactionList groups={view.groups} onEdit={openEdit} />
          )}
        </>
      )}

      <button
        type="button"
        onClick={openAdd}
        aria-label="Add transaction"
        className="fixed bottom-6 right-4 z-40 grid size-14 place-items-center rounded-full bg-accent text-surface shadow-lg sm:hidden"
      >
        <Plus size={26} />
      </button>

      {sheetOpen && (
        <TransactionSheet
          key={editing?.id ?? 'new'}
          accounts={data.accounts}
          transaction={editing}
          onClose={closeSheet}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}