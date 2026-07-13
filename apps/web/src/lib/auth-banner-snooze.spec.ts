import { beforeEach, describe, expect, it } from 'vitest'
import {
  AUTH_BANNER_SNOOZE_KEY,
  AUTH_BANNER_SNOOZE_MS,
  clearAuthBannerSnooze,
  isAuthBannerSnoozed,
  snoozeAuthBanner,
} from './auth-banner-snooze'

const NOW = 1_700_000_000_000

describe('auth-banner-snooze', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('is not snoozed when nothing is stored', () => {
    expect(isAuthBannerSnoozed(NOW)).toBe(false)
  })

  it('is snoozed right after dismissing', () => {
    snoozeAuthBanner(NOW)
    expect(localStorage.getItem(AUTH_BANNER_SNOOZE_KEY)).toBe(String(NOW + AUTH_BANNER_SNOOZE_MS))
    expect(isAuthBannerSnoozed(NOW)).toBe(true)
  })

  it('is still snoozed just before the deadline', () => {
    snoozeAuthBanner(NOW)
    expect(isAuthBannerSnoozed(NOW + AUTH_BANNER_SNOOZE_MS - 1)).toBe(true)
  })

  it('expires once the deadline is reached', () => {
    snoozeAuthBanner(NOW)
    expect(isAuthBannerSnoozed(NOW + AUTH_BANNER_SNOOZE_MS)).toBe(false)
  })

  it('is not snoozed for a non-numeric stored value', () => {
    localStorage.setItem(AUTH_BANNER_SNOOZE_KEY, 'forever')
    expect(isAuthBannerSnoozed(NOW)).toBe(false)
  })

  it('clears the snooze', () => {
    snoozeAuthBanner(NOW)
    clearAuthBannerSnooze()
    expect(localStorage.getItem(AUTH_BANNER_SNOOZE_KEY)).toBeNull()
    expect(isAuthBannerSnoozed(NOW)).toBe(false)
  })
})
