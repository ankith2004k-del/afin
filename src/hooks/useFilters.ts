import { useCallback, useState } from 'react'
import type { ChannelFilterValue } from '../lib/finance'
import { currentMonthKey, shiftMonth } from '../lib/months'

/** Month + Cash/Online filter. Later this can move into a shared provider. */
export function useFilters() {
  const [month, setMonth] = useState<string>(currentMonthKey)
  const [channel, setChannel] = useState<ChannelFilterValue>('all')

  const canGoNext = month < currentMonthKey()

  const goPrev = useCallback(
    () => setMonth((current) => shiftMonth(current, -1)),
    [],
  )

  const goNext = useCallback(
    () =>
      setMonth((current) => {
        const next = shiftMonth(current, 1)
        return next > currentMonthKey() ? current : next
      }),
    [],
  )

  return { month, channel, setChannel, goPrev, goNext, canGoNext }
}
