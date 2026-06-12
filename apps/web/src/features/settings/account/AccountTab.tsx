import { useTranslation } from 'react-i18next'
import { LogoutButton } from '@/features/auth/LogoutButton'
import styles from './AccountTab.module.css'

export function AccountTab() {
  const { t } = useTranslation()

  return (
    <div className={styles.container}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t('accountTab.title')}</h2>
        <div className={styles.accountSection}>
          <LogoutButton />
        </div>
      </section>
    </div>
  )
}
