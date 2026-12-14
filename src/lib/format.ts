import { monthKeyToDate } from './months'

const moneyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const compactFormatter = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const monthFormatter = new Intl.DateTimeFormat('en-IN', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const shortMonthFormatter = new Intl.DateTimeFormat('en-IN', {
  month: 'short',
  timeZone: 'UTC',
})

const dayFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

export const money = (value: number) => moneyFormatter.format(value)
export const formatCompact = (value: number) => compactFormatter.format(value)
export const formatMonth = (key: string) =>
  monthFormatter.format(monthKeyToDate(key))
export const formatShortMonth = (key: string) =>
  shortMonthFormatter.format(monthKeyToDate(key))
export const formatDay = (date: string) =>
  dayFormatter.format(new Date(`${date}T00:00:00Z`))
