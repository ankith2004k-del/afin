// Months are stored as 'YYYY-MM' strings. Transaction dates are 'YYYY-MM-DD'.

const pad = (value: number) => String(value).padStart(2, '0')

export function currentMonthKey(): string {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
}

export function monthKeyToDate(key: string): Date {
  const [year, month] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, 1))
}

export function shiftMonth(key: string, delta: number): string {
  const base = monthKeyToDate(key)
  const shifted = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + delta, 1),
  )
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}`
}

export function monthKeyOf(date: string): string {
  return date.slice(0, 7)
}
