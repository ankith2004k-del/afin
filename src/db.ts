
import Dexie, { type Table } from 'dexie'

export type TransactionType = 'income' | 'expense'

export interface Transaction {
  id?: number
  title: string
  amount: number
  type: TransactionType
  category: string
  date: string
  notes?: string
  createdAt: string
  accountId?: number
}

export interface Budget {
  id: string
  month: string
  category: string
  limit: number
  updatedAt: string
}

export type AccountType = 'cash' | 'bank' | 'savings' | 'other'

export interface Account {
  id?: number
  name: string
  type: AccountType
  openingBalance: number
  createdAt: string
}

export interface AccountTransfer {
  id?: number
  fromAccountId: number
  toAccountId: number
  amount: number
  date: string
  notes?: string
  createdAt: string
}

class AfinDatabase extends Dexie {
  transactions!: Table<Transaction, number>
  budgets!: Table<Budget, string>
  accounts!: Table<Account, number>
  transfers!: Table<AccountTransfer, number>

  constructor() {
    super('AFINDatabase')

    this.version(1).stores({
      transactions: '++id, type, category, date, createdAt',
    })

    this.version(2).stores({
      transactions: '++id, type, category, date, createdAt',
      budgets: 'id, month, category',
    })

    this.version(3).stores({
      transactions: '++id, type, category, date, createdAt, accountId',
      budgets: 'id, month, category',
      accounts: '++id, name, type',
      transfers: '++id, fromAccountId, toAccountId, date, createdAt',
    })

    this.version(4)
      .stores({
        transactions: '++id, type, category, date, createdAt, accountId',
        budgets: 'id, month, category',
        accounts: '++id, name, type',
        transfers: '++id, fromAccountId, toAccountId, date, createdAt',
      })
      .upgrade(async (transaction) => {
        await transaction.table('accounts').toCollection().modify(
          (account: Account) => {
            if (account.openingBalance === undefined) {
              account.openingBalance = 0
            }
          },
        )
      })
  }
}

export const db = new AfinDatabase()
