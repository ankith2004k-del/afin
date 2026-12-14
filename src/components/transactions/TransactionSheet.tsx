import { useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { db, type TransactionType } from '../../db'
import { categories } from '../../lib/categories'
import { todayString } from '../../lib/dates'
import {
  getChannel,
  type Channel,
  type SavedAccount,
  type SavedTransaction,
} from '../../lib/finance'
import { transactionFormSchema } from '../../lib/schemas'

interface TransactionSheetProps {
  accounts: SavedAccount[]
  /** null = add a new transaction, otherwise edit this one. */
  transaction: SavedTransaction | null
  onClose: () => void
  onSaved: (message: string) => void
}

const CHANNELS: ReadonlyArray<{ value: Channel; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'online', label: 'Online' },
  { value: 'savings', label: 'Savings' },
]

const EDIT_WINDOW_MS = 60_000

const inputClass =
  'h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted'

function initialAccount(
  accounts: SavedAccount[],
  transaction: SavedTransaction | null,
): { channel: Channel | null; accountId: number | null } {
  if (transaction?.accountId != null) {
    const account = accounts.find((item) => item.id === transaction.accountId)
    if (account) return { channel: getChannel(account), accountId: account.id }
  }

  const preferred =
    (['cash', 'online'] as const).find((value) =>
      accounts.some((account) => getChannel(account) === value),
    ) ?? 'cash'

  const inChannel = accounts.filter(
    (account) => getChannel(account) === preferred,
  )
  return {
    channel: preferred,
    accountId: inChannel.length === 1 ? inChannel[0].id : null,
  }
}

export default function TransactionSheet({
  accounts,
  transaction,
  onClose,
  onSaved,
}: TransactionSheetProps) {
  const [initial] = useState(() => initialAccount(accounts, transaction))

  const [type, setType] = useState<TransactionType>(
    transaction?.type ?? 'expense',
  )
  const [amount, setAmount] = useState(
    transaction ? String(transaction.amount) : '',
  )
  const [title, setTitle] = useState(transaction?.title ?? '')
  const [category, setCategory] = useState(
    transaction?.category ?? categories.expense[0],
  )
  const [date, setDate] = useState(transaction?.date ?? todayString())
  const [notes, setNotes] = useState(transaction?.notes ?? '')
  const [channel, setChannel] = useState<Channel | null>(initial.channel)
  const [accountId, setAccountId] = useState<number | null>(initial.accountId)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  // Two options: Cash and Online. Savings appears only when editing an
  // old entry that already belongs to a savings account.
  const availableChannels = CHANNELS.filter(
    (item) => item.value !== 'savings' || initial.channel === 'savings',
  )
  const channelLabel =
    CHANNELS.find((item) => item.value === channel)?.label ?? 'matching'
  const accountsInChannel = channel
    ? accounts.filter((account) => getChannel(account) === channel)
    : []

  const categoryOptions = categories[type].includes(category)
    ? categories[type]
    : [category, ...categories[type]]

  function handleTypeChange(next: TransactionType) {
    setType(next)
    if (!categories[next].includes(category)) setCategory(categories[next][0])
  }

  function handleChannelChange(next: Channel) {
    setChannel(next)
    const inChannel = accounts.filter((account) => getChannel(account) === next)
    if (inChannel.length === 1) setAccountId(inChannel[0].id)
    else if (!inChannel.some((account) => account.id === accountId)) {
      setAccountId(null)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError('')

    const parsed = transactionFormSchema.safeParse({
      type,
      title: title.trim() || category,
      amount: Math.round(Number(amount) * 100) / 100,
      category,
      date,
      notes: notes.trim(),
      accountId: accountId ?? undefined,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form.')
      return
    }

    if (accounts.length > 0 && accountId === null) {
      setError(
        accountsInChannel.length === 0
          ? `You have no ${channelLabel} account yet. Add one on the Accounts page.`
          : 'Please choose an account.',
      )
      return
    }

    setSaving(true)

    try {
      const values = { ...parsed.data, notes: parsed.data.notes ?? '' }

      if (transaction) {
        const existing = await db.transactions.get(transaction.id)
        if (!existing) {
          setError('This transaction no longer exists.')
          return
        }
        const createdMs = Date.parse(existing.createdAt)
        if (Number.isNaN(createdMs) || Date.now() - createdMs > EDIT_WINDOW_MS) {
          setError(
            'The 1-minute edit window has expired. This record is now locked.',
          )
          return
        }
        await db.transactions.update(transaction.id, values)
        onSaved('Transaction updated.')
      } else {
        await db.transactions.add({
          ...values,
          createdAt: new Date().toISOString(),
        })
        onSaved('Transaction added.')
      }
    } catch {
      setError('Could not save this transaction. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
      onClick={() => {
        if (!saving) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-panel p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="sheet-title" className="text-lg font-semibold text-ink">
            {transaction ? 'Edit transaction' : 'Add transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-11 place-items-center rounded-full text-muted"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
          <div className="grid grid-cols-2 gap-2">
            {(['expense', 'income'] as const).map((value) => {
              const active = type === value
              const color =
                value === 'expense'
                  ? 'border-negative bg-negative/10 text-negative'
                  : 'border-positive bg-positive/10 text-positive'
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleTypeChange(value)}
                  className={`h-11 rounded-xl border text-sm font-semibold ${
                    active ? color : 'border-line text-muted'
                  }`}
                >
                  {value === 'expense' ? 'Expense' : 'Income'}
                </button>
              )
            })}
          </div>

          <div>
            <label htmlFor="tx-amount" className="mb-1 block text-xs text-muted">
              Amount (₹)
            </label>
            <input
              id="tx-amount"
              inputMode="decimal"
              autoComplete="off"
              autoFocus={transaction === null}
              value={amount}
              onChange={(event) =>
                setAmount(event.target.value.replace(/[^0-9.]/g, ''))
              }
              placeholder="0"
              className="h-16 w-full rounded-xl border border-line bg-surface px-4 text-3xl font-bold text-ink placeholder:text-muted"
            />
          </div>

          {accounts.length > 0 && (
            <div>
              <div className="mb-1 text-xs text-muted">Paid with</div>
              <div
                role="group"
                aria-label="Cash or online"
                className="grid gap-1 rounded-full border border-line bg-surface p-1"
                style={{
                  gridTemplateColumns: `repeat(${availableChannels.length}, minmax(0, 1fr))`,
                }}
              >
                {availableChannels.map((item) => {
                  const active = channel === item.value
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleChannelChange(item.value)}
                      className={`h-10 rounded-full text-sm font-medium ${
                        active ? 'bg-accent text-surface' : 'text-muted'
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>

              {channel && accountsInChannel.length === 0 && (
                <p className="mt-2 text-xs text-negative">
                  You have no {channelLabel} account yet. Add one on the
                  Accounts page.
                </p>
              )}

              {accountsInChannel.length > 1 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {accountsInChannel.map((account) => {
                    const active = accountId === account.id
                    return (
                      <button
                        key={account.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setAccountId(account.id)}
                        className={`h-10 rounded-full border px-4 text-sm ${
                          active
                            ? 'border-accent bg-accent/15 text-accent'
                            : 'border-line text-muted'
                        }`}
                      >
                        {account.name}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {accounts.length === 0 && (
            <p className="text-xs text-muted">
              No accounts yet. Create Cash and Online accounts on the Accounts
              page so balances stay correct.
            </p>
          )}

          <div>
            <div className="mb-1 text-xs text-muted">Category</div>
            <div className="flex flex-wrap gap-2">
              {categoryOptions.map((item) => {
                const active = category === item
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(item)}
                    className={`h-10 rounded-full border px-4 text-sm ${
                      active
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-line text-muted'
                    }`}
                  >
                    {item}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-title" className="mb-1 block text-xs text-muted">
                Name (optional)
              </label>
              <input
                id="tx-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={category}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="tx-date" className="mb-1 block text-xs text-muted">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="mb-1 block text-xs text-muted">
              Notes (optional)
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="w-full rounded-xl border border-line bg-surface p-3 text-base text-ink"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-negative">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="h-12 w-full rounded-xl bg-accent text-base font-bold text-surface disabled:opacity-60"
          >
            {saving ? 'Saving…' : transaction ? 'Save changes' : 'Add transaction'}
          </button>
        </form>
      </div>
    </div>
  )
}