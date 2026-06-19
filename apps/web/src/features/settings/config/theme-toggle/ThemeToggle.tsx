import { useTranslation } from 'react-i18next'
import { useThemeStore } from '@/stores/theme-store.ts'
import { Icon } from '@/components/ui/icon/Icon.tsx'
import styles from './ThemeToggle.module.css'

export function ThemeToggle() {
  const { t } = useTranslation()
  const { theme, setTheme } = useThemeStore()

  return (
    <button
      className={styles.button}
      aria-label={t(theme === 'dark' ? 'themeToggle.switchToLight' : 'themeToggle.switchToDark')}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      {theme === 'dark' ? (
        <Icon name="light-mode" aria-hidden />
      ) : (
        <Icon name="dark-mode" aria-hidden />
      )}
    </button>
  )
}
