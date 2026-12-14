import { useMemo } from 'react'
import type { TransactionType } from '../db'
import { dayHeading } from '../lib/dates'
import {
  buildAccountMap,
  computeTotals,
  sortNewestFirst,
  transactionChannel,
  type ChannelFilterValue,
  type SavedTransaction,
  type Totals,
  type TransactionChannel,
} from '../lib/finance'
import { monthKeyOf } from '../lib/months'
import type { FinanceData } from './useFinanceData'

export type TransactionTypeFilter = 'all' | TransactionType

export interface TransactionRowData {
  transaction: SavedTransaction
  channel: TransactionChannel
  accountName: string
}

export interface DayGroupData {
  date: string
  heading: string
  rows: TransactionRowData[]
}

export interface TransactionsView {
  groups: DayGroupData[]
  totals: Totals
  count: number
  searching: boolean
}

/**
 * Month + channel + type + search, grouped by day.
 * While searching, ALL months are searched. "All" channel shows everything,
 * including Savings and entries with no account.
 */
export function useTransactionsView(
  data: FinanceData,
  month: string,
  channel: ChannelFilterValue,
  type: TransactionTypeFilter,
  search: string,
): TransactionsView {
  return useMemo(() => {
    const query = search.trim().toLowerCase()
    const searching = query.length > 0
    const accountsById = buildAccountMap(data.accounts)

    const channelOf = (transaction: SavedTransaction) =>
      transactionChannel(transaction, accountsById)

    const accountNameOf = (transaction: SavedTransaction) =>
      transaction.accountId == null
        ? 'No account'
        : (accountsById.get(transaction.accountId)?.name ?? 'No account')

    // Scope = channel + (month or search). Totals ignore the type filter.
    const scoped = data.transactions.filter((transaction) => {
      if (channel !== 'all' && channelOf(transaction) !== channel) return false

      if (!searching) return monthKeyOf(transaction.date) === month

      const haystack = [
        transaction.title,
        transaction.category,
        transaction.notes ?? '',
        accountNameOf(transaction),
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(query)
    })

    const listed = sortNewestFirst(
      scoped.filter((transaction) => type === 'all' || transaction.type === type),
    )

    const groups: DayGroupData[] = []
    for (const transaction of listed) {
      const row: TransactionRowData = {
        transaction,
        channel: channelOf(transaction),
        accountName: accountNameOf(transaction),
      }
      const last = groups[groups.length - 1]
      if (last && last.date === transaction.date) {
        last.rows.push(row)
      } else {
        groups.push({
          date: transaction.date,
          heading: dayHeading(transaction.date),
          rows: [row],
        })
      }
    }

    return {
      groups,
      totals: computeTotals(scoped),
      count: listed.length,
      searching,
    }
  }, [data, month, channel, type, search])
}
