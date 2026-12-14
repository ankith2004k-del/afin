
import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  CircleAlert,
  Plus,
  Save,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react'
import { db, type Budget, type Transaction } from '../db'

const DEFAULT_MONTH = new Date().toISOString().slice(0, 7)

const DEFAULT_CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Entertainment',
  'Bills',
  'Health',
  'Education',
  'Personal',
  'Other',
]

const panelStyle = {
  background: 'var(--panel)',
  border: '1px solid var(--border)',
  borderRadius: '16px',
  padding: '20px',
  minWidth: 0,
}

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: '12px 14px',
  borderRadius: '10px',
  border: '1px solid var(--border)',
  background: 'var(--app-bg)',
  color: 'var(--text-primary)',
  fontSize: '14px',
  outline: 'none',
}

const primaryButtonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  padding: '12px 16px',
  borderRadius: '10px',
  border: 'none',
  background: 'var(--accent)',
  color: '#172016',
  fontWeight: 600,
  fontSize: '14px',
  cursor: 'pointer',
}

const secondaryButtonStyle = {
  ...primaryButtonStyle,
  background: 'var(--app-bg)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border)',
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)

  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

export default function Budgets() {
  const [month, setMonth] = useState(DEFAULT_MONTH)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [category, setCategory] = useState('Food')
  const [limitInput, setLimitInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true

    async function loadData() {
      try {
        setLoading(true)
        setError('')

        const [savedTransactions, savedBudgets] = await Promise.all([
          db.transactions.toArray(),
          db.budgets.where('month').equals(month).toArray(),
        ])

        if (active) {
          setTransactions(savedTransactions)
          setBudgets(savedBudgets)
        }
      } catch (err) {
        console.error('Could not load budgets:', err)

        if (active) {
          setError('Could not load your budgets. Please refresh and try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadData()

    return () => {
      active = false
    }
  }, [month])

  const categories = useMemo(() => {
    const existingCategories = transactions
      .filter((transaction) => transaction.type === 'expense')
      .map((transaction) => transaction.category.trim())
      .filter(Boolean)

    return Array.from(
      new Set([...DEFAULT_CATEGORIES, ...existingCategories]),
    ).sort((a, b) => {
      if (a === 'Other') return 1
      if (b === 'Other') return -1
      return a.localeCompare(b)
    })
  }, [transactions])

  const expensesByCategory = useMemo(() => {
    const totals = new Map<string, number>()

    transactions
      .filter(
        (transaction) =>
          transaction.type === 'expense' &&
          transaction.date?.startsWith(month),
      )
      .forEach((transaction) => {
        const name = transaction.category.trim() || 'Uncategorized'
        totals.set(name, (totals.get(name) ?? 0) + transaction.amount)
      })

    return totals
  }, [transactions, month])

  const totalBudget = budgets.reduce((sum, budget) => sum + budget.limit, 0)

  const totalSpent = budgets.reduce(
    (sum, budget) => sum + (expensesByCategory.get(budget.category) ?? 0),
    0,
  )

  const totalRemaining = totalBudget - totalSpent

  const currentBudget = budgets.find((budget) => budget.category === category)

  useEffect(() => {
    setLimitInput(currentBudget ? String(currentBudget.limit) : '')
  }, [category, month, budgets])

  async function refreshData() {
    const [savedTransactions, savedBudgets] = await Promise.all([
      db.transactions.toArray(),
      db.budgets.where('month').equals(month).toArray(),
    ])

    setTransactions(savedTransactions)
    setBudgets(savedBudgets)
  }

  async function handleSaveBudget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const limit = Number(limitInput)

    if (!category.trim()) {
      setError('Please select a category.')
      return
    }

    if (!Number.isFinite(limit) || limit <= 0) {
      setError('Enter a budget limit greater than zero.')
      return
    }

    setSaving(true)

    try {
      const budget: Budget = {
        id: `${month}::${category}`,
        month,
        category,
        limit,
        updatedAt: new Date().toISOString(),
      }

      await db.budgets.put(budget)
      await refreshData()

      setSuccess(`Budget for ${category} saved successfully.`)
    } catch (err) {
      console.error('Could not save budget:', err)
      setError('Could not save this budget. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteBudget(budget: Budget) {
    const confirmed = window.confirm(
      `Remove the ${budget.category} budget for ${formatMonth(month)}? Your transactions will not be deleted.`,
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await db.budgets.delete(budget.id)
      await refreshData()

      if (category === budget.category) {
        setLimitInput('')
      }

      setSuccess(`${budget.category} budget removed. Your transactions are unchanged.`)
    } catch (err) {
      console.error('Could not delete budget:', err)
      setError('Could not remove this budget. Please try again.')
    }
  }

  const summaryCards = [
    {
      label: 'Total budget',
      amount: totalBudget,
      icon: Target,
      color: 'var(--text-primary)',
    },
    {
      label: 'Spent against budgets',
      amount: totalSpent,
      icon: Wallet,
      color: 'var(--negative)',
    },
    {
      label: totalRemaining >= 0 ? 'Budget remaining' : 'Over budget',
      amount: Math.abs(totalRemaining),
      icon: totalRemaining >= 0 ? CheckCircle2 : CircleAlert,
      color: totalRemaining >= 0 ? 'var(--positive)' : 'var(--negative)',
    },
  ]

  return (
    <div
      className="page-container"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        color: 'var(--text-primary)',
      }}
    >
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 700, margin: 0 }}>
          Budgets
        </h1>
        <p
          style={{
            color: 'var(--text-secondary)',
            fontSize: '14px',
            lineHeight: 1.6,
            marginTop: '8px',
          }}
        >
          Plan your monthly spending and track your limits.
        </p>
      </div>

      <section style={panelStyle}>
        <label
          htmlFor="budget-month"
          style={{
            display: 'block',
            fontSize: '13px',
            color: 'var(--text-secondary)',
            marginBottom: '9px',
          }}
        >
          Budget month
        </label>

        <input
          id="budget-month"
          type="month"
          value={month}
          max={DEFAULT_MONTH}
          onChange={(event) => {
            if (event.target.value) {
              setMonth(event.target.value)
              setSuccess('')
              setError('')
            }
          }}
          style={{ ...inputStyle, maxWidth: '360px' }}
        />

        <p
          style={{
            color: 'var(--text-secondary)',
            fontSize: '13px',
            margin: '10px 0 0',
          }}
        >
          Set a separate spending limit for each category in{' '}
          {formatMonth(month)}.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            gap: '9px',
            alignItems: 'flex-start',
            color: 'var(--negative)',
            fontSize: '13px',
            lineHeight: 1.6,
          }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          style={{
            display: 'flex',
            gap: '9px',
            alignItems: 'flex-start',
            color: 'var(--positive)',
            fontSize: '13px',
            lineHeight: 1.6,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <section style={panelStyle}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            Loading your budgets...
          </p>
        </section>
      ) : (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
              gap: '14px',
            }}
          >
            {summaryCards.map((card) => {
              const Icon = card.icon

              return (
                <div key={card.label} style={panelStyle}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      color: 'var(--text-secondary)',
                      fontSize: '13px',
                      marginBottom: '14px',
                    }}
                  >
                    <Icon size={18} color={card.color} />
                    {card.label}
                  </div>

                  <div
                    style={{
                      fontSize: 'clamp(20px, 3vw, 26px)',
                      fontWeight: 700,
                      color: card.color,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {formatCurrency(card.amount)}
                  </div>
                </div>
              )
            })}
          </div>

          <section style={panelStyle}>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ fontSize: '17px', fontWeight: 650, margin: 0 }}>
                {currentBudget ? 'Edit category budget' : 'Create a budget'}
              </h2>
              <p
                style={{
                  color: 'var(--text-secondary)',
                  fontSize: '13px',
                  lineHeight: 1.6,
                  margin: '7px 0 0',
                }}
              >
                Choose a category and set how much you want to spend this month.
              </p>
            </div>

            <form
              onSubmit={handleSaveBudget}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '14px',
                alignItems: 'end',
              }}
            >
              <div>
                <label
                  htmlFor="budget-category"
                  style={{
                    display: 'block',
                    color: 'var(--text-secondary)',
                    fontSize: '13px',
                    marginBottom: '8px',
                  }}
                >
                  Expense category
                </label>

                <select
                  id="budget-category"
                  value={category}
                  onChange={(event) => {
                    setCategory(event.target.value)
                    setSuccess('')
                    setError('')
                  }}
                  style={inputStyle}
                >
                  {categories.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="budget-limit"
                  style={{
                    display: 'block',
                    color: 'var(--text-secondary)',
                    fontSize: '13px',
                    marginBottom: '8px',
                  }}
                >
                  Monthly limit (₹)
                </label>

                <input
                  id="budget-limit"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={limitInput}
                  onChange={(event) => setLimitInput(event.target.value)}
                  placeholder="e.g. 2000"
                  style={inputStyle}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                style={{
                  ...primaryButtonStyle,
                  width: '100%',
                  opacity: saving ? 0.65 : 1,
                }}
              >
                {currentBudget ? <Save size={17} /> : <Plus size={17} />}
                {saving
                  ? 'Saving...'
                  : currentBudget
                    ? 'Update budget'
                    : 'Save budget'}
              </button>
            </form>
          </section>

          <section style={panelStyle}>
            <div style={{ marginBottom: '20px' }}>
              <h2 style={{ fontSize: '17px', fontWeight: 650, margin: 0 }}>
                Your monthly budgets
              </h2>
              <p
                style={{
                  color: 'var(--text-secondary)',
                  fontSize: '13px',
                  margin: '7px 0 0',
                }}
              >
                {budgets.length} {budgets.length === 1 ? 'category' : 'categories'}{' '}
                budgeted for {formatMonth(month)}
              </p>
            </div>

            {budgets.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 8px' }}>
                <Target
                  size={34}
                  color="var(--accent)"
                  style={{ margin: '0 auto 12px' }}
                />
                <h3 style={{ fontSize: '16px', margin: '0 0 8px' }}>
                  No budgets yet
                </h3>
                <p
                  style={{
                    color: 'var(--text-secondary)',
                    fontSize: '13px',
                    lineHeight: 1.7,
                    maxWidth: '380px',
                    margin: '0 auto',
                  }}
                >
                  Create your first category budget above. AFIN will calculate
                  your spending from the expenses you've already recorded.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {budgets
                  .slice()
                  .sort((a, b) => a.category.localeCompare(b.category))
                  .map((budget) => {
                    const spent = expensesByCategory.get(budget.category) ?? 0
                    const remaining = budget.limit - spent
                    const percentage = (spent / budget.limit) * 100
                    const progress = Math.min(percentage, 100)
                    const isOver = percentage >= 100
                    const isNearLimit = percentage >= 80 && !isOver
                    const progressColor = isOver
                      ? 'var(--negative)'
                      : isNearLimit
                        ? '#d9bd85'
                        : 'var(--accent)'

                    return (
                      <div
                        key={budget.id}
                        style={{
                          border: '1px solid var(--border)',
                          borderRadius: '12px',
                          padding: '16px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '12px',
                            marginBottom: '14px',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <h3
                              style={{
                                fontSize: '15px',
                                fontWeight: 650,
                                margin: '0 0 7px',
                                overflowWrap: 'anywhere',
                              }}
                            >
                              {budget.category}
                            </h3>
                            <div
                              style={{
                                color: 'var(--text-secondary)',
                                fontSize: '13px',
                              }}
                            >
                              {formatCurrency(spent)} spent of{' '}
                              {formatCurrency(budget.limit)}
                            </div>
                          </div>

                          <button
                            type="button"
                            aria-label={`Delete ${budget.category} budget`}
                            title="Delete budget"
                            onClick={() => void handleDeleteBudget(budget)}
                            style={{
                              ...secondaryButtonStyle,
                              color: 'var(--negative)',
                              padding: '8px',
                              flexShrink: 0,
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <div
                          style={{
                            height: '8px',
                            background: 'var(--border)',
                            borderRadius: '20px',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${progress}%`,
                              background: progressColor,
                              borderRadius: '20px',
                              transition: 'width 200ms ease',
                            }}
                          />
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            flexWrap: 'wrap',
                            gap: '8px',
                            marginTop: '10px',
                            fontSize: '12px',
                          }}
                        >
                          <span style={{ color: progressColor }}>
                            {percentage.toFixed(1)}% used
                          </span>
                          <span
                            style={{
                              color: remaining >= 0
                                ? 'var(--text-secondary)'
                                : 'var(--negative)',
                              textAlign: 'right',
                            }}
                          >
                            {remaining >= 0
                              ? `${formatCurrency(remaining)} remaining`
                              : `${formatCurrency(Math.abs(remaining))} over budget`}
                          </span>
                        </div>

                        {isOver && (
                          <p
                            style={{
                              color: 'var(--negative)',
                              fontSize: '12px',
                              lineHeight: 1.6,
                              margin: '12px 0 0',
                            }}
                          >
                            You've reached or exceeded this category's budget.
                          </p>
                        )}

                        {isNearLimit && (
                          <p
                            style={{
                              color: '#d9bd85',
                              fontSize: '12px',
                              lineHeight: 1.6,
                              margin: '12px 0 0',
                            }}
                          >
                            You're close to reaching this budget.
                          </p>
                        )}
                      </div>
                    )
                  })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
