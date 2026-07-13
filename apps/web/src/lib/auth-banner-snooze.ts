import { getStorageItem, removeStorageItem, setStorageItem } from '@/lib/safe-storage'

export const AUTH_BANNER_SNOOZE_KEY = 'rsstube_auth_banner_snoozed_until'

export const AUTH_BANNER_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000

export function isAuthBannerSnoozed(now: number = Date.now()): boolean {
  const stored = getStorageItem(AUTH_BANNER_SNOOZE_KEY)
  if (stored === null) return false

  const until = Number(stored)
  if (!Number.isFinite(until)) return false

  return until > now
}

export function snoozeAuthBanner(now: number = Date.now()): void {
  setStorageItem(AUTH_BANNER_SNOOZE_KEY, String(now + AUTH_BANNER_SNOOZE_MS))
}

export function clearAuthBannerSnooze(): void {
  removeStorageItem(AUTH_BANNER_SNOOZE_KEY)
}
