import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { setupAccount } from '@/api/auth'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button/Button'
import styles from './SetupPage.module.css'

export function SetupPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setSetupComplete = useAuthStore((s) => s.setSetupComplete)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  function validate(): boolean {
    const errors: Record<string, string> = {}

    if (!username.trim()) {
      errors.username = t('setupPage.usernameRequired')
    }
    if (password.length < 8) {
      errors.password = t('setupPage.passwordTooShort')
    } else if (new TextEncoder().encode(password).length > 72) {
      errors.password = t('setupPage.passwordTooLong')
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = t('setupPage.passwordMismatch')
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!validate()) return

    setIsLoading(true)

    try {
      await setupAccount({ username: username.trim(), password })
      setSetupComplete()
      navigate('/login', { replace: true })
    } catch {
      setError(t('setupPage.error'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>{t('setupPage.title')}</h1>
        <p className={styles.subtitle}>{t('setupPage.subtitle')}</p>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="username">
              {t('setupPage.usernameLabel')}
            </label>
            <input
              id="username"
              type="text"
              className={styles.input}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
            {fieldErrors.username && (
              <span className={styles.fieldError} role="alert">
                {fieldErrors.username}
              </span>
            )}
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="password">
              {t('setupPage.passwordLabel')}
            </label>
            <input
              id="password"
              type="password"
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            {fieldErrors.password && (
              <span className={styles.fieldError} role="alert">
                {fieldErrors.password}
              </span>
            )}
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="confirm-password">
              {t('setupPage.confirmPasswordLabel')}
            </label>
            <input
              id="confirm-password"
              type="password"
              className={styles.input}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            {fieldErrors.confirmPassword && (
              <span className={styles.fieldError} role="alert">
                {fieldErrors.confirmPassword}
              </span>
            )}
          </div>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className={styles.submitButton} disabled={isLoading}>
            {isLoading ? t('common.loading') : t('setupPage.submitButton')}
          </Button>
        </form>
      </div>
    </main>
  )
}
