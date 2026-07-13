import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { AUTH_BANNER_SNOOZE_KEY, AUTH_BANNER_SNOOZE_MS } from '@/lib/auth-banner-snooze'
import { useAuthStore } from '@/stores/auth-store'
import { AuthDisabledBanner } from './AuthDisabledBanner'

function setAuthEnabled(authEnabled: boolean) {
  useAuthStore.setState({ authEnabled })
}

describe('AuthDisabledBanner', () => {
  beforeEach(() => {
    localStorage.clear()
    setAuthEnabled(false)
  })

  it('renders nothing when auth is enabled', () => {
    setAuthEnabled(true)
    render(<AuthDisabledBanner />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders the warning when auth is disabled', () => {
    render(<AuthDisabledBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('authDisabledBanner.message')
  })

  it('stays hidden after a dismiss and a remount', () => {
    const { unmount } = render(<AuthDisabledBanner />)
    fireEvent.click(screen.getByLabelText('authDisabledBanner.close'))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    unmount()
    render(<AuthDisabledBanner />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('reappears once the snooze has expired', () => {
    localStorage.setItem(AUTH_BANNER_SNOOZE_KEY, String(Date.now() - 1))
    render(<AuthDisabledBanner />)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('clears the snooze when auth becomes enabled again', () => {
    localStorage.setItem(AUTH_BANNER_SNOOZE_KEY, String(Date.now() + AUTH_BANNER_SNOOZE_MS))
    const { unmount } = render(<AuthDisabledBanner />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => setAuthEnabled(true))
    expect(localStorage.getItem(AUTH_BANNER_SNOOZE_KEY)).toBeNull()

    unmount()
    setAuthEnabled(false)
    render(<AuthDisabledBanner />)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('hides in other tabs when the snooze is written elsewhere', () => {
    render(<AuthDisabledBanner />)
    expect(screen.getByRole('status')).toBeInTheDocument()

    localStorage.setItem(AUTH_BANNER_SNOOZE_KEY, String(Date.now() + AUTH_BANNER_SNOOZE_MS))
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: AUTH_BANNER_SNOOZE_KEY }))
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
