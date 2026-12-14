import type { TransactionType } from '../db'

export const categories: Record<TransactionType, string[]> = {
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
