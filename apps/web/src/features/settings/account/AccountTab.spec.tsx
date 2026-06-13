import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockChangeUsername = vi.fn()
const mockChangePassword = vi.fn()
const mockPush = vi.fn()
const mockNavigate = vi.fn()
const mockLogout = vi.fn()

vi.mock('@/api/auth', () => ({
  useMe: () => ({ data: { username: 'admin' } }),
  useChangeUsername: () => ({ mutate: mockChangeUsername, isPending: false }),
  useChangePassword: () => ({ mutate: mockChangePassword, isPending: false }),
  useAuthStatus: () => ({ data: { totpEnabled: false } }),
  useTotpSetup: () => ({ mutate: vi.fn(), isPending: false }),
  useTotpVerify: () => ({ mutate: vi.fn(), isPending: false }),
  useTotpDisable: () => ({ mutate: vi.fn(), isPending: false }),
  useRegenerateRecoveryCodes: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: (selector: (s: { logout: typeof mockLogout }) => unknown) =>
    selector({ logout: mockLogout }),
}))

vi.mock('@/features/auth/LogoutButton', () => ({
  LogoutButton: () => <button type="button">logout</button>,
}))

import { AccountTab } from './AccountTab'

describe('AccountTab', () => {
  beforeEach(() => {
    mockChangeUsername.mockReset()
    mockChangePassword.mockReset()
    mockPush.mockReset()
    mockNavigate.mockReset()
    mockLogout.mockReset()
    mockLogout.mockResolvedValue(undefined)
  })

  it('shows the current username', () => {
    render(<AccountTab />)
    expect(screen.getByDisplayValue('admin')).toBeInTheDocument()
  })

  it('disables the change username button until both fields are filled', () => {
    render(<AccountTab />)
    const button = screen.getByRole('button', { name: /accountTab.changeUsernameButton/ })
    expect(button).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/accountTab.newUsernameLabel/), {
      target: { value: 'newname' },
    })
    expect(button).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/accountTab.usernameCurrentPasswordLabel/), {
      target: { value: 'secret123' },
    })
    expect(button).not.toBeDisabled()
  })

  it('submits a username change and calls the mutation', () => {
    render(<AccountTab />)
    fireEvent.change(screen.getByLabelText(/accountTab.newUsernameLabel/), {
      target: { value: 'newname' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.usernameCurrentPasswordLabel/), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByRole('button', { name: /accountTab.changeUsernameButton/ }))

    expect(mockChangeUsername).toHaveBeenCalledWith(
      { username: 'newname', currentPassword: 'secret123' },
      expect.any(Object),
    )
  })

  it('shows a success toast and resets the password field on username change success', () => {
    mockChangeUsername.mockImplementation((_vars: unknown, cbs: { onSuccess: () => void }) => {
      cbs.onSuccess()
    })
    render(<AccountTab />)
    const currentPassword = screen.getByLabelText(
      /accountTab.usernameCurrentPasswordLabel/,
    ) as HTMLInputElement
    fireEvent.change(screen.getByLabelText(/accountTab.newUsernameLabel/), {
      target: { value: 'newname' },
    })
    fireEvent.change(currentPassword, { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: /accountTab.changeUsernameButton/ }))

    expect(mockPush).toHaveBeenCalledWith('accountTab.usernameChangeSuccess', 'success')
    expect(currentPassword.value).toBe('')
  })

  it('shows an error toast when username change fails', () => {
    mockChangeUsername.mockImplementation((_vars: unknown, cbs: { onError: () => void }) => {
      cbs.onError()
    })
    render(<AccountTab />)
    fireEvent.change(screen.getByLabelText(/accountTab.newUsernameLabel/), {
      target: { value: 'newname' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.usernameCurrentPasswordLabel/), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByRole('button', { name: /accountTab.changeUsernameButton/ }))

    expect(mockPush).toHaveBeenCalledWith('accountTab.changeError', 'error')
  })

  it('disables the change password button until all fields are valid', () => {
    render(<AccountTab />)
    const button = screen.getByRole('button', { name: /accountTab.changePasswordButton/ })
    expect(button).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/accountTab.passwordCurrentPasswordLabel/), {
      target: { value: 'oldsecret' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.newPasswordLabel/), {
      target: { value: 'newsecret1' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.confirmPasswordLabel/), {
      target: { value: 'newsecret1' },
    })
    expect(button).not.toBeDisabled()
  })

  it('keeps the change password button disabled when passwords do not match', () => {
    render(<AccountTab />)
    fireEvent.change(screen.getByLabelText(/accountTab.passwordCurrentPasswordLabel/), {
      target: { value: 'oldsecret' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.newPasswordLabel/), {
      target: { value: 'newsecret1' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.confirmPasswordLabel/), {
      target: { value: 'different1' },
    })
    expect(screen.getByRole('button', { name: /accountTab.changePasswordButton/ })).toBeDisabled()
  })

  it('submits a password change and shows a success toast on success', () => {
    mockChangePassword.mockImplementation((_vars: unknown, cbs: { onSuccess: () => void }) => {
      cbs.onSuccess()
    })
    render(<AccountTab />)
    fireEvent.change(screen.getByLabelText(/accountTab.passwordCurrentPasswordLabel/), {
      target: { value: 'oldsecret' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.newPasswordLabel/), {
      target: { value: 'newsecret1' },
    })
    fireEvent.change(screen.getByLabelText(/accountTab.confirmPasswordLabel/), {
      target: { value: 'newsecret1' },
    })
    fireEvent.click(screen.getByRole('button', { name: /accountTab.changePasswordButton/ }))

    expect(mockChangePassword).toHaveBeenCalledWith(
      {
        currentPassword: 'oldsecret',
        newPassword: 'newsecret1',
        confirmPassword: 'newsecret1',
      },
      expect.any(Object),
    )
    expect(mockPush).toHaveBeenCalledWith('accountTab.passwordChangeSuccess', 'success')
  })
})
