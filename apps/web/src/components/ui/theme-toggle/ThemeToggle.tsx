import { useTranslation } from 'react-i18next'
import { useThemeStore } from '@/stores/theme-store'
import { Icon } from '../icon/Icon'
import styles from './ThemeToggle.module.css'

export function ThemeToggle() {
  const { t } = useTranslation()
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)

  return (
    <button
      className={styles.button}
      aria-label={t('themeToggle.ariaLabel')}
      aria-pressed={theme === 'light'}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      {theme === 'dark' ? <Icon name="light-mode" aria-hidden /> : <Icon name="dark-mode" aria-hidden />}
    </button>
  )
}
