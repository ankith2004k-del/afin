import { useMemo } from 'react'
import {
  buildAccountMap,
  computeBalances,
  computeCategoryTotals,
  computeLastSixMonths,
  computeTotals,
  filterByChannel,
  filterByMonth,
  getChannel,
  sortNewestFirst,
  sumBalances,
  transactionChannel,
  type CategoryTotal,
  type ChannelFilterValue,
  type MonthlyPoint,
  type RecentItem,
  type SavedAccount,
} from '../lib/finance'
import type { FinanceData } from './useFinanceData'

export interface SavingsItem {
  account: SavedAccount
  balance: number
}

export interface HomeData {
  hasAccounts: boolean
  accountCount: number
  totalBalance: number
  cashBalance: number
  onlineBalance: number
  income: number
  expenses: number
  net: number
  keptPercent: number | null
  categories: CategoryTotal[]
  months: MonthlyPoint[]
  recent: RecentItem[]
  monthTransactionCount: number
  savings: SavingsItem[]
  unassignedCount: number
}

/** All Home-page calculations in one place. The page only displays them. */
export function useHomeData(
  data: FinanceData,
  month: string,
  channel: ChannelFilterValue,
): HomeData {
  return useMemo(() => {
    const { transactions, accounts, transfers } = data
    const accountsById = buildAccountMap(accounts)
    const balances = computeBalances(accounts, transactions, transfers)

    const cashBalance = sumBalances(accounts, balances, 'cash')
    const onlineBalance = sumBalances(accounts, balances, 'online')

    const totalBalance =
      channel === 'cash'
        ? cashBalance
        : channel === 'online'
          ? onlineBalance
          : cashBalance + onlineBalance

    const accountCount = accounts.filter((account) => {
      const accountChannel = getChannel(account)
      return channel === 'all'
        ? accountChannel !== 'savings'
        : accountChannel === channel
    }).length

    const channelTransactions = filterByChannel(
      transactions,
      accountsById,
      channel,
    )
    const monthTransactions = sortNewestFirst(
      filterByMonth(channelTransactions, month),
    )
    const totals = computeTotals(monthTransactions)

    return {
      hasAccounts: accounts.length > 0,
      accountCount,
      totalBalance,
      cashBalance,
      onlineBalance,
      ...totals,
      categories: computeCategoryTotals(monthTransactions),
      months: computeLastSixMonths(channelTransactions, month),
      recent: monthTransactions.slice(0, 5).map((transaction) => ({
        transaction,
        channel: transactionChannel(transaction, accountsById),
      })),
      monthTransactionCount: monthTransactions.length,
      savings: accounts
        .filter((account) => getChannel(account) === 'savings')
        .map((account) => ({
          account,
          balance: balances.get(account.id) ?? 0,
        })),
      unassignedCount: transactions.filter(
        (transaction) =>
          transactionChannel(transaction, accountsById) === 'unassigned',
      ).length,
    }
  }, [data, month, channel])
}
