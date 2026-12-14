
import { useEffect, useMemo, useState } from 'react'
import {
  Wallet,
  Plus,
  Pencil,
  Trash2,
  ArrowLeftRight,
  ArrowDownLeft,
  X,
  Save,
  Landmark,
  Banknote,
  PiggyBank,
  CircleDollarSign,
} from 'lucide-react'
import {
  db,
  type Account,
  type AccountType,
  type Transaction,
  type AccountTransfer,
} from '../db'

const currency = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount)

const accountTypeOptions: { value: AccountType; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank account' },
  { value: 'savings', label: 'Savings' },
  { value: 'other', label: 'Other' },
]

function getAccountIcon(type: AccountType) {
  switch (type) {
    case 'cash':
      return Banknote
    case 'bank':
      return Landmark
    case 'savings':
      return PiggyBank
    default:
      return CircleDollarSign
  }
}

function formatDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return date

  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function Accounts() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [transfers, setTransfers] = useState<AccountTransfer[]>([])
  const [loading, setLoading] = useState(true)

  const [showAccountForm, setShowAccountForm] = useState(false)
  const [editingAccountId, setEditingAccountId] = useState<number | null>(null)
  const [accountName, setAccountName] = useState('')
  const [accountType, setAccountType] = useState<AccountType>('cash')
  const [openingBalance, setOpeningBalance] = useState('0')

  const [showTransferForm, setShowTransferForm] = useState(false)
  const [fromAccountId, setFromAccountId] = useState('')
  const [toAccountId, setToAccountId] = useState('')
  const [transferAmount, setTransferAmount] = useState('')
  const [transferDate, setTransferDate] = useState(
    new Date().toISOString().slice(0, 10),
  )
  const [transferNotes, setTransferNotes] = useState('')

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null)

  async function loadData() {
    setLoading(true)

    try {
      const [accountRows, transactionRows, transferRows] = await Promise.all([
        db.accounts.toArray(),
        db.transactions.toArray(),
        db.transfers.toArray(),
      ])

      setAccounts(accountRows)
      setTransactions(transactionRows)
      setTransfers(transferRows)
    } catch {
      setError('Could not load accounts. Please refresh the page.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const accountBalances = useMemo(() => {
    const balances = new Map<number, number>()

    for (const account of accounts) {
      if (account.id !== undefined) {
        balances.set(account.id, account.openingBalance ?? 0)
      }
    }

    for (const transaction of transactions) {
      if (transaction.accountId === undefined) continue

      const current = balances.get(transaction.accountId)
      if (current === undefined) continue

      const change =
        transaction.type === 'income'
          ? transaction.amount
          : -transaction.amount

      balances.set(transaction.accountId, current + change)
    }

    for (const transfer of transfers) {
      const fromBalance = balances.get(transfer.fromAccountId)
      const toBalance = balances.get(transfer.toAccountId)

      if (fromBalance !== undefined) {
        balances.set(
          transfer.fromAccountId,
          fromBalance - transfer.amount,
        )
      }

      if (toBalance !== undefined) {
        balances.set(
          transfer.toAccountId,
          toBalance + transfer.amount,
        )
      }
    }

    return balances
  }, [accounts, transactions, transfers])

  const totalBalance = useMemo(
    () =>
      Array.from(accountBalances.values()).reduce(
        (total, balance) => total + balance,
        0,
      ),
    [accountBalances],
  )

  const recentTransfers = useMemo(
    () =>
      [...transfers]
        .sort((a, b) =>
          `${b.date}${b.createdAt}`.localeCompare(
            `${a.date}${a.createdAt}`,
          ),
        )
        .slice(0, 8),
    [transfers],
  )

  function resetAccountForm() {
    setShowAccountForm(false)
    setEditingAccountId(null)
    setAccountName('')
    setAccountType('cash')
    setOpeningBalance('0')
    setError('')
  }

  function openNewAccountForm() {
    setError('')
    setSuccess('')
    setEditingAccountId(null)
    setAccountName('')
    setAccountType('cash')
    setOpeningBalance('0')
    setShowAccountForm(true)
  }

  function openEditAccountForm(account: Account) {
    if (account.id === undefined) return

    setError('')
    setSuccess('')
    setEditingAccountId(account.id)
    setAccountName(account.name)
    setAccountType(account.type)
    setOpeningBalance(String(account.openingBalance ?? 0))
    setShowAccountForm(true)
  }

  async function saveAccount() {
    setError('')
    setSuccess('')

    const name = accountName.trim()
    const startingBalance = Number(openingBalance)

    if (!name) {
      setError('Please enter an account name.')
      return
    }

    if (
      openingBalance.trim() === '' ||
      !Number.isFinite(startingBalance) ||
      startingBalance < 0
    ) {
      setError('Enter a valid starting balance of zero or more.')
      return
    }

    const duplicate = accounts.some(
      (account) =>
        account.name.trim().toLowerCase() === name.toLowerCase() &&
        account.id !== editingAccountId,
    )

    if (duplicate) {
      setError('An account with this name already exists.')
      return
    }

    try {
      if (editingAccountId !== null) {
        await db.accounts.update(editingAccountId, {
          name,
          type: accountType,
          openingBalance: startingBalance,
        })
        setSuccess('Account updated.')
      } else {
        await db.accounts.add({
          name,
          type: accountType,
          openingBalance: startingBalance,
          createdAt: new Date().toISOString(),
        })
        setSuccess('Account created.')
      }

      resetAccountForm()
      await loadData()
    } catch {
      setError('Could not save the account. Please try again.')
    }
  }

  async function deleteAccount() {
    if (deleteTarget?.id === undefined) return

    setError('')
    setSuccess('')

    const id = deleteTarget.id

    try {
      const [linkedTransactions, linkedTransfers] = await Promise.all([
        db.transactions.where('accountId').equals(id).count(),
        db.transfers
          .filter(
            (transfer) =>
              transfer.fromAccountId === id ||
              transfer.toAccountId === id,
          )
          .count(),
      ])

      if (linkedTransactions > 0 || linkedTransfers > 0) {
        setError(
          'This account has transactions or transfers. Keep it to preserve your financial history.',
        )
        setDeleteTarget(null)
        return
      }

      await db.accounts.delete(id)
      setDeleteTarget(null)
      setSuccess('Account deleted.')
      await loadData()
    } catch {
      setError('Could not delete this account.')
      setDeleteTarget(null)
    }
  }

  function resetTransferForm() {
    setShowTransferForm(false)
    setFromAccountId('')
    setToAccountId('')
    setTransferAmount('')
    setTransferDate(new Date().toISOString().slice(0, 10))
    setTransferNotes('')
  }

  function openNewTransferForm() {
    setError('')
    setSuccess('')

    if (accounts.length < 2) {
      setError('Create at least two accounts before making a transfer.')
      return
    }

    setFromAccountId(String(accounts[0].id ?? ''))
    setToAccountId(String(accounts[1].id ?? ''))
    setShowTransferForm(true)
  }

  async function saveTransfer() {
    setError('')
    setSuccess('')

    const fromId = Number(fromAccountId)
    const toId = Number(toAccountId)
    const amount = Number(transferAmount)

    if (!fromAccountId || !toAccountId) {
      setError('Please select both accounts.')
      return
    }

    if (fromId === toId) {
      setError('Choose two different accounts.')
      return
    }

    if (
      transferAmount.trim() === '' ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError('Enter a transfer amount greater than zero.')
      return
    }

    if (!transferDate) {
      setError('Please select a transfer date.')
      return
    }

    const fromAccount = accounts.find((account) => account.id === fromId)
    const toAccount = accounts.find((account) => account.id === toId)

    if (!fromAccount || !toAccount) {
      setError('One of the selected accounts could not be found.')
      return
    }

    const availableBalance = accountBalances.get(fromId) ?? 0

    if (amount > availableBalance) {
      setError(
        `Insufficient balance in ${fromAccount.name}. Available: ${currency(availableBalance)}.`,
      )
      return
    }

    try {
      await db.transfers.add({
        fromAccountId: fromId,
        toAccountId: toId,
        amount,
        date: transferDate,
        notes: transferNotes.trim() || undefined,
        createdAt: new Date().toISOString(),
      })

      resetTransferForm()
      setSuccess('Transfer recorded.')
      await loadData()
    } catch {
      setError('Could not record the transfer. Please try again.')
    }
  }

  function getAccountName(id: number) {
    return accounts.find((account) => account.id === id)?.name ?? 'Unknown account'
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">Accounts</h1>
        <div className="rounded-2xl border border-[#292e29] bg-[#171a17] p-8 text-[#929990]">
          Loading accounts...
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#e8ebe7]">Accounts</h1>
          <p className="mt-1 text-sm text-[#929990]">
            Keep track of your cash, bank accounts, savings, and transfers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNewTransferForm}
            className="inline-flex items-center gap-2 rounded-xl border border-[#292e29] px-4 py-2.5 text-sm text-[#e8ebe7] transition hover:bg-[#222722]"
          >
            <ArrowLeftRight size={17} />
            Transfer
          </button>

          <button
            type="button"
            onClick={openNewAccountForm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#b7e4a0] px-4 py-2.5 text-sm font-medium text-[#101210] transition hover:opacity-90"
          >
            <Plus size={17} />
            Add account
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-[#6c3939] bg-[#2a1c1c] px-4 py-3 text-sm text-[#ef938b]"
        >
          <span>{error}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-[#36583c] bg-[#19271c] px-4 py-3 text-sm text-[#8fd5a4]"
        >
          <span>{success}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setSuccess('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-[#292e29] bg-[#171a17] p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#252e23] text-[#b7e4a0]">
            <Wallet size={22} />
          </div>
          <div>
            <p className="text-sm text-[#929990]">Total account balance</p>
            <p className="mt-1 text-2xl font-semibold text-[#e8ebe7]">
              {currency(totalBalance)}
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-5 text-[#929990]">
          Includes each account's starting balance, assigned income and
          expenses, and transfers. Transactions without an account are not
          included.
        </p>
      </section>

      {showAccountForm && (
        <section className="rounded-2xl border border-[#292e29] bg-[#171a17] p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-medium text-[#e8ebe7]">
              {editingAccountId !== null ? 'Edit account' : 'New account'}
            </h2>
            <button
              type="button"
              onClick={resetAccountForm}
              aria-label="Close account form"
              className="rounded-lg p-2 text-[#929990] hover:bg-[#252925] hover:text-[#e8ebe7]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm text-[#929990]">
                Account name
              </span>
              <input
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                placeholder="e.g. Personal Cash"
                maxLength={60}
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#929990]">
                Account type
              </span>
              <select
                value={accountType}
                onChange={(event) =>
                  setAccountType(event.target.value as AccountType)
                }
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              >
                {accountTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-2 block text-sm text-[#929990]">
                Opening balance (₹)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={(event) => setOpeningBalance(event.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              />
              <span className="mt-2 block text-xs leading-5 text-[#929990]">
                The money already in this account when you start using AFIN.
                This is a starting balance, not income.
              </span>
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void saveAccount()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#b7e4a0] px-4 py-2.5 text-sm font-medium text-[#101210] hover:opacity-90"
            >
              <Save size={16} />
              Save account
            </button>
            <button
              type="button"
              onClick={resetAccountForm}
              className="rounded-xl border border-[#292e29] px-4 py-2.5 text-sm text-[#e8ebe7] hover:bg-[#222722]"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {showTransferForm && (
        <section className="rounded-2xl border border-[#292e29] bg-[#171a17] p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-medium text-[#e8ebe7]">
              Transfer money
            </h2>
            <button
              type="button"
              onClick={resetTransferForm}
              aria-label="Close transfer form"
              className="rounded-lg p-2 text-[#929990] hover:bg-[#252925] hover:text-[#e8ebe7]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm text-[#929990]">
                From account
              </span>
              <select
                value={fromAccountId}
                onChange={(event) => setFromAccountId(event.target.value)}
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              >
                <option value="">Select source</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} —{' '}
                    {currency(accountBalances.get(account.id ?? -1) ?? 0)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#929990]">
                To account
              </span>
              <select
                value={toAccountId}
                onChange={(event) => setToAccountId(event.target.value)}
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              >
                <option value="">Select destination</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#929990]">
                Amount (₹)
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={transferAmount}
                onChange={(event) => setTransferAmount(event.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#929990]">
                Transfer date
              </span>
              <input
                type="date"
                value={transferDate}
                onChange={(event) => setTransferDate(event.target.value)}
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-2 block text-sm text-[#929990]">
                Notes (optional)
              </span>
              <input
                value={transferNotes}
                onChange={(event) => setTransferNotes(event.target.value)}
                placeholder="e.g. Cash deposited into bank"
                maxLength={200}
                className="w-full rounded-xl border border-[#292e29] bg-[#101210] px-3 py-3 text-sm text-[#e8ebe7] outline-none focus:border-[#b7e4a0]"
              />
            </label>
          </div>

          <p className="mt-3 text-xs leading-5 text-[#929990]">
            Transfers move money between accounts; they do not count as income
            or expenses.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void saveTransfer()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#b7e4a0] px-4 py-2.5 text-sm font-medium text-[#101210] hover:opacity-90"
            >
              <Save size={16} />
              Save transfer
            </button>
            <button
              type="button"
              onClick={resetTransferForm}
              className="rounded-xl border border-[#292e29] px-4 py-2.5 text-sm text-[#e8ebe7] hover:bg-[#222722]"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium text-[#e8ebe7]">Your accounts</h2>
          <span className="text-sm text-[#929990]">
            {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
          </span>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#292e29] bg-[#171a17] px-5 py-10 text-center">
            <Wallet size={30} className="mx-auto text-[#929990]" />
            <h3 className="mt-3 font-medium text-[#e8ebe7]">
              No accounts yet
            </h3>
            <p className="mt-1 text-sm text-[#929990]">
              Create your first account to start tracking where your money is.
            </p>
            <button
              type="button"
              onClick={openNewAccountForm}
              className="mt-4 rounded-xl bg-[#b7e4a0] px-4 py-2.5 text-sm font-medium text-[#101210]"
            >
              Add your first account
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {accounts.map((account) => {
              const Icon = getAccountIcon(account.type)
              const balance = accountBalances.get(account.id ?? -1) ?? 0

              return (
                <article
                  key={account.id}
                  className="rounded-2xl border border-[#292e29] bg-[#171a17] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#252e23] text-[#b7e4a0]">
                        <Icon size={21} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-medium text-[#e8ebe7]">
                          {account.name}
                        </h3>
                        <p className="mt-1 text-xs capitalize text-[#929990]">
                          {account.type === 'bank'
                            ? 'Bank account'
                            : account.type}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => openEditAccountForm(account)}
                        aria-label={`Edit ${account.name}`}
                        className="rounded-lg p-2 text-[#929990] hover:bg-[#252925] hover:text-[#e8ebe7]"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setError('')
                          setSuccess('')
                          setDeleteTarget(account)
                        }}
                        aria-label={`Delete ${account.name}`}
                        className="rounded-lg p-2 text-[#929990] hover:bg-[#2a1c1c] hover:text-[#ef938b]"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-6">
                    <p className="text-xs text-[#929990]">Current balance</p>
                    <p
                      className={`mt-1 break-words text-2xl font-semibold ${
                        balance < 0 ? 'text-[#ef938b]' : 'text-[#e8ebe7]'
                      }`}
                    >
                      {currency(balance)}
                    </p>
                    <p className="mt-2 text-xs text-[#929990]">
                      Opening balance: {currency(account.openingBalance ?? 0)}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium text-[#e8ebe7]">
            Recent transfers
          </h2>
          <span className="text-sm text-[#929990]">
            {transfers.length} total
          </span>
        </div>

        {recentTransfers.length === 0 ? (
          <div className="rounded-2xl border border-[#292e29] bg-[#171a17] px-5 py-8 text-center">
            <ArrowLeftRight size={25} className="mx-auto text-[#929990]" />
            <p className="mt-3 text-sm text-[#929990]">
              No transfers recorded yet.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#292e29] bg-[#171a17]">
            {recentTransfers.map((transfer, index) => (
              <div
                key={transfer.id ?? `${transfer.date}-${index}`}
                className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                  index !== 0 ? 'border-t border-[#292e29]' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#252e23] text-[#b7e4a0]">
                    <ArrowDownLeft size={19} />
                  </div>
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-[#e8ebe7]">
                      {getAccountName(transfer.fromAccountId)} →{' '}
                      {getAccountName(transfer.toAccountId)}
                    </p>
                    <p className="mt-1 text-xs text-[#929990]">
                      {formatDate(transfer.date)}
                      {transfer.notes ? ` · ${transfer.notes}` : ''}
                    </p>
                  </div>
                </div>
                <p className="shrink-0 text-sm font-medium text-[#e8ebe7]">
                  {currency(transfer.amount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setDeleteTarget(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="w-full max-w-md rounded-2xl border border-[#292e29] bg-[#171a17] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="delete-account-title"
                  className="text-lg font-semibold text-[#e8ebe7]"
                >
                  Delete account?
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#929990]">
                  You are trying to delete{' '}
                  <span className="font-medium text-[#e8ebe7]">
                    {deleteTarget.name}
                  </span>
                  . Accounts linked to transactions or transfers cannot be
                  deleted so your financial history stays intact.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="Close delete confirmation"
                className="rounded-lg p-2 text-[#929990] hover:bg-[#252925]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#292e29] px-4 py-2.5 text-sm text-[#e8ebe7] hover:bg-[#222722]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void deleteAccount()}
                className="rounded-xl bg-[#ef938b] px-4 py-2.5 text-sm font-medium text-[#241312] hover:opacity-90"
              >
                Delete account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
