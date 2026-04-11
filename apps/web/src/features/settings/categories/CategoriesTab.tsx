import { useTranslation } from 'react-i18next'
import styles from './CategoriesTab.module.css'

export function CategoriesTab() {
  const { t } = useTranslation()

  return (
    <div className={styles.container}>
      <p className={styles.placeholder}>{t('categoriesTab.comingSoon')}</p>
    </div>
  )
}
