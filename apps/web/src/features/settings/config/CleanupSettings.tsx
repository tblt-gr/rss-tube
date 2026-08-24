import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useResetAll } from '@/api/data'
import { Button } from '@/components/ui/button/Button'
import { Card } from '@/components/ui/card/Card'
import { useToastStore } from '@/stores/toast-store'
import styles from './ConfigTab.module.css'

interface CleanupSettingsProps {
  onSettingsInvalidated: () => void
}

export function CleanupSettings({ onSettingsInvalidated }: CleanupSettingsProps) {
  const { t } = useTranslation()
  const push = useToastStore((state) => state.push)
  const { mutate: resetAll, isPending: isResetting } = useResetAll()
  const [showResetConfirm, setShowResetConfirm] = useState(false)

  function handleReset() {
    resetAll(undefined, {
      onSuccess: () => {
        onSettingsInvalidated()
        push(t('configTab.resetAllSuccess'))
        setShowResetConfirm(false)
      },
      onError: () => {
        push(t('configTab.resetAllError'), 'error')
        setShowResetConfirm(false)
      },
    })
  }

  return (
    <Card>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>{t('configTab.sectionDangerZone')}</h2>
      </div>
      <div className={styles.fields}>
        <div className={styles.dangerZone}>
          {!showResetConfirm ? (
            <Button variant="accent-red" onClick={() => setShowResetConfirm(true)}>
              {t('configTab.resetAllButton')}
            </Button>
          ) : (
            <div className={styles.confirmRow}>
              <p className={styles.dangerWarning}>{t('configTab.resetAllWarning')}</p>
              <div className={styles.confirmActions}>
                <Button variant="accent-red" onClick={handleReset} disabled={isResetting}>
                  {t('configTab.resetAllConfirm')}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setShowResetConfirm(false)}
                  disabled={isResetting}
                >
                  {t('configTab.resetAllCancel')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
