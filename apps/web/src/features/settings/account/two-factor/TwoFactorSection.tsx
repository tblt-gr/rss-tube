import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'qrcode'
import { ErrorCode } from '@shared/errors'
import {
  useAuthStatus,
  useRegenerateRecoveryCodes,
  useTotpDisable,
  useTotpSetup,
  useTotpVerify,
} from '@/api/auth'
import { ApiError } from '@/lib/api'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { useToastStore } from '@/stores/toast-store'
import styles from './TwoFactorSection.module.css'

type Flow = 'none' | 'enable' | 'disable' | 'regenerate'
type EnableStep = 'confirm' | 'recovery'

export function TwoFactorSection() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: status } = useAuthStatus()
  const totpSetup = useTotpSetup()
  const totpVerify = useTotpVerify()
  const totpDisable = useTotpDisable()
  const regenerate = useRegenerateRecoveryCodes()

  const [flow, setFlow] = useState<Flow>('none')
  const [enableStep, setEnableStep] = useState<EnableStep>('confirm')
  const [otpauthUri, setOtpauthUri] = useState('')
  const [secret, setSecret] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [otp, setOtp] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [codesSaved, setCodesSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const secretLabelId = useId()
  const codesSavedId = useId()

  useEffect(() => {
    if (!otpauthUri) {
      setQrDataUrl('')
      return
    }
    let cancelled = false
    QRCode.toDataURL(otpauthUri, { margin: 1, width: 200 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('')
      })
    return () => {
      cancelled = true
    }
  }, [otpauthUri])

  function resetState() {
    setFlow('none')
    setEnableStep('confirm')
    setOtpauthUri('')
    setSecret('')
    setQrDataUrl('')
    setOtp('')
    setCurrentPassword('')
    setRecoveryCodes([])
    setCodesSaved(false)
    setError(null)
  }

  function startEnable() {
    setError(null)
    totpSetup.mutate(undefined, {
      onSuccess: (res) => {
        setOtpauthUri(res.otpauthUri)
        setSecret(res.secret)
        setEnableStep('confirm')
        setFlow('enable')
      },
      onError: () => push(t('accountTab.twoFactor.genericError'), 'error'),
    })
  }

  function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    totpVerify.mutate(
      { otp: otp.trim() },
      {
        onSuccess: (res) => {
          setRecoveryCodes(res.recoveryCodes)
          setOtp('')
          setEnableStep('recovery')
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === ErrorCode.OTP_INVALID) {
            setError(t('accountTab.twoFactor.otpInvalid'))
          } else {
            setError(t('accountTab.twoFactor.genericError'))
          }
        },
      },
    )
  }

  function handleDisable(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    totpDisable.mutate(
      { currentPassword },
      {
        onSuccess: () => {
          push(t('accountTab.twoFactor.disabledSuccess'), 'success')
          resetState()
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === ErrorCode.INVALID_CREDENTIALS) {
            setError(t('accountTab.twoFactor.wrongPassword'))
          } else {
            setError(t('accountTab.twoFactor.genericError'))
          }
        },
      },
    )
  }

  function handleRegenerate(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    regenerate.mutate(
      { currentPassword },
      {
        onSuccess: (res) => {
          setRecoveryCodes(res.recoveryCodes)
          setCurrentPassword('')
          setCodesSaved(false)
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === ErrorCode.INVALID_CREDENTIALS) {
            setError(t('accountTab.twoFactor.wrongPassword'))
          } else {
            setError(t('accountTab.twoFactor.genericError'))
          }
        },
      },
    )
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'))
      push(t('accountTab.twoFactor.codesCopied'), 'success')
    } catch {
      push(t('accountTab.twoFactor.genericError'), 'error')
    }
  }

  function downloadCodes() {
    const blob = new Blob([recoveryCodes.join('\n')], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'rss-tube-recovery-codes.txt'
    document.body.appendChild(anchor)
    anchor.click()
    setTimeout(() => {
      document.body.removeChild(anchor)
      URL.revokeObjectURL(url)
    }, 100)
  }

  const showingRecoveryCodes =
    (flow === 'enable' && enableStep === 'recovery') ||
    (flow === 'regenerate' && recoveryCodes.length > 0)

  const recoveryCodesView = (
    <div className={styles.dialogBody}>
      <p className={styles.helpText}>{t('accountTab.twoFactor.recoveryCodesHelp')}</p>
      <ul className={styles.codeList}>
        {recoveryCodes.map((code) => (
          <li key={code} className={styles.code}>
            {code}
          </li>
        ))}
      </ul>
      <div className={styles.codeActions}>
        <button type="button" className={styles.secondaryButton} onClick={copyCodes}>
          {t('accountTab.twoFactor.copy')}
        </button>
        <button type="button" className={styles.secondaryButton} onClick={downloadCodes}>
          {t('accountTab.twoFactor.download')}
        </button>
      </div>
      <label className={styles.checkboxRow} htmlFor={codesSavedId}>
        <input
          id={codesSavedId}
          type="checkbox"
          checked={codesSaved}
          onChange={(e) => setCodesSaved(e.target.checked)}
        />
        {t('accountTab.twoFactor.codesSavedConfirm')}
      </label>
    </div>
  )

  return (
    <section className={styles.card}>
      <h3 className={styles.subsectionTitle}>{t('accountTab.twoFactor.title')}</h3>
      <p className={styles.statusText}>
        {status?.totpEnabled
          ? t('accountTab.twoFactor.statusEnabled')
          : t('accountTab.twoFactor.statusDisabled')}
      </p>
      <div className={styles.buttonRow}>
        {status?.totpEnabled ? (
          <>
            <button
              type="button"
              className={styles.dangerButton}
              onClick={() => setFlow('disable')}
            >
              {t('accountTab.twoFactor.disableButton')}
            </button>
            <button
              type="button"
              className={styles.submitButton}
              onClick={() => setFlow('regenerate')}
            >
              {t('accountTab.twoFactor.regenerateButton')}
            </button>
          </>
        ) : (
          <button
            type="button"
            className={styles.submitButton}
            onClick={startEnable}
            disabled={totpSetup.isPending}
          >
            {t('accountTab.twoFactor.enableButton')}
          </button>
        )}
      </div>

      {flow === 'enable' && enableStep === 'confirm' && (
        <Dialog
          title={t('accountTab.twoFactor.enableTitle')}
          onClose={resetState}
          buttons={[
            { label: t('common.cancel'), variant: 'ghost', onClick: resetState },
            {
              label: t('accountTab.twoFactor.confirmButton'),
              variant: 'primary',
              type: 'submit',
              form: 'totp-verify-form',
              disabled: otp.trim().length < 6 || totpVerify.isPending,
            },
          ]}
        >
          <form id="totp-verify-form" className={styles.dialogBody} onSubmit={handleVerify} noValidate>
            <p className={styles.helpText}>{t('accountTab.twoFactor.enableHelp')}</p>
            {qrDataUrl && (
              <img className={styles.qr} src={qrDataUrl} alt={t('accountTab.twoFactor.qrAlt')} />
            )}
            <div className={styles.field} role="group" aria-labelledby={secretLabelId}>
              <span id={secretLabelId} className={styles.label}>
                {t('accountTab.twoFactor.secretLabel')}
              </span>
              <code className={styles.secret}>{secret}</code>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="totp-otp">
                {t('accountTab.twoFactor.otpLabel')}
              </label>
              <input
                id="totp-otp"
                type="text"
                className={styles.input}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                inputMode="numeric"
                autoComplete="off"
                autoFocus
              />
            </div>
            {error && (
              <span className={styles.fieldError} role="alert">
                {error}
              </span>
            )}
          </form>
        </Dialog>
      )}

      {flow === 'enable' && enableStep === 'recovery' && (
        <Dialog
          title={t('accountTab.twoFactor.recoveryCodesTitle')}
          onClose={resetState}
          disableEscapeWhenPending={!codesSaved}
          disableOverlayClose
          buttons={[
            {
              label: t('common.close'),
              variant: 'primary',
              onClick: resetState,
              disabled: !codesSaved,
            },
          ]}
        >
          {recoveryCodesView}
        </Dialog>
      )}

      {flow === 'disable' && (
        <Dialog
          title={t('accountTab.twoFactor.disableTitle')}
          onClose={resetState}
          buttons={[
            { label: t('common.cancel'), variant: 'ghost', onClick: resetState },
            {
              label: t('accountTab.twoFactor.disableButton'),
              variant: 'danger',
              type: 'submit',
              form: 'totp-disable-form',
              disabled: currentPassword.length === 0 || totpDisable.isPending,
            },
          ]}
        >
          <form
            id="totp-disable-form"
            className={styles.dialogBody}
            onSubmit={handleDisable}
            noValidate
          >
            <p className={styles.helpText}>{t('accountTab.twoFactor.disableHelp')}</p>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="totp-disable-password">
                {t('accountTab.twoFactor.currentPasswordLabel')}
              </label>
              <input
                id="totp-disable-password"
                type="password"
                className={styles.input}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                autoFocus
              />
            </div>
            {error && (
              <span className={styles.fieldError} role="alert">
                {error}
              </span>
            )}
          </form>
        </Dialog>
      )}

      {flow === 'regenerate' && !showingRecoveryCodes && (
        <Dialog
          title={t('accountTab.twoFactor.regenerateTitle')}
          onClose={resetState}
          buttons={[
            { label: t('common.cancel'), variant: 'ghost', onClick: resetState },
            {
              label: t('accountTab.twoFactor.regenerateButton'),
              variant: 'primary',
              type: 'submit',
              form: 'totp-regenerate-form',
              disabled: currentPassword.length === 0 || regenerate.isPending,
            },
          ]}
        >
          <form
            id="totp-regenerate-form"
            className={styles.dialogBody}
            onSubmit={handleRegenerate}
            noValidate
          >
            <p className={styles.helpText}>{t('accountTab.twoFactor.regenerateHelp')}</p>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="totp-regenerate-password">
                {t('accountTab.twoFactor.currentPasswordLabel')}
              </label>
              <input
                id="totp-regenerate-password"
                type="password"
                className={styles.input}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                autoFocus
              />
            </div>
            {error && (
              <span className={styles.fieldError} role="alert">
                {error}
              </span>
            )}
          </form>
        </Dialog>
      )}

      {flow === 'regenerate' && showingRecoveryCodes && (
        <Dialog
          title={t('accountTab.twoFactor.recoveryCodesTitle')}
          onClose={resetState}
          disableEscapeWhenPending={!codesSaved}
          disableOverlayClose
          buttons={[
            {
              label: t('common.close'),
              variant: 'primary',
              onClick: resetState,
              disabled: !codesSaved,
            },
          ]}
        >
          {recoveryCodesView}
        </Dialog>
      )}
    </section>
  )
}
