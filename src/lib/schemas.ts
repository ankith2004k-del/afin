import { z } from 'zod'

export const transactionFormSchema = z.object({
  type: z.enum(['income', 'expense']),
  title: z
    .string()
    .trim()
    .min(1, 'Please enter a name.')
    .max(80, 'The name is too long (80 characters max).'),
  amount: z
    .number('Enter a valid amount.')
    .positive('Enter an amount greater than zero.'),
  category: z.string().min(1, 'Please select a category.'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please select a date.'),
  notes: z.string().max(500, 'Notes are too long (500 characters max).').optional(),
  accountId: z.number().int().optional(),
})

export type TransactionFormValues = z.infer<typeof transactionFormSchema>
