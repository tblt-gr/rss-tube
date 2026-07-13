import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ErrorCode } from '@shared/errors'
import { useChangePassword, useChangeUsername, useMe } from '@/api/auth'
import { ApiError } from '@/lib/api'
import { AUTH_ROUTES } from '@/lib/constants'
import { useToastStore } from '@/stores/toast-store'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button/Button'
import { Card } from '@/components/ui/card/Card'
import { LogoutButton } from '@/features/auth/LogoutButton'
import { Input } from '@/components/ui/input/Input'
import { TwoFactorSection } from '@/features/settings/account/two-factor/TwoFactorSection'
import styles from './AccountTab.module.css'

export function AccountTab() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const { data: me } = useMe()
  const changeUsername = useChangeUsername()
  const changePassword = useChangePassword()

  const [newUsername, setNewUsername] = useState('')
  const [usernameCurrentPassword, setUsernameCurrentPassword] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const usernameSubmitDisabled =
    newUsername.trim().length === 0 ||
    usernameCurrentPassword.length === 0 ||
    changeUsername.isPending

  const newPasswordTooShort = newPassword.length > 0 && newPassword.length < 8
  const newPasswordTooLong =
    newPassword.length > 0 && new TextEncoder().encode(newPassword).length > 72
  const passwordMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword

  const passwordSubmitDisabled =
    currentPassword.length === 0 ||
    newPassword.length < 8 ||
    newPasswordTooLong ||
    newPassword !== confirmPassword ||
    changePassword.isPending

  function handleUsernameSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (usernameSubmitDisabled) return

    changeUsername.mutate(
      { username: newUsername.trim(), currentPassword: usernameCurrentPassword },
      {
        onSuccess: () => {
          push(t('accountTab.usernameChangeSuccess'), 'success')
          setNewUsername('')
          setUsernameCurrentPassword('')
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === ErrorCode.USERNAME_TAKEN) {
            push(t('accountTab.usernameTaken'), 'error')
          } else {
            push(t('accountTab.changeError'), 'error')
          }
        },
      },
    )
  }

  function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (passwordSubmitDisabled) return

    changePassword.mutate(
      { currentPassword, newPassword, confirmPassword },
      {
        onSuccess: async () => {
          push(t('accountTab.passwordChangeSuccess'), 'success')
          setCurrentPassword('')
          setNewPassword('')
          setConfirmPassword('')
          await logout()
          navigate(AUTH_ROUTES.login, { replace: true })
        },
        onError: () => {
          push(t('accountTab.changeError'), 'error')
        },
      },
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.cardsRow}>
        <Card>
          <h3 className={styles.subsectionTitle}>{t('accountTab.changeUsernameTitle')}</h3>
          <form className={styles.form} onSubmit={handleUsernameSubmit} noValidate>
            <div className={styles.field}>
              <Input
                id="current-username"
                label={t('accountTab.currentUsernameLabel')}
                type="text"
                value={me?.username ?? ''}
                autoComplete="username"
                bg="var(--bg-primary)"
                disabled
              />
            </div>
            <div className={styles.field}>
              <Input
                id="new-username"
                label={t('accountTab.newUsernameLabel')}
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                autoComplete="username"
                bg="var(--bg-primary)"
              />
            </div>
            <div className={styles.field}>
              <Input
                id="username-current-password"
                label={t('accountTab.usernameCurrentPasswordLabel')}
                type="password"
                value={usernameCurrentPassword}
                onChange={(e) => setUsernameCurrentPassword(e.target.value)}
                autoComplete="current-password"
                bg="var(--bg-primary)"
              />
            </div>
            <Button type="submit" disabled={usernameSubmitDisabled} variant="primary">
              {t('accountTab.changeUsernameButton')}
            </Button>
          </form>
        </Card>

        <Card>
          <h3 className={styles.subsectionTitle}>{t('accountTab.changePasswordTitle')}</h3>
          <form className={styles.form} onSubmit={handlePasswordSubmit} noValidate>
            <div className={styles.field}>
              <Input
                id="password-current-password"
                label={t('accountTab.passwordCurrentPasswordLabel')}
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                bg="var(--bg-primary)"
              />
            </div>
            <div className={styles.field}>
              <Input
                id="new-password"
                label={t('accountTab.newPasswordLabel')}
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                bg="var(--bg-primary)"
              />
              {newPasswordTooShort && (
                <span className={styles.fieldError} role="alert">
                  {t('accountTab.passwordTooShort')}
                </span>
              )}
              {newPasswordTooLong && (
                <span className={styles.fieldError} role="alert">
                  {t('accountTab.passwordTooLong')}
                </span>
              )}
            </div>
            <div className={styles.field}>
              <Input
                id="confirm-password"
                label={t('accountTab.confirmPasswordLabel')}
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                bg="var(--bg-primary)"
              />
              {passwordMismatch && (
                <span className={styles.fieldError} role="alert">
                  {t('accountTab.passwordMismatch')}
                </span>
              )}
            </div>
            <Button type="submit" disabled={passwordSubmitDisabled} variant="primary">
              {t('accountTab.changePasswordButton')}
            </Button>
          </form>
        </Card>
      </div>

      <TwoFactorSection />

      <section className={styles.section}>
        <div className={styles.accountSection}>
          <LogoutButton />
        </div>
      </section>
    </div>
  )
}
