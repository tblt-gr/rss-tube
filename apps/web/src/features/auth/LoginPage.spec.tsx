import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorCode } from '@shared/errors'
import { ApiError } from '@/lib/api'

const mockLogin = vi.fn()
const mockNavigate = vi.fn()
const mockSetAccessToken = vi.fn()
const mockPush = vi.fn()

vi.mock('@/api/auth', () => ({
  login: (...args: unknown[]) => mockLogin(...args),
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}))

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: (selector: (s: { setAccessToken: typeof mockSetAccessToken }) => unknown) =>
    selector({ setAccessToken: mockSetAccessToken }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

import { LoginPage } from '@/features/auth/LoginPage'

function fillCredentials() {
  fireEvent.change(screen.getByLabelText(/loginPage.usernameLabel/), {
    target: { value: 'admin' },
  })
  fireEvent.change(screen.getByLabelText(/loginPage.passwordLabel/), {
    target: { value: 'secret123' },
  })
}

describe('LoginPage', () => {
  beforeEach(() => {
    mockLogin.mockReset()
    mockNavigate.mockReset()
    mockSetAccessToken.mockReset()
    mockPush.mockReset()
  })

  it('does not show the OTP field initially', () => {
    render(<LoginPage />)
    expect(screen.queryByLabelText(/loginPage.otpLabel/)).not.toBeInTheDocument()
  })

  it('logs in and navigates on success', async () => {
    mockLogin.mockResolvedValue({ accessToken: 'token' })
    render(<LoginPage />)
    fillCredentials()
    fireEvent.click(screen.getByRole('button', { name: /loginPage.submitButton/ }))

    await waitFor(() => expect(mockSetAccessToken).toHaveBeenCalledWith('token'))
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })

  it('reveals the OTP field after an OTP_REQUIRED response', async () => {
    mockLogin.mockRejectedValueOnce(new ApiError('otp', 401, ErrorCode.OTP_REQUIRED))
    render(<LoginPage />)
    fillCredentials()
    fireEvent.click(screen.getByRole('button', { name: /loginPage.submitButton/ }))

    expect(await screen.findByLabelText(/loginPage.otpLabel/)).toBeInTheDocument()
  })

  it('submits the otp on the second attempt', async () => {
    mockLogin
      .mockRejectedValueOnce(new ApiError('otp', 401, ErrorCode.OTP_REQUIRED))
      .mockResolvedValueOnce({ accessToken: 'token' })
    render(<LoginPage />)
    fillCredentials()
    fireEvent.click(screen.getByRole('button', { name: /loginPage.submitButton/ }))

    const otpInput = await screen.findByLabelText(/loginPage.otpLabel/)
    fireEvent.change(otpInput, { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /loginPage.submitButton/ }))

    await waitFor(() =>
      expect(mockLogin).toHaveBeenLastCalledWith({
        username: 'admin',
        password: 'secret123',
        otp: '123456',
      }),
    )
  })

  it('shows a generic error on OTP_INVALID', async () => {
    mockLogin
      .mockRejectedValueOnce(new ApiError('otp', 401, ErrorCode.OTP_REQUIRED))
      .mockRejectedValueOnce(new ApiError('otp', 401, ErrorCode.OTP_INVALID))
    render(<LoginPage />)
    fillCredentials()
    fireEvent.click(screen.getByRole('button', { name: /loginPage.submitButton/ }))

    const otpInput = await screen.findByLabelText(/loginPage.otpLabel/)
    fireEvent.change(otpInput, { target: { value: '000000' } })
    fireEvent.click(screen.getByRole('button', { name: /loginPage.submitButton/ }))

    expect(await screen.findByText(/loginPage.otpInvalid/)).toBeInTheDocument()
  })

  it('switches to recovery code mode', async () => {
    mockLogin.mockRejectedValueOnce(new ApiError('otp', 401, ErrorCode.OTP_REQUIRED))
    render(<LoginPage />)
    fillCredentials()
    fireEvent.click(screen.getByRole('button', { name: /loginPage.submitButton/ }))

    await screen.findByLabelText(/loginPage.otpLabel/)
    fireEvent.click(screen.getByRole('button', { name: /loginPage.useRecoveryCode/ }))

    expect(screen.getByLabelText(/loginPage.recoveryCodeLabel/)).toBeInTheDocument()
  })
})
