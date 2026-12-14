import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  ChartNoAxesCombined,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { db, type Transaction, type Account, type AccountTransfer } from '../db'

function getCurrentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)

  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

const panelStyle = {
  background: 'var(--panel)',
  border: '1px solid var(--border)',
  borderRadius: '16px',
  padding: '20px',
  minWidth: 0,
}

const mutedText = {
  color: 'var(--text-secondary)',
  fontSize: '13px',
}

const chartColors = [
  '#b7e4a0',
  '#8fd5a4',
  '#79b8d9',
  '#d9bd85',
  '#c3a6e8',
  '#e79b9b',
  '#8dc8c2',
  '#d6a4c9',
  '#a7b1bd',
  '#d6d77e',
]

export default function Analytics() {
  const [month, setMonth] = useState(getCurrentMonth())
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transfers, setTransfers] = useState<AccountTransfer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const currentMonth = getCurrentMonth()

  useEffect(() => {
    let active = true

    async function loadTransactions() {
      try {
        const [savedTransactions, savedAccounts, savedTransfers] =
          await Promise.all([
            db.transactions.toArray(),
            db.accounts.toArray(),
            db.transfers.toArray(),
          ])

        if (active) {
          setTransactions(savedTransactions)
          setAccounts(savedAccounts)
          setTransfers(savedTransfers)
          setError('')
        }
      } catch (err) {
        console.error('Could not load analytics data:', err)

        if (active) {
          setError('Could not load your transactions. Please refresh and try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadTransactions()

    return () => {
      active = false
    }
  }, [])

  const monthlyTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.date?.startsWith(month)),
    [transactions, month],
  )

  const income = monthlyTransactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const expenses = monthlyTransactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const netCashFlow = income - expenses

  // Opening balances are starting money, not income transactions.
  const openingBalanceTotal = useMemo(
    () =>
      accounts.reduce(
        (total, account) => total + (account.openingBalance ?? 0),
        0,
      ),
    [accounts],
  )

  // Calculate current balance from opening balances, assigned transactions,
  // and transfers between accounts.
  const currentAccountBalance = useMemo(() => {
    const balances = new Map<number, number>()

    accounts.forEach((account) => {
      if (account.id !== undefined) {
        balances.set(account.id, account.openingBalance ?? 0)
      }
    })

    transactions.forEach((transaction) => {
      if (transaction.accountId == null) return

      const current = balances.get(transaction.accountId)
      if (current === undefined) return

      balances.set(
        transaction.accountId,
        current +
          (transaction.type === 'income'
            ? transaction.amount
            : -transaction.amount),
      )
    })

    transfers.forEach((transfer) => {
      const fromBalance = balances.get(transfer.fromAccountId)
      const toBalance = balances.get(transfer.toAccountId)

      if (fromBalance !== undefined) {
        balances.set(transfer.fromAccountId, fromBalance - transfer.amount)
      }

      if (toBalance !== undefined) {
        balances.set(transfer.toAccountId, toBalance + transfer.amount)
      }
    })

    return Array.from(balances.values()).reduce(
      (total, balance) => total + balance,
      0,
    )
  }, [accounts, transactions, transfers])

  const expenseCategories = useMemo(() => {
    const totals = new Map<string, number>()

    monthlyTransactions
      .filter((transaction) => transaction.type === 'expense')
      .forEach((transaction) => {
        const category = transaction.category.trim() || 'Uncategorized'

        totals.set(
          category,
          (totals.get(category) ?? 0) + transaction.amount,
        )
      })

    return Array.from(totals, ([name, value]) => ({ name, value })).sort(
      (a, b) => b.value - a.value,
    )
  }, [monthlyTransactions])

  const monthlyTrend = useMemo(() => {
    const [selectedYear, selectedMonth] = month.split('-').map(Number)

    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(
        selectedYear,
        selectedMonth - 1 - (5 - index),
        1,
      )

      const key = `${date.getFullYear()}-${String(
        date.getMonth() + 1,
      ).padStart(2, '0')}`

      const monthTransactions = transactions.filter((transaction) =>
        transaction.date?.startsWith(key),
      )

      const monthlyIncome = monthTransactions
        .filter((transaction) => transaction.type === 'income')
        .reduce((total, transaction) => total + transaction.amount, 0)

      const monthlyExpenses = monthTransactions
        .filter((transaction) => transaction.type === 'expense')
        .reduce((total, transaction) => total + transaction.amount, 0)

      return {
        month: date.toLocaleDateString('en-IN', { month: 'short' }),
        fullMonth: date.toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit',
        }),
        income: monthlyIncome,
        expenses: monthlyExpenses,
      }
    })
  }, [transactions, month])

  const hasAnyTransactions = transactions.length > 0

  const summaryCards = [
    {
      label: 'Current account balance',
      value: currentAccountBalance,
      icon: Wallet,
      color: 'var(--accent)',
    },
    {
      label: 'Opening balance',
      value: openingBalanceTotal,
      icon: Wallet,
      color: 'var(--text-primary)',
    },
    {
      label: 'Total income',
      value: income,
      icon: TrendingUp,
      color: 'var(--positive)',
    },
    {
      label: 'Total expenses',
      value: expenses,
      icon: TrendingDown,
      color: 'var(--negative)',
    },
    {
      label: 'Net cash flow',
      value: netCashFlow,
      icon: Wallet,
      color: netCashFlow >= 0 ? 'var(--positive)' : 'var(--negative)',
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
          Analytics
        </h1>

        <p style={{ ...mutedText, marginTop: '8px', lineHeight: 1.6 }}>
          Track your opening balance, actual income, expenses, and cash flow.
          Opening money is not counted as income.
        </p>
      </div>

      <section style={panelStyle}>
        <label
          htmlFor="analytics-month"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            color: 'var(--text-secondary)',
            marginBottom: '10px',
          }}
        >
          <CalendarDays size={17} />
          Analytics period
        </label>

        <div style={{ maxWidth: '360px', position: 'relative' }}>
          <input
            id="analytics-month"
            type="month"
            value={month}
            max={currentMonth}
            onChange={(event) => setMonth(event.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '12px 14px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--app-bg)',
              color: 'var(--text-primary)',
              fontSize: '14px',
            }}
          />
        </div>

        <p style={{ ...mutedText, margin: '10px 0 0' }}>
          Showing results for {formatMonth(month)}
        </p>
      </section>

      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            gap: '10px',
            alignItems: 'flex-start',
            color: 'var(--negative)',
            fontSize: '14px',
          }}
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {loading ? (
        <section style={panelStyle}>
          <p style={mutedText}>Loading your financial analytics...</p>
        </section>
      ) : (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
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
                      ...mutedText,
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
                    {formatCurrency(card.value)}
                  </div>
                </div>
              )
            })}
          </div>

          {!hasAnyTransactions ? (
            <section
              style={{
                ...panelStyle,
                textAlign: 'center',
                padding: '36px 20px',
              }}
            >
              <ChartNoAxesCombined
                size={36}
                color="var(--accent)"
                style={{ margin: '0 auto 12px' }}
              />

              <h2 style={{ fontSize: '17px', margin: '0 0 8px' }}>
                Your analytics will appear here
              </h2>

              <p
                style={{
                  ...mutedText,
                  maxWidth: '400px',
                  margin: '0 auto',
                  lineHeight: 1.7,
                }}
              >
                Add income and expense transactions first. AFIN will use your
                saved records to create charts and monthly comparisons.
              </p>
            </section>
          ) : (
            <>
              <section style={panelStyle}>
                <div style={{ marginBottom: '20px' }}>
                  <h2
                    style={{
                      fontSize: '17px',
                      fontWeight: 650,
                      margin: 0,
                    }}
                  >
                    Income vs. expenses
                  </h2>

                  <p style={{ ...mutedText, margin: '7px 0 0' }}>
                    {formatMonth(month)} · Actual transactions only
                  </p>
                </div>

                {income === 0 && expenses === 0 ? (
                  <p
                    style={{
                      ...mutedText,
                      padding: '20px 0',
                      lineHeight: 1.7,
                    }}
                  >
                    No income or expense transactions recorded for this month.
                    Choose another month or add a transaction to see the chart.
                  </p>
                ) : (
                  <div style={{ width: '100%', height: '280px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { name: 'Income', amount: income },
                          { name: 'Expenses', amount: expenses },
                        ]}
                        margin={{
                          top: 10,
                          right: 8,
                          left: 8,
                          bottom: 4,
                        }}
                      >
                        <CartesianGrid
                          stroke="var(--border)"
                          strokeDasharray="3 3"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="name"
                          tick={{
                            fill: 'var(--text-secondary)',
                            fontSize: 12,
                          }}
                          axisLine={{ stroke: 'var(--border)' }}
                          tickLine={false}
                        />

                        <YAxis
                          width={65}
                          domain={[0, 'dataMax']}
                          tickFormatter={(value: number) =>
                            new Intl.NumberFormat('en-IN', {
                              notation: 'compact',
                              maximumFractionDigits: 1,
                            }).format(value)
                          }
                          tick={{
                            fill: 'var(--text-secondary)',
                            fontSize: 11,
                          }}
                          axisLine={false}
                          tickLine={false}
                        />

                        <Tooltip
                          formatter={(value) =>
                            formatCurrency(Number(value))
                          }
                          contentStyle={{
                            background: 'var(--panel)',
                            border: '1px solid var(--border)',
                            borderRadius: '10px',
                            color: 'var(--text-primary)',
                          }}
                        />

                        <Bar
                          dataKey="amount"
                          name="Amount"
                          radius={[6, 6, 0, 0]}
                        >
                          <Cell fill="var(--positive)" />
                          <Cell fill="var(--negative)" />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                  gap: '20px',
                }}
              >
                <section style={panelStyle}>
                  <h2
                    style={{
                      fontSize: '17px',
                      fontWeight: 650,
                      margin: '0 0 6px',
                    }}
                  >
                    Expense breakdown
                  </h2>

                  <p style={{ ...mutedText, margin: '0 0 12px' }}>
                    Spending by category
                  </p>

                  {expenseCategories.length === 0 ? (
                    <p
                      style={{
                        ...mutedText,
                        padding: '20px 0',
                        lineHeight: 1.6,
                      }}
                    >
                      No expense transactions recorded for {formatMonth(month)}.
                    </p>
                  ) : (
                    <>
                      <div style={{ width: '100%', height: '240px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={expenseCategories}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              outerRadius="78%"
                              innerRadius="48%"
                              paddingAngle={3}
                            >
                              {expenseCategories.map((category, index) => (
                                <Cell
                                  key={category.name}
                                  fill={
                                    chartColors[index % chartColors.length]
                                  }
                                />
                              ))}
                            </Pie>

                            <Tooltip
                              formatter={(value) =>
                                formatCurrency(Number(value))
                              }
                              contentStyle={{
                                background: 'var(--panel)',
                                border: '1px solid var(--border)',
                                borderRadius: '10px',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px',
                        }}
                      >
                        {expenseCategories.map((category, index) => {
                          const percentage =
                            expenses > 0
                              ? (category.value / expenses) * 100
                              : 0

                          return (
                            <div key={category.name}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '10px',
                                  marginBottom: '7px',
                                  fontSize: '13px',
                                }}
                              >
                                <span
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    minWidth: 0,
                                  }}
                                >
                                  <span
                                    style={{
                                      width: '9px',
                                      height: '9px',
                                      flexShrink: 0,
                                      borderRadius: '3px',
                                      background:
                                        chartColors[index % chartColors.length],
                                    }}
                                  />

                                  <span style={{ overflowWrap: 'anywhere' }}>
                                    {category.name}
                                  </span>
                                </span>

                                <span
                                  style={{
                                    textAlign: 'right',
                                    flexShrink: 0,
                                  }}
                                >
                                  {formatCurrency(category.value)} ·{' '}
                                  {percentage.toFixed(1)}%
                                </span>
                              </div>

                              <div
                                style={{
                                  height: '5px',
                                  borderRadius: '10px',
                                  background: 'var(--border)',
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    height: '100%',
                                    width: `${percentage}%`,
                                    borderRadius: '10px',
                                    background:
                                      chartColors[index % chartColors.length],
                                  }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </section>

                <section style={panelStyle}>
                  <h2
                    style={{
                      fontSize: '17px',
                      fontWeight: 650,
                      margin: '0 0 6px',
                    }}
                  >
                    Six-month trend
                  </h2>

                  <p style={{ ...mutedText, margin: '0 0 12px' }}>
                    Monthly income and expenses
                  </p>

                  {monthlyTrend.every(
                    (item) => item.income === 0 && item.expenses === 0,
                  ) ? (
                    <p
                      style={{
                        ...mutedText,
                        padding: '20px 0',
                        lineHeight: 1.7,
                      }}
                    >
                      No income or expense transactions were found in this
                      six-month period. Once you record transactions, the
                      monthly comparison will appear here.
                    </p>
                  ) : (
                    <div style={{ width: '100%', height: '300px' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={monthlyTrend}
                          margin={{
                            top: 10,
                            right: 8,
                            left: 0,
                            bottom: 4,
                          }}
                        >
                          <CartesianGrid
                            stroke="var(--border)"
                            strokeDasharray="3 3"
                            vertical={false}
                          />

                          <XAxis
                            dataKey="month"
                            tick={{
                              fill: 'var(--text-secondary)',
                              fontSize: 11,
                            }}
                            axisLine={{ stroke: 'var(--border)' }}
                            tickLine={false}
                          />

                          <YAxis
                            domain={[0, 'dataMax']}
                            tickFormatter={(value: number) =>
                              new Intl.NumberFormat('en-IN', {
                                notation: 'compact',
                                maximumFractionDigits: 1,
                              }).format(value)
                            }
                            tick={{
                              fill: 'var(--text-secondary)',
                              fontSize: 10,
                            }}
                            axisLine={false}
                            tickLine={false}
                          />

                          <Tooltip
                            formatter={(value) =>
                              formatCurrency(Number(value))
                            }
                            labelFormatter={(label) => String(label)}
                            contentStyle={{
                              background: 'var(--panel)',
                              border: '1px solid var(--border)',
                              borderRadius: '10px',
                              color: 'var(--text-primary)',
                            }}
                          />

                          <Legend wrapperStyle={{ fontSize: '12px' }} />

                          <Bar
                            dataKey="income"
                            name="Income"
                            fill="var(--positive)"
                            radius={[4, 4, 0, 0]}
                          />

                          <Bar
                            dataKey="expenses"
                            name="Expenses"
                            fill="var(--negative)"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}