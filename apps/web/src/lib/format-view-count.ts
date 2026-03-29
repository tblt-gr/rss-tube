import type { TFunction } from 'i18next'

export function formatViewCount(count: number, t: TFunction): string {
  if (count >= 1_000_000) {
    const value = (count / 1_000_000).toLocaleString(undefined, { maximumFractionDigits: 1 })
    return t('videoCard.viewCountM', { value })
  }
  if (count >= 1_000) {
    const value = (count / 1_000).toLocaleString(undefined, { maximumFractionDigits: 1 })
    return t('videoCard.viewCountK', { value })
  }
  return t('videoCard.viewCountRaw', { value: count.toLocaleString(undefined) })
}
