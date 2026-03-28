import type { TFunction } from 'i18next'

const MINUTE = 60
const HOUR = 3600
const DAY = 86400
const WEEK = 604800
const MONTH = 2592000
const YEAR = 31536000

export function formatRelativeDate(dateString: string, t: TFunction): string {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000)

  if (seconds < MINUTE) return t('relativeDate.justNow')
  if (seconds < HOUR) {
    const m = Math.floor(seconds / MINUTE)
    return t('relativeDate.minutes', { count: m })
  }
  if (seconds < DAY) {
    const h = Math.floor(seconds / HOUR)
    return t('relativeDate.hours', { count: h })
  }
  if (seconds < WEEK) {
    const d = Math.floor(seconds / DAY)
    return t('relativeDate.days', { count: d })
  }
  if (seconds < MONTH) {
    const w = Math.floor(seconds / WEEK)
    return t('relativeDate.weeks', { count: w })
  }
  if (seconds < YEAR) {
    const mo = Math.floor(seconds / MONTH)
    return t('relativeDate.months', { count: mo })
  }
  const y = Math.floor(seconds / YEAR)
  return t('relativeDate.years', { count: y })
}
