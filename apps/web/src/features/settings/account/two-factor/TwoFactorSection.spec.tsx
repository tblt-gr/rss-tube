import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockTotpSetup = vi.fn()
const mockTotpVerify = vi.fn()

vi.mock('qrcode', () => ({
  default: { toDataURL: () => Promise.resolve('data:image/png;base64,abc') },
}))

vi.mock('@/api/auth', () => ({
  useMe: () => ({ data: { username: 'admin', totpEnabled: false } }),
  useTotpSetup: () => ({ mutate: mockTotpSetup, isPending: false }),
  useTotpVerify: () => ({ mutate: mockTotpVerify, isPending: false }),
  useTotpDisable: () => ({ mutate: vi.fn(), isPending: false }),
  useRegenerateRecoveryCodes: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: () => void }) => unknown) => selector({ push: vi.fn() }),
}))

import { TwoFactorSection } from '@/features/settings/account/two-factor/TwoFactorSection'

describe('TwoFactorSection', () => {
  beforeEach(() => {
    mockTotpSetup.mockReset()
    mockTotpVerify.mockReset()
  })

  it('keeps the Close button disabled until the saved-codes checkbox is checked', async () => {
    mockTotpSetup.mockImplementation((_vars: unknown, cbs: { onSuccess: (r: unknown) => void }) => {
      cbs.onSuccess({ otpAuthUri: 'otpauth://totp/x', secret: 'SECRET' })
    })
    mockTotpVerify.mockImplementation((_vars: unknown, cbs: { onSuccess: (r: unknown) => void }) => {
      cbs.onSuccess({ recoveryCodes: ['AAAA-BBBB', 'CCCC-DDDD'] })
    })

    render(<TwoFactorSection />)

    fireEvent.click(screen.getByRole('button', { name: /enableButton/ }))

    const otpInput = await screen.findByLabelText(/twoFactor.otpLabel/)
    fireEvent.change(otpInput, { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /confirmButton/ }))

    await waitFor(() => expect(screen.getByText('AAAA-BBBB')).toBeInTheDocument())

    const closeButton = screen.getByRole('button', { name: /common.close/ })
    expect(closeButton).toBeDisabled()

    fireEvent.click(screen.getByRole('checkbox'))
    expect(closeButton).not.toBeDisabled()
  })
})
