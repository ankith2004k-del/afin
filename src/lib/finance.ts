import type { Account, AccountTransfer, Transaction } from '../db'
import { formatShortMonth } from './format'
import { monthKeyOf, shiftMonth } from './months'

export type SavedTransaction = Transaction & { id: number }
export type SavedAccount = Account & { id: number }

export type Channel = 'cash' | 'online' | 'savings'
export type TransactionChannel = Channel | 'unassigned'
export type ChannelFilterValue = 'all' | 'cash' | 'online'

export interface Totals {
  income: number
  expenses: number
  net: number
  keptPercent: number | null
}

export interface CategoryTotal {
  name: string
  amount: number
  percent: number
  color: string
}

export interface MonthlyPoint {
  key: string
  label: string
  income: number
  expenses: number
}

export interface RecentItem {
  transaction: SavedTransaction
  channel: TransactionChannel
}

const CATEGORY_COLORS = [
  '#b7e4a0',
  '#8fa8e8',
  '#dfb17d',
  '#c5a1e8',
  '#e88f8f',
  '#80cbc4',
  '#dce775',
]

/** Channel comes from the account TYPE, never from its name. */
export function getChannel(account: Account): Channel {
  switch (account.type) {
    case 'cash':
      return 'cash'
    case 'savings':
      return 'savings'
    default:
      return 'online'
  }
}

export function buildAccountMap(
  accounts: SavedAccount[],
): Map<number, SavedAccount> {
  return new Map(accounts.map((account) => [account.id, account]))
}

export function transactionChannel(
  transaction: Transaction,
  accountsById: Map<number, SavedAccount>,
): TransactionChannel {
  if (transaction.accountId == null) return 'unassigned'
  const account = accountsById.get(transaction.accountId)
  return account ? getChannel(account) : 'unassigned'
}

/**
 * "All" means Cash + Online + entries that have no account yet,
 * so totals are never silently wrong. Savings is always shown separately.
 */
export function matchesFilter(
  channel: TransactionChannel,
  filter: ChannelFilterValue,
): boolean {
  if (filter === 'all') return channel !== 'savings'
  return channel === filter
}

/** Opening balance + income - expenses +/- transfers. */
export function computeBalances(
  accounts: SavedAccount[],
  transactions: SavedTransaction[],
  transfers: AccountTransfer[],
): Map<number, number> {
  const balances = new Map<number, number>()

  for (const account of accounts) {
    balances.set(account.id, account.openingBalance ?? 0)
  }

  for (const transaction of transactions) {
    if (transaction.accountId == null) continue
    const current = balances.get(transaction.accountId)
    if (current === undefined) continue
    balances.set(
      transaction.accountId,
      current +
        (transaction.type === 'income'
          ? transaction.amount
          : -transaction.amount),
    )
  }

  // Transfers move money between accounts. They are NOT income or expense.
  for (const transfer of transfers) {
    const from = balances.get(transfer.fromAccountId)
    const to = balances.get(transfer.toAccountId)
    if (from !== undefined) {
      balances.set(transfer.fromAccountId, from - transfer.amount)
    }
    if (to !== undefined) {
      balances.set(transfer.toAccountId, to + transfer.amount)
    }
  }

  return balances
}

export function sumBalances(
  accounts: SavedAccount[],
  balances: Map<number, number>,
  channel: Channel,
): number {
  return accounts
    .filter((account) => getChannel(account) === channel)
    .reduce((sum, account) => sum + (balances.get(account.id) ?? 0), 0)
}

export function filterByChannel(
  transactions: SavedTransaction[],
  accountsById: Map<number, SavedAccount>,
  filter: ChannelFilterValue,
): SavedTransaction[] {
  return transactions.filter((transaction) =>
    matchesFilter(transactionChannel(transaction, accountsById), filter),
  )
}

export function filterByMonth(
  transactions: SavedTransaction[],
  month: string,
): SavedTransaction[] {
  return transactions.filter(
    (transaction) => monthKeyOf(transaction.date) === month,
  )
}

export function sortNewestFirst(
  transactions: SavedTransaction[],
): SavedTransaction[] {
  return [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
  )
}

export function computeTotals(transactions: SavedTransaction[]): Totals {
  let income = 0
  let expenses = 0

  for (const transaction of transactions) {
    if (transaction.type === 'income') income += transaction.amount
    else expenses += transaction.amount
  }

  const net = income - expenses
  return {
    income,
    expenses,
    net,
    keptPercent: income > 0 ? Math.round((net / income) * 100) : null,
  }
}

export function computeCategoryTotals(
  transactions: SavedTransaction[],
): CategoryTotal[] {
  const totals = new Map<string, number>()

  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue
    totals.set(
      transaction.category,
      (totals.get(transaction.category) ?? 0) + transaction.amount,
    )
  }

  const grandTotal = [...totals.values()].reduce((sum, v) => sum + v, 0)

  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, amount], index) => ({
      name,
      amount,
      percent: grandTotal > 0 ? (amount / grandTotal) * 100 : 0,
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    }))
}

/** Six months ending at `month`. Input must already be channel-filtered. */
export function computeLastSixMonths(
  transactions: SavedTransaction[],
  month: string,
): MonthlyPoint[] {
  const points: MonthlyPoint[] = Array.from({ length: 6 }, (_, index) => {
    const key = shiftMonth(month, index - 5)
    return { key, label: formatShortMonth(key), income: 0, expenses: 0 }
  })

  const byKey = new Map(points.map((point) => [point.key, point]))

  for (const transaction of transactions) {
    const point = byKey.get(monthKeyOf(transaction.date))
    if (!point) continue
    if (transaction.type === 'income') point.income += transaction.amount
    else point.expenses += transaction.amount
  }

  return points
}
