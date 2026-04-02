import { useTranslation } from 'react-i18next'
import styles from './ChannelsTab.module.css'

export function ChannelsTab() {
  const { t } = useTranslation()

  return (
    <div className={styles.container}>
      <p className={styles.placeholder}>{t('channelsTab.comingSoon')}</p>
    </div>
  )
}
