import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ErrorCode } from '@shared/errors'
import { login } from '@/api/auth'
import { ApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useToastStore } from '@/stores/toast-store'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { Card } from '@/components/ui/card/Card'
import { Logo } from '@/components/ui/logo/Logo'
import styles from './LoginPage.module.css'

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setAccessToken = useAuthStore((s) => s.setAccessToken)
  const push = useToastStore((s) => s.push)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [otpRequired, setOtpRequired] = useState(false)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const otpInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (otpRequired) otpInputRef.current?.focus()
  }, [otpRequired])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      const res = await login({
        username,
        password,
        ...(otpRequired && otp ? { otp: otp.trim() } : {}),
      })
      if (res.recoveryUsed) {
        push(t('loginPage.recoveryUsedNotice'), 'error')
      }
      setAccessToken(res.accessToken)
      navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.code === ErrorCode.OTP_REQUIRED) {
        setOtpRequired(true)
        setError(null)
      } else if (err instanceof ApiError && err.code === ErrorCode.OTP_INVALID) {
        setError(t('loginPage.otpInvalid'))
      } else if (err instanceof ApiError && err.status === 401) {
        setError(t('loginPage.invalidCredentials'))
      } else if (err instanceof ApiError && err.status === 429) {
        setError(t('loginPage.tooManyAttempts'))
      } else {
        setError(t('loginPage.error'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  function toggleRecoveryMode() {
    setRecoveryMode((prev) => !prev)
    setOtp('')
    setError(null)
    otpInputRef.current?.focus()
  }

  return (
    <main className={styles.container}>
      <Logo className={styles.logo} />
      <Card className={styles.card} fill="var(--bg-secondary)">
        <h1 className={styles.title}>{t('loginPage.title')}</h1>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <Input
              id="username"
              label={t('loginPage.usernameLabel')}
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
              disabled={otpRequired}
            />
          </div>
          <div className={styles.field}>
            <Input
              id="password"
              label={t('loginPage.passwordLabel')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              disabled={otpRequired}
            />
          </div>
          {otpRequired && (
            <div className={styles.field}>
              <Input
                id="otp"
                ref={otpInputRef}
                label={recoveryMode ? t('loginPage.recoveryCodeLabel') : t('loginPage.otpLabel')}
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                inputMode={recoveryMode ? 'text' : 'numeric'}
                autoComplete="off"
                required
              />
              <button type="button" className={styles.linkButton} onClick={toggleRecoveryMode}>
                {recoveryMode ? t('loginPage.useTotp') : t('loginPage.useRecoveryCode')}
              </button>
            </div>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className={styles.submitButton} disabled={isLoading} variant="primary">
            {isLoading ? t('common.loading') : t('loginPage.submitButton')}
          </Button>
        </form>
      </Card>
    </main>
  )
}
