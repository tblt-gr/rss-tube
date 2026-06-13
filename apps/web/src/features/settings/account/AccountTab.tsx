import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ErrorCode } from '@shared/errors'
import { useChangePassword, useChangeUsername, useMe } from '@/api/auth'
import { ApiError } from '@/lib/api'
import { useToastStore } from '@/stores/toast-store'
import { useAuthStore } from '@/stores/auth-store'
import { LogoutButton } from '@/features/auth/LogoutButton'
import { TwoFactorSection } from './two-factor/TwoFactorSection'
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
          navigate('/login', { replace: true })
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
        <section className={styles.card}>
          <h3 className={styles.subsectionTitle}>{t('accountTab.changeUsernameTitle')}</h3>
          <form className={styles.form} onSubmit={handleUsernameSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="current-username">
                {t('accountTab.currentUsernameLabel')}
              </label>
              <input
                id="current-username"
                type="text"
                className={styles.input}
                value={me?.username ?? ''}
                autoComplete="username"
                disabled
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="new-username">
                {t('accountTab.newUsernameLabel')}
              </label>
              <input
                id="new-username"
                type="text"
                className={styles.input}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="username-current-password">
                {t('accountTab.usernameCurrentPasswordLabel')}
              </label>
              <input
                id="username-current-password"
                type="password"
                className={styles.input}
                value={usernameCurrentPassword}
                onChange={(e) => setUsernameCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <button type="submit" className={styles.submitButton} disabled={usernameSubmitDisabled}>
              {t('accountTab.changeUsernameButton')}
            </button>
          </form>
        </section>

        <section className={styles.card}>
          <h3 className={styles.subsectionTitle}>{t('accountTab.changePasswordTitle')}</h3>
          <form className={styles.form} onSubmit={handlePasswordSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="password-current-password">
                {t('accountTab.passwordCurrentPasswordLabel')}
              </label>
              <input
                id="password-current-password"
                type="password"
                className={styles.input}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="new-password">
                {t('accountTab.newPasswordLabel')}
              </label>
              <input
                id="new-password"
                type="password"
                className={styles.input}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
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
              <label className={styles.label} htmlFor="confirm-password">
                {t('accountTab.confirmPasswordLabel')}
              </label>
              <input
                id="confirm-password"
                type="password"
                className={styles.input}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
              {passwordMismatch && (
                <span className={styles.fieldError} role="alert">
                  {t('accountTab.passwordMismatch')}
                </span>
              )}
            </div>
            <button type="submit" className={styles.submitButton} disabled={passwordSubmitDisabled}>
              {t('accountTab.changePasswordButton')}
            </button>
          </form>
        </section>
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
