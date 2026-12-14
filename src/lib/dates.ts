import { formatDay } from './format'

const pad = (value: number) => String(value).padStart(2, '0')

function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Today as 'YYYY-MM-DD' in the phone's local time. */
export const todayString = () => toDateString(new Date())

export function dayHeading(date: string): string {
  const now = new Date()
  if (date === toDateString(now)) return 'Today'

  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  )
  if (date === toDateString(yesterday)) return 'Yesterday'

  return formatDay(date)
}
