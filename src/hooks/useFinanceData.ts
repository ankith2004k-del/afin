import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import { db, type AccountTransfer } from '../db'
import type { SavedAccount, SavedTransaction } from '../lib/finance'

export interface FinanceData {
  transactions: SavedTransaction[]
  accounts: SavedAccount[]
  transfers: AccountTransfer[]
}

interface FinanceState {
  data: FinanceData
  loading: boolean
  error: string | null
}

const EMPTY: FinanceData = { transactions: [], accounts: [], transfers: [] }

let cashSeedPromise: Promise<void> | null = null

async function ensureDefaultCashAccount(): Promise<void> {
  const existingCash = await db.accounts.where('type').equals('cash').first()
  if (existingCash) return

  if (!cashSeedPromise) {
    cashSeedPromise = (async () => {
      try {
        const recheck = await db.accounts.where('type').equals('cash').first()
        if (!recheck) {
          await db.accounts.add({
            name: 'Cash',
            type: 'cash',
            openingBalance: 0,
            createdAt: new Date().toISOString(),
          })
        }
      } finally {
        cashSeedPromise = null
      }
    })()
  }

  await cashSeedPromise
}

/** Live Dexie data: screens update by themselves when anything is saved. */
export function useFinanceData(): FinanceState {
  const [state, setState] = useState<FinanceState>({
    data: EMPTY,
    loading: true,
    error: null,
  })

  useEffect(() => {
    const subscription = liveQuery(async (): Promise<FinanceData> => {
      await ensureDefaultCashAccount()

      const [transactions, accounts, transfers] = await Promise.all([
        db.transactions.toArray(),
        db.accounts.toArray(),
        db.transfers.toArray(),
      ])

      return {
        transactions: transactions.filter(
          (item): item is SavedTransaction => item.id !== undefined,
        ),
        accounts: accounts.filter(
          (item): item is SavedAccount => item.id !== undefined,
        ),
        transfers,
      }
    }).subscribe({
      next: (data) => setState({ data, loading: false, error: null }),
      error: () =>
        setState((previous) => ({
          ...previous,
          loading: false,
          error: 'Your data could not be loaded. Please refresh the page.',
        })),
    })

    return () => subscription.unsubscribe()
  }, [])

  return state
}