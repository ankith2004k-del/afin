import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  db,
  type Transaction as DbTransaction,
  type Account,
  type AccountTransfer,
} from '../db'
import {
  ArrowUpRight,
  ArrowDownRight,
  ChartNoAxesCombined,
  Plus,
  Utensils,
  Car,
  ShoppingBag,
  House,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Wallet,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

type Transaction = DbTransaction & { id: number }

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)

const monthFormatter = new Intl.DateTimeFormat('en-IN', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const shortDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const categoryIcons: Record<string, typeof Wallet> = {
  Housing: House,
  'Food & dining': Utensils,
  'Food & groceries': ShoppingBag,
  Food: Utensils,
  Groceries: ShoppingBag,
  Transport: Car,
  Shopping: ShoppingBag,
}

export default function Overview() {
  const navigate = useNavigate()

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1))
  })

  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transfers, setTransfers] = useState<AccountTransfer[]>([])
  const [loadingTransactions, setLoadingTransactions] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [accountView, setAccountView] = useState<
    'combined' | 'savings' | 'individual'
  >('combined')
  const [selectedAccountDetailId, setSelectedAccountDetailId] =
    useState<number | null>(null)

  useEffect(() => {
    let active = true

    async function loadData() {
      try {
        const [savedTransactions, savedAccounts, savedTransfers] =
          await Promise.all([
            db.transactions.toArray(),
            db.accounts.toArray(),
            db.transfers.toArray(),
          ])

        if (!active) return

        setTransactions(
          savedTransactions.filter(
            (transaction): transaction is Transaction =>
              transaction.id !== undefined,
          ),
        )
        setAccounts(savedAccounts)
        setTransfers(savedTransfers)
        setLoadError('')
      } catch {
        if (active) {
          setLoadError(
            'Your data could not be loaded. Please refresh the page.',
          )
        }
      } finally {
        if (active) setLoadingTransactions(false)
      }
    }

    void loadData()

    return () => {
      active = false
    }
  }, [])

  const accountBalances = useMemo(() => {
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
    })

    return balances
  }, [accounts, transactions, transfers])

  const normalizedAccountName = (account: Account) =>
    account.name.trim().toLowerCase()

  const cashOnlineAccounts = accounts.filter((account) => {
    const name = normalizedAccountName(account)

    return (
      account.type === 'cash' ||
      /cash/.test(name) ||
      /online|gpay|google pay|upi|wallet|bank/.test(name)
    )
  })

  const savingsAccounts = accounts.filter(
    (account) =>
      account.type === 'savings' ||
      /saving/.test(normalizedAccountName(account)),
  )

  const accountIdsForView = (
    accountView === 'combined'
      ? cashOnlineAccounts
      : accountView === 'savings'
        ? savingsAccounts
        : accounts.filter(
            (account) => account.id === selectedAccountDetailId,
          )
  ).flatMap((account) =>
    account.id === undefined ? [] : [account.id],
  )

  useEffect(() => {
    if (accountView !== 'individual') {
      setSelectedAccountDetailId(null)
      return
    }

    const validIds = accounts.flatMap((account) =>
      account.id === undefined ? [] : [account.id],
    )

    if (
      selectedAccountDetailId === null ||
      !validIds.includes(selectedAccountDetailId)
    ) {
      setSelectedAccountDetailId(validIds[0] ?? null)
    }
  }, [accountView, accounts, selectedAccountDetailId])

  const detailAccounts =
    accountView === 'combined'
      ? cashOnlineAccounts
      : accountView === 'savings'
        ? savingsAccounts
        : accounts.filter(
            (account) => account.id === selectedAccountDetailId,
          )

  const selectedAccountsTotal = detailAccounts.reduce(
    (sum, account) =>
      sum +
      (account.id === undefined
        ? 0
        : accountBalances.get(account.id) ?? 0),
    0,
  )

  const detailedAccountTransactions = useMemo(() => {
    const ids =
      accountView === 'individual'
        ? selectedAccountDetailId === null
          ? []
          : [selectedAccountDetailId]
        : accountIdsForView

    return transactions
      .filter(
        (transaction) =>
          transaction.accountId != null &&
          ids.includes(transaction.accountId),
      )
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          (b.id ?? 0) - (a.id ?? 0),
      )
  }, [
    transactions,
    accountView,
    selectedAccountDetailId,
    accounts,
  ])

  const detailedAccountMonthTransactions =
    detailedAccountTransactions.filter((transaction) => {
      const date = new Date(`${transaction.date}T00:00:00Z`)

      return (
        date.getUTCFullYear() === selectedMonth.getUTCFullYear() &&
        date.getUTCMonth() === selectedMonth.getUTCMonth()
      )
    })

  const detailedAccountIncome =
    detailedAccountMonthTransactions
      .filter((transaction) => transaction.type === 'income')
      .reduce((sum, transaction) => sum + transaction.amount, 0)

  const detailedAccountExpenses =
    detailedAccountMonthTransactions
      .filter((transaction) => transaction.type === 'expense')
      .reduce((sum, transaction) => sum + transaction.amount, 0)

  const detailedAccountCashFlow =
    detailedAccountIncome - detailedAccountExpenses

  const detailedAccount =
    accountView === 'individual'
      ? accounts.find(
          (account) => account.id === selectedAccountDetailId,
        )
      : undefined

  const recordedBalance = transactions
    .filter(
      (transaction) =>
        transaction.accountId != null &&
        accountIdsForView.includes(transaction.accountId),
    )
    .reduce(
      (balance, transaction) =>
        balance +
        (transaction.type === 'income'
          ? transaction.amount
          : -transaction.amount),
      0,
    )

  const monthLabel = monthFormatter.format(selectedMonth)

  const { monthlyTransactions, income, expenses, netCashFlow } =
    useMemo(() => {
      const year = selectedMonth.getUTCFullYear()
      const month = selectedMonth.getUTCMonth()

      const filtered = transactions.filter((transaction) => {
        if (
          transaction.accountId == null ||
          !accountIdsForView.includes(transaction.accountId)
        ) {
          return false
        }

        const date = new Date(`${transaction.date}T00:00:00Z`)

        return (
          date.getUTCFullYear() === year &&
          date.getUTCMonth() === month
        )
      })

      const monthlyIncome = filtered
        .filter((transaction) => transaction.type === 'income')
        .reduce((sum, transaction) => sum + transaction.amount, 0)

      const monthlyExpenses = filtered
        .filter((transaction) => transaction.type === 'expense')
        .reduce((sum, transaction) => sum + transaction.amount, 0)

      return {
        monthlyTransactions: filtered.sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            (b.id ?? 0) - (a.id ?? 0),
        ),
        income: monthlyIncome,
        expenses: monthlyExpenses,
        netCashFlow: monthlyIncome - monthlyExpenses,
      }
    }, [transactions, selectedMonth, accountView, accounts])

  const spending = useMemo(() => {
    const totals = new Map<string, number>()

    monthlyTransactions
      .filter((transaction) => transaction.type === 'expense')
      .forEach((transaction) => {
        totals.set(
          transaction.category,
          (totals.get(transaction.category) ?? 0) +
            transaction.amount,
        )
      })

    const colors = [
      '#b7e4a0',
      '#8fa8e8',
      '#dfb17d',
      '#c5a1e8',
      '#e88f8f',
      '#80cbc4',
      '#dce775',
    ]

    const total = [...totals.values()].reduce(
      (sum, amount) => sum + amount,
      0,
    )

    return [...totals.entries()]
      .map(([name, amount], index) => ({
        name,
        amount,
        percent: total > 0 ? (amount / total) * 100 : 0,
        color: colors[index % colors.length],
        icon: categoryIcons[name] ?? Wallet,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [monthlyTransactions])

  const cashFlow = useMemo(() => {
    const year = selectedMonth.getUTCFullYear()
    const month = selectedMonth.getUTCMonth()

    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(Date.UTC(year, month - 5 + index, 1))

      const monthTransactions = transactions.filter((transaction) => {
        if (
          transaction.accountId == null ||
          !accountIdsForView.includes(transaction.accountId)
        ) {
          return false
        }

        const transactionDate = new Date(
          `${transaction.date}T00:00:00Z`,
        )

        return (
          transactionDate.getUTCFullYear() === date.getUTCFullYear() &&
          transactionDate.getUTCMonth() === date.getUTCMonth()
        )
      })

      const monthIncome = monthTransactions
        .filter((transaction) => transaction.type === 'income')
        .reduce((sum, transaction) => sum + transaction.amount, 0)

      const monthExpenses = monthTransactions
        .filter((transaction) => transaction.type === 'expense')
        .reduce((sum, transaction) => sum + transaction.amount, 0)

      return {
        month: new Intl.DateTimeFormat('en-IN', {
          month: 'short',
          year: '2-digit',
          timeZone: 'UTC',
        }).format(date),
        income: monthIncome,
        expenses: monthExpenses,
      }
    })
  }, [transactions, selectedMonth, accountView, accounts])

  const changeMonth = (amount: number) => {
    setSelectedMonth((current) =>
      new Date(
        Date.UTC(
          current.getUTCFullYear(),
          current.getUTCMonth() + amount,
          1,
        ),
      ),
    )
  }

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth()

  const isCurrentOrFutureMonth =
    selectedMonth.getUTCFullYear() > currentYear ||
    (selectedMonth.getUTCFullYear() === currentYear &&
      selectedMonth.getUTCMonth() >= currentMonth)

  const hour = now.getHours()

  const greeting =
    hour < 12
      ? 'Good morning.'
      : hour < 17
        ? 'Good afternoon.'
        : 'Good evening.'

  const today = now
    .toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    .toUpperCase()

  const spendingTotal = spending.reduce(
    (sum, item) => sum + item.amount,
    0,
  )

  const retainedPercentage =
    income > 0 ? Math.round((netCashFlow / income) * 100) : 0

  const progressWidth =
    income > 0
      ? Math.max(0, Math.min(100, (netCashFlow / income) * 100))
      : 0

  const cashOnlineIds = cashOnlineAccounts.flatMap((account) =>
    account.id === undefined ? [] : [account.id],
  )

  const cashOnlineMonthlyTransactions = transactions.filter(
    (transaction) => {
      if (
        transaction.accountId == null ||
        !cashOnlineIds.includes(transaction.accountId)
      ) {
        return false
      }

      const date = new Date(`${transaction.date}T00:00:00Z`)

      return (
        date.getUTCFullYear() === selectedMonth.getUTCFullYear() &&
        date.getUTCMonth() === selectedMonth.getUTCMonth()
      )
    },
  )

  const cashOnlineIncome = cashOnlineMonthlyTransactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((sum, transaction) => sum + transaction.amount, 0)

  const cashOnlineExpenses = cashOnlineMonthlyTransactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((sum, transaction) => sum + transaction.amount, 0)

  const cashOnlineBalance = cashOnlineAccounts.reduce(
    (sum, account) =>
      sum +
      (account.id === undefined
        ? 0
        : accountBalances.get(account.id) ?? 0),
    0,
  )

  const cashOnlineCashFlow = cashOnlineIncome - cashOnlineExpenses

  return (
    <div className="page-container">
      <section className="page-heading">
        <div>
          <div className="eyebrow">{today}</div>
          <h1>{greeting}</h1>
          <p>Here's what's happening with your money.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => navigate('/transactions')}
        >
          <Plus size={17} />
          Add transaction
        </button>
      </section>

      <section className="panel month-selector-panel">
        <div className="month-selector">
          <button
            className="icon-button"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={19} />
          </button>

          <div className="month-selector-label">
            <span className="month-selector-caption">
              SELECTED PERIOD
            </span>
            <strong>{monthLabel}</strong>
          </div>

          <button
            className="icon-button"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
            disabled={isCurrentOrFutureMonth}
          >
            <ChevronRight size={19} />
          </button>
        </div>

        <span className="sample-label">REAL RECORDS</span>
      </section>

      {/* Permanent combined Cash + Online summary */}
      <section
        className="panel afin-account-hero"
        style={{
          marginBottom: 16,
          padding: 24,
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid #344332',
          background:
            'linear-gradient(135deg, #202820 0%, #171b17 72%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
            flexWrap: 'wrap',
            position: 'relative',
            zIndex: 1,
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: '#b7e4a0',
                fontSize: 12,
                letterSpacing: '0.12em',
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              <Wallet size={15} />
              Cash + Online
            </div>

            <p
              style={{
                color: '#a7afa4',
                margin: '12px 0 5px',
                fontSize: 13,
              }}
            >
              Combined available balance
            </p>

            <div
              style={{
                color: '#f1f5ef',
                fontSize: 'clamp(30px, 4vw, 42px)',
                fontWeight: 750,
                letterSpacing: '-0.04em',
                overflowWrap: 'anywhere',
              }}
            >
              {money(cashOnlineBalance)}
            </div>

            <p
              style={{
                color: '#8e998b',
                margin: '8px 0 0',
                fontSize: 12,
              }}
            >
              {cashOnlineAccounts.length} account
              {cashOnlineAccounts.length === 1 ? '' : 's'} included ·
              opening balances and transfers included
            </p>
          </div>

          <button
            className="primary-button"
            type="button"
            onClick={() => navigate('/accounts')}
          >
            <Wallet size={16} />
            Manage accounts
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
            gap: 10,
            marginTop: 22,
            position: 'relative',
            zIndex: 1,
          }}
        >
          {[
            {
              label: 'Income this month',
              value: cashOnlineIncome,
              color: '#b7e4a0',
            },
            {
              label: 'Expenses this month',
              value: cashOnlineExpenses,
              color: '#ef938b',
            },
            {
              label: 'Net cash flow',
              value: cashOnlineCashFlow,
              color: '#b7e4a0',
            },
          ].map((metric) => (
            <div
              key={metric.label}
              style={{
                padding: '13px 14px',
                border: '1px solid #303a2f',
                background: 'rgba(10,14,10,0.25)',
                borderRadius: 12,
              }}
            >
              <div
                style={{
                  color: '#9aa397',
                  fontSize: 12,
                  marginBottom: 7,
                }}
              >
                {metric.label}
              </div>
              <strong
                style={{
                  color: metric.color,
                  fontSize: 18,
                  overflowWrap: 'anywhere',
                }}
              >
                {money(metric.value)}
              </strong>
            </div>
          ))}
        </div>

        <div
          style={{
            position: 'absolute',
            width: 210,
            height: 210,
            borderRadius: '50%',
            background: 'rgba(183,228,160,0.06)',
            right: -65,
            top: -90,
            pointerEvents: 'none',
          }}
        />
      </section>

      {/* Three account view choices */}
      <section
        className="panel"
        style={{ marginBottom: 22, padding: 18 }}
      >
        <div className="panel-header" style={{ marginBottom: 15 }}>
          <div>
            <h2>Explore accounts</h2>
            <p>Choose how you want to view your money.</p>
          </div>
          <span className="sample-label">ACCOUNT VIEW</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
            gap: 10,
          }}
        >
          {(
            [
              {
                id: 'combined',
                title: 'Cash + Online',
                description: 'See both together',
                icon: Wallet,
              },
              {
                id: 'savings',
                title: 'Savings',
                description: 'Focus on savings accounts',
                icon: ChartNoAxesCombined,
              },
              {
                id: 'individual',
                title: 'Individual accounts',
                description: 'View each account separately',
                icon: MoreHorizontal,
              },
            ] as const
          ).map((option) => {
            const Icon = option.icon
            const active = accountView === option.id

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setAccountView(option.id)}
                aria-pressed={active}
                style={{
                  textAlign: 'left',
                  padding: 16,
                  minHeight: 94,
                  borderRadius: 13,
                  border: `1px solid ${
                    active ? '#8dbb79' : '#303630'
                  }`,
                  background: active
                    ? 'linear-gradient(135deg, rgba(183,228,160,0.13), rgba(183,228,160,0.04))'
                    : '#171b17',
                  color: '#e8ebe7',
                  cursor: 'pointer',
                  boxShadow: active
                    ? '0 0 0 1px rgba(183,228,160,0.08) inset'
                    : 'none',
                  transition: 'all 160ms ease',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      background: active
                        ? 'rgba(183,228,160,0.15)'
                        : '#232823',
                      color: active ? '#b7e4a0' : '#a7afa4',
                    }}
                  >
                    <Icon size={17} />
                  </span>

                  {active && (
                    <span
                      style={{
                        color: '#b7e4a0',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      SELECTED
                    </span>
                  )}
                </div>

                <strong style={{ display: 'block', fontSize: 14 }}>
                  {option.title}
                </strong>
                <span
                  style={{
                    display: 'block',
                    color: '#929990',
                    fontSize: 12,
                    marginTop: 5,
                  }}
                >
                  {option.description}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Details change according to the selected account view */}
      <section
        className="panel"
        style={{ marginBottom: 22, padding: 22 }}
      >
        <div
          className="panel-header"
          style={{
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2>
              {accountView === 'combined'
                ? 'Cash + Online overview'
                : accountView === 'savings'
                  ? 'Savings overview'
                  : 'Individual account overview'}
            </h2>
            <p>Account activity for {monthLabel}</p>
          </div>
          <span className="sample-label">REAL ACCOUNT DATA</span>
        </div>

        {accountView === 'individual' && accounts.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              margin: '16px 0 4px',
            }}
          >
            {accounts.map((account) =>
              account.id === undefined ? null : (
                <button
                  key={account.id}
                  type="button"
                  onClick={() =>
                    setSelectedAccountDetailId(account.id!)
                  }
                  aria-pressed={
                    selectedAccountDetailId === account.id
                  }
                  style={{
                    border: `1px solid ${
                      selectedAccountDetailId === account.id
                        ? '#8dbb79'
                        : '#303630'
                    }`,
                    background:
                      selectedAccountDetailId === account.id
                        ? 'rgba(183,228,160,0.1)'
                        : '#171b17',
                    color:
                      selectedAccountDetailId === account.id
                        ? '#dff2d5'
                        : '#a7afa4',
                    borderRadius: 999,
                    padding: '9px 13px',
                    cursor: 'pointer',
                  }}
                >
                  {account.name}
                </button>
              ),
            )}
          </div>
        )}

        {detailAccounts.length === 0 ? (
          <div style={{ padding: '18px 0 4px' }}>
            <p className="empty-search">
              {accounts.length === 0
                ? "You haven't created any accounts yet."
                : accountView === 'savings'
                  ? 'No savings accounts found. Add one from Accounts to see its activity here.'
                  : 'No Cash or Online accounts found. Check your account names on the Accounts page.'}
            </p>
            <button
              className="primary-button"
              type="button"
              onClick={() => navigate('/accounts')}
            >
              <Plus size={16} />
              Manage accounts
            </button>
          </div>
        ) : (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(min(100%, 170px), 1fr))',
                gap: 12,
                marginTop: 18,
              }}
            >
              <article className="summary-card">
                <div className="card-topline">
                  <span>Current balance</span>
                  <Wallet size={17} />
                </div>
                <div
                  className="metric-amount"
                  style={{ overflowWrap: 'anywhere' }}
                >
                  {money(selectedAccountsTotal)}
                </div>
              </article>

              <article className="summary-card">
                <div className="card-topline">
                  <span>Income this month</span>
                  <ArrowDownRight size={17} color="#8fd5a4" />
                </div>
                <div className="metric-amount">
                  {money(detailedAccountIncome)}
                </div>
              </article>

              <article className="summary-card">
                <div className="card-topline">
                  <span>Expenses this month</span>
                  <ArrowUpRight size={17} color="#ef938b" />
                </div>
                <div className="metric-amount">
                  {money(detailedAccountExpenses)}
                </div>
              </article>

              <article className="summary-card">
                <div className="card-topline">
                  <span>Net cash flow</span>
                  <ChartNoAxesCombined size={17} />
                </div>
                <div
                  className="metric-amount"
                  style={{
                    color:
                      detailedAccountCashFlow >= 0
                        ? '#8fd5a4'
                        : '#ef938b',
                  }}
                >
                  {money(detailedAccountCashFlow)}
                </div>
              </article>
            </div>

            <div style={{ marginTop: 22 }}>
              <div className="panel-header">
                <div>
                  <h2>
                    {accountView === 'individual' && detailedAccount
                      ? `${detailedAccount.name} transactions`
                      : 'Account transactions'}
                  </h2>
                  <p>
                    {detailedAccountTransactions.length} assigned
                    transaction
                    {detailedAccountTransactions.length === 1
                      ? ''
                      : 's'}
                  </p>
                </div>
                <button
                  className="text-link"
                  onClick={() => navigate('/transactions')}
                >
                  Manage transactions <ArrowUpRight size={15} />
                </button>
              </div>

              {detailedAccountTransactions.length === 0 ? (
                <p className="empty-search">
                  No transactions have been assigned to{' '}
                  {accountView === 'individual' && detailedAccount
                    ? detailedAccount.name
                    : 'these accounts'}{' '}
                  yet.
                </p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>TRANSACTION</th>
                        <th>CATEGORY</th>
                        <th>DATE</th>
                        <th className="amount-column">AMOUNT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailedAccountTransactions
                        .slice(0, 5)
                        .map((transaction) => {
                          const isIncome =
                            transaction.type === 'income'
                          const Icon =
                            categoryIcons[transaction.category] ??
                            Wallet

                          return (
                            <tr key={transaction.id}>
                              <td>
                                <div className="transaction-name">
                                  <span
                                    className={`transaction-icon ${transaction.type}`}
                                  >
                                    {isIncome ? (
                                      <ArrowDownRight size={16} />
                                    ) : (
                                      <Icon size={16} />
                                    )}
                                  </span>
                                  <strong>{transaction.title}</strong>
                                </div>
                              </td>
                              <td>
                                <span className="category-pill">
                                  {transaction.category}
                                </span>
                              </td>
                              <td className="date-cell">
                                {shortDateFormatter.format(
                                  new Date(
                                    `${transaction.date}T00:00:00Z`,
                                  ),
                                )}
                              </td>
                              <td
                                className={`amount-column ${
                                  isIncome ? 'amount-income' : ''
                                }`}
                              >
                                {isIncome ? '+' : '−'}
                                {money(transaction.amount)}
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <section className="summary-grid">
        <article className="summary-card balance-card">
          <div className="card-topline">
            <span>Net recorded balance</span>
            <span className="balance-indicator">
              <span /> FROM YOUR RECORDS
            </span>
          </div>

          <div className="balance-amount">
            {money(recordedBalance)}
          </div>

          <div className="balance-footer">
            <span>Assigned account transactions only</span>
          </div>

          <div className="balance-decoration" />
        </article>

        <article className="summary-card">
          <div className="card-topline">
            <span>Income this month</span>
            <span className="metric-icon income-icon">
              <ArrowDownRight size={17} />
            </span>
          </div>
          <div className="metric-amount">{money(income)}</div>
          <div className="metric-footer">
            <span>For the selected account view</span>
          </div>
        </article>

        <article className="summary-card">
          <div className="card-topline">
            <span>Expenses this month</span>
            <span className="metric-icon expense-icon">
              <ArrowUpRight size={17} />
            </span>
          </div>
          <div className="metric-amount">{money(expenses)}</div>
          <div className="metric-footer">
            <span>For the selected account view</span>
          </div>
        </article>

        <article className="summary-card">
          <div className="card-topline">
            <span>Net cash flow</span>
            <span className="metric-icon cashflow-icon">
              <ChartNoAxesCombined size={17} />
            </span>
          </div>
          <div className="metric-amount">{money(netCashFlow)}</div>
          <div className="metric-footer">
            <span>
              {income > 0
                ? `${retainedPercentage}% of income retained`
                : 'No income recorded'}
            </span>
          </div>
          <div className="cashflow-progress">
            <span style={{ width: `${progressWidth}%` }} />
          </div>
        </article>
      </section>

      <section className="content-grid">
        <article className="panel cashflow-panel">
          <div className="panel-header">
            <div>
              <h2>Cash flow</h2>
              <p>Income compared with expenses</p>
            </div>
            <span className="subtle-select">
              Previous 6 months
            </span>
          </div>

          <div className="chart-legend">
            <span>
              <i className="legend-income" /> Income
            </span>
            <span>
              <i className="legend-expense" /> Expenses
            </span>
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={cashFlow}
                margin={{ top: 10, right: 5, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="incomeGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#b7e4a0"
                      stopOpacity={0.2}
                    />
                    <stop
                      offset="95%"
                      stopColor="#b7e4a0"
                      stopOpacity={0}
                    />
                  </linearGradient>
                  <linearGradient
                    id="expenseGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#8fa8e8"
                      stopOpacity={0.16}
                    />
                    <stop
                      offset="95%"
                      stopColor="#8fa8e8"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#292e29"
                  strokeDasharray="3 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#929990', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(value) =>
                    value >= 1000 || value <= -1000
                      ? `${value / 1000}k`
                      : String(value)
                  }
                  tick={{ fill: '#929990', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => money(Number(value))}
                  contentStyle={{
                    background: '#202420',
                    border: '1px solid #343a34',
                    borderRadius: 8,
                    color: '#e8ebe7',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Income"
                  stroke="#b7e4a0"
                  strokeWidth={2}
                  fill="url(#incomeGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#8fa8e8"
                  strokeWidth={2}
                  fill="url(#expenseGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="panel spending-panel">
          <div className="panel-header">
            <div>
              <h2>Spending breakdown</h2>
              <p>Where your money goes</p>
            </div>
            <button
              className="icon-button"
              aria-label="Spending options"
              type="button"
              onClick={() => navigate('/analytics')}
            >
              <MoreHorizontal size={19} />
            </button>
          </div>

          <div className="spending-total">
            {money(spendingTotal)}
            <span> this month</span>
          </div>

          {spending.length > 0 ? (
            <>
              <div className="spending-bar">
                {spending.map((item) => (
                  <span
                    key={item.name}
                    style={{
                      width: `${item.percent}%`,
                      background: item.color,
                    }}
                  />
                ))}
              </div>

              <div className="spending-list">
                {spending.map(
                  ({
                    name,
                    amount,
                    percent,
                    color,
                    icon: Icon,
                  }) => (
                    <div className="spending-item" key={name}>
                      <div className="spending-label">
                        <span
                          className="category-icon"
                          style={{ color }}
                        >
                          <Icon size={16} />
                        </span>
                        <span>{name}</span>
                      </div>
                      <div className="spending-values">
                        <strong>{money(amount)}</strong>
                        <span>{Math.round(percent)}%</span>
                      </div>
                    </div>
                  ),
                )}
              </div>
            </>
          ) : (
            <p className="empty-search">
              No expenses recorded for this month.
            </p>
          )}

          <button
            className="text-link"
            onClick={() => navigate('/analytics')}
          >
            View detailed analytics <ArrowUpRight size={15} />
          </button>
        </article>
      </section>

      <section className="panel transactions-panel">
        <div className="panel-header transaction-heading">
          <div>
            <h2>Recent transactions</h2>
            <p>Activity for {monthLabel}</p>
          </div>
          <button
            className="text-link"
            onClick={() => navigate('/transactions')}
          >
            View all <ArrowUpRight size={15} />
          </button>
        </div>

        {loadError && (
          <p className="empty-search" role="alert">
            {loadError}
          </p>
        )}

        {loadingTransactions && (
          <p className="empty-search">
            Loading your saved transactions...
          </p>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>TRANSACTION</th>
                <th>CATEGORY</th>
                <th>DATE</th>
                <th className="amount-column">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {monthlyTransactions.slice(0, 5).map((transaction) => {
                const isIncome = transaction.type === 'income'
                const Icon =
                  categoryIcons[transaction.category] ?? Wallet

                return (
                  <tr key={transaction.id}>
                    <td>
                      <div className="transaction-name">
                        <span
                          className={`transaction-icon ${transaction.type}`}
                        >
                          {isIncome ? (
                            <ArrowDownRight size={16} />
                          ) : (
                            <Icon size={16} />
                          )}
                        </span>
                        <strong>{transaction.title}</strong>
                      </div>
                    </td>
                    <td>
                      <span className="category-pill">
                        {transaction.category}
                      </span>
                    </td>
                    <td className="date-cell">
                      {shortDateFormatter.format(
                        new Date(`${transaction.date}T00:00:00Z`),
                      )}
                    </td>
                    <td
                      className={`amount-column ${
                        isIncome ? 'amount-income' : ''
                      }`}
                    >
                      {isIncome ? '+' : '−'}
                      {money(transaction.amount)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {!loadingTransactions &&
            !loadError &&
            monthlyTransactions.length === 0 && (
              <p className="empty-search">
                No transactions recorded for this month.
              </p>
            )}
        </div>

        <div className="table-footer">
          <span>
            Showing {Math.min(monthlyTransactions.length, 5)} of{' '}
            {monthlyTransactions.length} transactions
          </span>
          <span className="sample-label">LOCAL DATA</span>
        </div>
      </section>

      <footer className="app-footer">
        <span>
          AFIN <span className="footer-dot">·</span> Personal finance,
          simplified.
        </span>
        <span>
          <span className="status-dot" /> Local-first workspace
        </span>
      </footer>
    </div>
  )
}