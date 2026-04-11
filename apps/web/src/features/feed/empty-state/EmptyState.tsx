import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/icon/Icon'
import styles from './EmptyState.module.css'

export function EmptyState() {
  const { t } = useTranslation()

  return (
    <div className={styles.container}>
      <Icon name="subscriptions" className={styles.icon} aria-hidden />
      <p className={styles.title}>{t('emptyState.title')}</p>
      <p className={styles.description}>
        {t('emptyState.descriptionLine1')}
        <br />
        {t('emptyState.descriptionLine2')}
      </p>
    </div>
  )
}
