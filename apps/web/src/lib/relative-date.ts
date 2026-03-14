const MINUTE = 60
const HOUR = 3600
const DAY = 86400
const WEEK = 604800
const MONTH = 2592000
const YEAR = 31536000

export function formatRelativeDate(dateString: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000)

  if (seconds < MINUTE) return 'il y a quelques secondes'
  if (seconds < HOUR) {
    const m = Math.floor(seconds / MINUTE)
    return `il y a ${m} min`
  }
  if (seconds < DAY) {
    const h = Math.floor(seconds / HOUR)
    return `il y a ${h}h`
  }
  if (seconds < WEEK) {
    const d = Math.floor(seconds / DAY)
    return `il y a ${d} jour${d > 1 ? 's' : ''}`
  }
  if (seconds < MONTH) {
    const w = Math.floor(seconds / WEEK)
    return `il y a ${w} semaine${w > 1 ? 's' : ''}`
  }
  if (seconds < YEAR) {
    const mo = Math.floor(seconds / MONTH)
    return `il y a ${mo} mois`
  }
  const y = Math.floor(seconds / YEAR)
  return `il y a ${y} an${y > 1 ? 's' : ''}`
}
