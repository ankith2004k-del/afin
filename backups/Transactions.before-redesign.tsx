
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  Plus,
  Trash2,
  ArrowDownRight,
  ArrowUpRight,
  Wallet,
  Pencil,
  X,
  Save,
} from 'lucide-react'
import {
  db,
  type Transaction,
  type TransactionType,
  type Account,
} from '../db'

const categories: Record<TransactionType, string[]> = {
  income: [
    'Salary',
    'Part-time job',
    'Freelance',
    'Business',
    'Investment',
    'Gift',
    'Other income',
  ],
  expense: [
    'Food',
    'Groceries',
    'Transport',
    'Housing',
    'Bills',
    'Shopping',
    'Health',
    'Education',
    'Entertainment',
    'Other expense',
  ],
}

const money = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount)

const today = () => {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const inputStyle = {
  width: '100%',
  padding: '12px',
  border: '1px solid var(--border, #292e29)',
  borderRadius: '8px',
  background: 'var(--panel, #171a17)',
  color: 'var(--text-primary, #e8ebe7)',
  fontSize: '14px',
  boxSizing: 'border-box' as const,
}

const labelStyle = {
  display: 'block',
  marginBottom: '7px',
  fontSize: '13px',
  color: 'var(--text-secondary, #929990)',
}

const secondaryButtonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '7px',
  padding: '9px 12px',
  border: '1px solid var(--border, #292e29)',
  borderRadius: '8px',
  background: 'transparent',
  color: 'var(--text-primary, #e8ebe7)',
  cursor: 'pointer',
  fontSize: '13px',
}

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)

  const [transactionToDelete, setTransactionToDelete] =
    useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [type, setType] = useState<TransactionType>('expense')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('Food')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [accountId, setAccountId] = useState('')

  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadTransactions() {
    try {
      const saved = await db.transactions
        .orderBy('date')
        .reverse()
        .toArray()

      setTransactions(saved)
    } catch {
      setError('Could not load transactions. Please refresh and try again.')
    } finally {
      setLoading(false)
    }
  }

  async function loadAccounts() {
    try {
      const savedAccounts = await db.accounts.toArray()
      setAccounts(savedAccounts)
    } catch {
      setError('Could not load accounts. Please refresh and try again.')
    }
  }

  useEffect(() => {
    void loadTransactions()
    void loadAccounts()
  }, [])

  function resetForm() {
    setEditingId(null)
    setType('expense')
    setTitle('')
    setAmount('')
    setCategory('Food')
    setDate(today())
    setNotes('')
    setAccountId('')
    setError('')
    setSuccess('')
  }

  function handleTypeChange(newType: TransactionType) {
    setType(newType)

    if (!categories[newType].includes(category)) {
      setCategory(categories[newType][0])
    }
  }

  function handleEdit(transaction: Transaction) {
    if (transaction.id === undefined) {
      setError('This transaction cannot be edited because its ID is missing.')
      return
    }

    setEditingId(transaction.id)
    setType(transaction.type)
    setTitle(transaction.title)
    setAmount(String(transaction.amount))
    setCategory(transaction.category)
    setDate(transaction.date)
    setNotes(transaction.notes ?? '')
    setAccountId(
      transaction.accountId !== undefined
        ? String(transaction.accountId)
        : '',
    )
    setError('')
    setSuccess('')

    document.getElementById('transaction-form')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const numericAmount = Number(amount)

    if (!title.trim()) {
      setError('Please enter a transaction name.')
      return
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter an amount greater than zero.')
      return
    }

    if (!date) {
      setError('Please select a date.')
      return
    }

    if (!categories[type].includes(category)) {
      setError('Please select a valid category.')
      return
    }

    if (accounts.length > 0 && !accountId) {
      setError('Please select the AFIN account for this transaction.')
      return
    }

    if (
      accountId &&
      !accounts.some((account) => account.id === Number(accountId))
    ) {
      setError('The selected account no longer exists. Please select another.')
      return
    }

    setSaving(true)

    try {
      const transactionData = {
        title: title.trim(),
        amount: numericAmount,
        type,
        category,
        date,
        notes: notes.trim(),
        accountId: accountId ? Number(accountId) : undefined,
      }

      if (editingId !== null) {
        const existing = await db.transactions.get(editingId)

        if (!existing) {
          setError(
            'This transaction no longer exists. Refresh the transaction list and try again.',
          )
          return
        }

        await db.transactions.update(editingId, transactionData)
        setSuccess('Transaction updated successfully.')
      } else {
        await db.transactions.add({
          ...transactionData,
          createdAt: new Date().toISOString(),
        })
        setSuccess('Transaction added successfully.')
      }

      await loadTransactions()

      setEditingId(null)
      setType('expense')
      setTitle('')
      setAmount('')
      setCategory('Food')
      setDate(today())
      setNotes('')
      setAccountId('')
    } catch {
      setError(
        editingId !== null
          ? 'Could not update this transaction. Please try again.'
          : 'Could not save this transaction. Please try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  function handleDelete(transaction: Transaction) {
    setError('')
    setSuccess('')
    setTransactionToDelete(transaction)
  }

  async function confirmDelete() {
    const transaction = transactionToDelete

    if (transaction?.id === undefined || deleting) return

    setDeleting(true)

    try {
      await db.transactions.delete(transaction.id)

      setTransactions((current) =>
        current.filter((item) => item.id !== transaction.id),
      )

      if (editingId === transaction.id) {
        resetForm()
      }

      setError('')
      setSuccess('Transaction deleted.')
      setTransactionToDelete(null)
    } catch {
      setError('Could not delete this transaction. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  const filteredTransactions = transactions.filter((transaction) => {
    const query = search.trim().toLowerCase()

    const accountName =
      accounts.find((account) => account.id === transaction.accountId)?.name ??
      ''

    const matchesSearch =
      transaction.title.toLowerCase().includes(query) ||
      transaction.category.toLowerCase().includes(query) ||
      (transaction.notes ?? '').toLowerCase().includes(query) ||
      accountName.toLowerCase().includes(query)

    const matchesType =
      filterType === 'all' || transaction.type === filterType

    return matchesSearch && matchesType
  })

  const totalIncome = transactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const totalExpenses = transactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const netCashFlow = totalIncome - totalExpenses

  return (
    <div style={{ paddingBottom: '32px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          flexWrap: 'wrap',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '25px', margin: '0 0 8px' }}>
            Transactions
          </h1>
          <p
            style={{
              margin: 0,
              color: 'var(--text-secondary, #929990)',
              fontSize: '14px',
            }}
          >
            Record and manage your income and expenses.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--text-secondary, #929990)',
            fontSize: '13px',
          }}
        >
          <Wallet size={17} />
          Saved locally on this device
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '14px',
          marginBottom: '24px',
        }}
      >
        <SummaryCard
          title="Total income"
          amount={money(totalIncome)}
          color="var(--positive, #8fd5a4)"
          icon={<ArrowUpRight size={19} />}
        />

        <SummaryCard
          title="Total expenses"
          amount={money(totalExpenses)}
          color="var(--negative, #ef938b)"
          icon={<ArrowDownRight size={19} />}
        />

        <SummaryCard
          title="Net cash flow"
          amount={money(netCashFlow)}
          color={
            netCashFlow >= 0
              ? 'var(--positive, #8fd5a4)'
              : 'var(--negative, #ef938b)'
          }
          icon={<Wallet size={19} />}
        />
      </div>

      <section
        id="transaction-form"
        style={{
          background: 'var(--panel, #171a17)',
          border: '1px solid var(--border, #292e29)',
          borderRadius: '14px',
          padding: '22px',
          marginBottom: '24px',
          scrollMarginTop: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '20px',
          }}
        >
          <h2 style={{ fontSize: '18px', margin: 0 }}>
            {editingId !== null ? 'Edit transaction' : 'Add transaction'}
          </h2>

          {editingId !== null && (
            <button
              type="button"
              style={secondaryButtonStyle}
              onClick={resetForm}
              disabled={saving}
            >
              <X size={16} />
              Cancel editing
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              display: 'flex',
              gap: '8px',
              marginBottom: '20px',
            }}
          >
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              style={{
                flex: 1,
                padding: '11px',
                borderRadius: '8px',
                border:
                  type === 'expense'
                    ? '1px solid var(--negative, #ef938b)'
                    : '1px solid var(--border, #292e29)',
                background:
                  type === 'expense'
                    ? 'rgba(239, 147, 139, 0.10)'
                    : 'transparent',
                color:
                  type === 'expense'
                    ? 'var(--negative, #ef938b)'
                    : 'var(--text-secondary, #929990)',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Expense
            </button>

            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              style={{
                flex: 1,
                padding: '11px',
                borderRadius: '8px',
                border:
                  type === 'income'
                    ? '1px solid var(--positive, #8fd5a4)'
                    : '1px solid var(--border, #292e29)',
                background:
                  type === 'income'
                    ? 'rgba(143, 213, 164, 0.10)'
                    : 'transparent',
                color:
                  type === 'income'
                    ? 'var(--positive, #8fd5a4)'
                    : 'var(--text-secondary, #929990)',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Income
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '18px',
            }}
          >
            <div>
              <label htmlFor="transaction-title" style={labelStyle}>
                Transaction name
              </label>
              <input
                id="transaction-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={
                  type === 'income'
                    ? 'e.g. Part-time job'
                    : 'e.g. Groceries'
                }
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label htmlFor="transaction-amount" style={labelStyle}>
                Amount (₹)
              </label>
              <input
                id="transaction-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label htmlFor="transaction-category" style={labelStyle}>
                Category
              </label>
              <select
                id="transaction-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                style={inputStyle}
              >
                {categories[type].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="transaction-date" style={labelStyle}>
                Date
              </label>
              <input
                id="transaction-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label htmlFor="transaction-account" style={labelStyle}>
                AFIN account {accounts.length > 0 ? '' : '(optional)'}
              </label>
              <select
                id="transaction-account"
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                style={inputStyle}
                required={accounts.length > 0}
              >
                <option value="">
                  {accounts.length > 0
                    ? 'Select an account'
                    : 'No accounts created'}
                </option>
                {accounts.map((account) => (
                  <option
                    key={account.id}
                    value={String(account.id)}
                  >
                    {account.name}
                  </option>
                ))}
              </select>
              <p
                style={{
                  margin: '6px 0 0',
                  color: 'var(--text-secondary, #929990)',
                  fontSize: '12px',
                }}
              >
                Choose which of your AFIN accounts this money comes from or
                goes into.
              </p>
              {accounts.length === 0 && (
                <p
                  style={{
                    margin: '6px 0 0',
                    color: 'var(--text-secondary, #929990)',
                    fontSize: '12px',
                  }}
                >
                  Create an account on the Accounts page to assign transactions.
                </p>
              )}
            </div>

            <div style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="transaction-notes" style={labelStyle}>
                Notes (optional)
              </label>
              <textarea
                id="transaction-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add any extra details..."
                rows={2}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              style={{
                color: 'var(--negative, #ef938b)',
                fontSize: '13px',
                margin: '16px 0 0',
              }}
            >
              {error}
            </p>
          )}

          {success && (
            <p
              role="status"
              style={{
                color: 'var(--positive, #8fd5a4)',
                fontSize: '13px',
                margin: '16px 0 0',
              }}
            >
              {success}
            </p>
          )}

          <div
            style={{
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              marginTop: '20px',
            }}
          >
            <button
              type="submit"
              disabled={saving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px 18px',
                border: 'none',
                borderRadius: '8px',
                background: 'var(--accent, #b7e4a0)',
                color: '#151a13',
                fontWeight: 700,
                cursor: saving ? 'wait' : 'pointer',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {editingId !== null ? <Save size={17} /> : <Plus size={17} />}
              {saving
                ? 'Saving...'
                : editingId !== null
                  ? 'Save changes'
                  : 'Add transaction'}
            </button>

            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                style={secondaryButtonStyle}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section
        style={{
          background: 'var(--panel, #171a17)',
          border: '1px solid var(--border, #292e29)',
          borderRadius: '14px',
          padding: '22px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '14px',
            flexWrap: 'wrap',
            marginBottom: '20px',
          }}
        >
          <div>
            <h2 style={{ fontSize: '18px', margin: '0 0 6px' }}>
              All transactions
            </h2>
            <p
              style={{
                color: 'var(--text-secondary, #929990)',
                fontSize: '13px',
                margin: 0,
              }}
            >
              {filteredTransactions.length} transaction
              {filteredTransactions.length === 1 ? '' : 's'}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              flex: '1 1 280px',
              justifyContent: 'flex-end',
            }}
          >
            <input
              aria-label="Search transactions"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search transactions or accounts..."
              style={{ ...inputStyle, width: 'min(100%, 250px)' }}
            />

            <select
              aria-label="Filter transaction type"
              value={filterType}
              onChange={(event) => setFilterType(event.target.value)}
              style={{ ...inputStyle, width: 'auto', minWidth: '130px' }}
            >
              <option value="all">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expenses</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary, #929990)' }}>
            Loading transactions...
          </p>
        ) : filteredTransactions.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '36px 12px',
              color: 'var(--text-secondary, #929990)',
            }}
          >
            <Wallet size={30} style={{ marginBottom: '12px' }} />
            <p
              style={{
                margin: '0 0 6px',
                color: 'var(--text-primary, #e8ebe7)',
              }}
            >
              No transactions found
            </p>
            <p style={{ fontSize: '13px', margin: 0 }}>
              Add your first transaction above, or change your search.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                minWidth: '700px',
              }}
            >
              <thead>
                <tr
                  style={{
                    color: 'var(--text-secondary, #929990)',
                    fontSize: '12px',
                    borderBottom: '1px solid var(--border, #292e29)',
                  }}
                >
                  <th style={{ padding: '12px 10px' }}>TRANSACTION</th>
                  <th style={{ padding: '12px 10px' }}>CATEGORY</th>
                  <th style={{ padding: '12px 10px' }}>ACCOUNT</th>
                  <th style={{ padding: '12px 10px' }}>DATE</th>
                  <th style={{ padding: '12px 10px', textAlign: 'right' }}>
                    AMOUNT
                  </th>
                  <th style={{ padding: '12px 10px', textAlign: 'right' }}>
                    ACTIONS
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredTransactions.map((transaction) => {
                  const account = accounts.find(
                    (item) => item.id === transaction.accountId,
                  )

                  return (
                    <tr
                      key={transaction.id}
                      style={{
                        borderBottom: '1px solid var(--border, #292e29)',
                      }}
                    >
                      <td style={{ padding: '15px 10px' }}>
                        <div style={{ fontSize: '14px', fontWeight: 600 }}>
                          {transaction.title}
                        </div>
                        {transaction.notes && (
                          <div
                            style={{
                              color: 'var(--text-secondary, #929990)',
                              fontSize: '12px',
                              marginTop: '4px',
                            }}
                          >
                            {transaction.notes}
                          </div>
                        )}
                      </td>

                      <td
                        style={{
                          padding: '15px 10px',
                          fontSize: '13px',
                          color: 'var(--text-secondary, #929990)',
                        }}
                      >
                        {transaction.category}
                      </td>

                      <td
                        style={{
                          padding: '15px 10px',
                          fontSize: '13px',
                          color: 'var(--text-secondary, #929990)',
                        }}
                      >
                        {account?.name ?? 'Unassigned'}
                      </td>

                      <td
                        style={{
                          padding: '15px 10px',
                          fontSize: '13px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {new Date(
                          `${transaction.date}T00:00:00`,
                        ).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td
                        style={{
                          padding: '15px 10px',
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                          fontWeight: 600,
                          color:
                            transaction.type === 'income'
                              ? 'var(--positive, #8fd5a4)'
                              : 'var(--negative, #ef938b)',
                        }}
                      >
                        {transaction.type === 'income' ? '+' : '-'}
                        {money(transaction.amount)}
                      </td>

                      <td
                        style={{
                          padding: '15px 10px',
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => handleEdit(transaction)}
                            aria-label={`Edit ${transaction.title}`}
                            title="Edit transaction"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '8px',
                              border: '1px solid var(--border, #292e29)',
                              borderRadius: '7px',
                              background: 'transparent',
                              color: 'var(--text-primary, #e8ebe7)',
                              cursor: 'pointer',
                            }}
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(transaction)}
                            aria-label={`Delete ${transaction.title}`}
                            title="Delete transaction"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '8px',
                              border: '1px solid var(--border, #292e29)',
                              borderRadius: '7px',
                              background: 'transparent',
                              color: 'var(--negative, #ef938b)',
                              cursor: 'pointer',
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {transactionToDelete && (
        <div
          onClick={() => {
            if (!deleting) setTransactionToDelete(null)
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            background: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            aria-describedby="delete-modal-description"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '390px',
              padding: '28px',
              borderRadius: '20px',
              background: 'var(--panel, #171a17)',
              border: '1px solid var(--border, #292e29)',
              boxShadow: '0 24px 80px rgba(0, 0, 0, 0.45)',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  width: '58px',
                  height: '58px',
                  borderRadius: '50%',
                  background: 'rgba(239, 147, 139, 0.12)',
                  border: '1px solid rgba(239, 147, 139, 0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 18px',
                }}
              >
                <Trash2 size={25} color="#ef938b" />
              </div>

              <h2
                id="delete-modal-title"
                style={{
                  margin: '0 0 10px',
                  fontSize: '21px',
                  color: 'var(--text-primary, #e8ebe7)',
                }}
              >
                Delete transaction?
              </h2>

              <p
                id="delete-modal-description"
                style={{
                  margin: '0 0 22px',
                  fontSize: '13px',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary, #929990)',
                }}
              >
                This transaction will be permanently removed from your records.
              </p>
            </div>

            <div
              style={{
                padding: '16px',
                marginBottom: '22px',
                borderRadius: '12px',
                background: '#101210',
                border: '1px solid var(--border, #292e29)',
              }}
            >
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 600,
                  color: 'var(--text-primary, #e8ebe7)',
                  overflowWrap: 'anywhere',
                }}
              >
                {transactionToDelete.title}
              </div>

              <div
                style={{
                  marginTop: '8px',
                  fontSize: '21px',
                  fontWeight: 700,
                  color:
                    transactionToDelete.type === 'income'
                      ? 'var(--positive, #8fd5a4)'
                      : 'var(--negative, #ef938b)',
                }}
              >
                {transactionToDelete.type === 'income' ? '+' : '−'}
                {money(transactionToDelete.amount)}
              </div>

              <div
                style={{
                  marginTop: '6px',
                  fontSize: '12px',
                  color: 'var(--text-secondary, #929990)',
                }}
              >
                {transactionToDelete.category} ·{' '}
                {transactionToDelete.type === 'income' ? 'Income' : 'Expense'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setTransactionToDelete(null)}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border, #292e29)',
                  background: '#222622',
                  color: 'var(--text-primary, #e8ebe7)',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: deleting ? 'wait' : 'pointer',
                }}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '10px',
                  border: '1px solid #ef938b',
                  background: '#ef938b',
                  color: '#251614',
                  fontSize: '14px',
                  fontWeight: 700,
                  cursor: deleting ? 'wait' : 'pointer',
                  opacity: deleting ? 0.7 : 1,
                }}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

interface SummaryCardProps {
  title: string
  amount: string
  color: string
  icon: ReactNode
}

function SummaryCard({ title, amount, color, icon }: SummaryCardProps) {
  return (
    <div
      style={{
        padding: '20px',
        border: '1px solid var(--border, #292e29)',
        borderRadius: '12px',
        background: 'var(--panel, #171a17)',
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          color: 'var(--text-secondary, #929990)',
          fontSize: '13px',
          marginBottom: '15px',
        }}
      >
        <span>{title}</span>
        <span style={{ color }}>{icon}</span>
      </div>

      <div
        style={{
          fontSize: 'clamp(18px, 3vw, 24px)',
          fontWeight: 700,
          color,
          overflowWrap: 'anywhere',
        }}
      >
        {amount}
      </div>
    </div>
  )
}
