import type { ThemePalette } from '@shared/schemas/settings.schema'
import { Logo } from '@/components/ui/logo/Logo'
import type { Theme } from '@/stores/theme-store'
import styles from './ThemePreview.module.css'

const PREVIEW_CARDS = 3

interface ThemePreviewProps {
  palette: ThemePalette
  mode: Theme
}

export function ThemePreview({ palette, mode }: ThemePreviewProps) {
  return (
    <div className={styles.preview} data-palette={palette} data-theme={mode} aria-hidden="true">
      <div className={styles.header}>
        <Logo className={styles.logo} />
        <span className={styles.search} />
      </div>
      <div className={styles.body}>
        <div className={styles.sidebar}>
          <span className={`${styles.navItem} ${styles.navItemActive}`} />
          <span className={styles.navItem} />
          <span className={styles.navItem} />
        </div>
        <div className={styles.content}>
          <div className={styles.toolbar}>
            <span className={`${styles.chip} ${styles.chipActive}`} />
            <span className={styles.chip} />
            <span className={styles.button} />
          </div>
          <div className={styles.grid}>
            {Array.from({ length: PREVIEW_CARDS }, (_, index) => (
              <div key={index} className={styles.card}>
                <span className={styles.thumbnail}>
                  {index === 0 && <span className={styles.progress} />}
                </span>
                <span className={styles.title} />
                <span className={styles.meta} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
