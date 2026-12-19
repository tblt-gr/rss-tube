import { useTranslation } from 'react-i18next'
import { THEME_PALETTES, type ThemePalette } from '@shared/schemas/settings.schema'
import { Icon } from '@/components/ui/icon/Icon'
import { useThemeStore } from '@/stores/theme-store'
import { AccentColorField } from './AccentColorField'
import { ThemePreview } from './ThemePreview'
import styles from './ThemePicker.module.css'

interface ThemePickerProps {
  onPaletteChange: (palette: ThemePalette) => void
  onAccentColorChange: (color: string | null) => void
}

export function ThemePicker({ onPaletteChange, onAccentColorChange }: ThemePickerProps) {
  const { t } = useTranslation()
  const mode = useThemeStore((state) => state.theme)
  const selected = useThemeStore((state) => state.palette)

  return (
    <>
      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('themePicker.label')}</legend>
        <div className={styles.grid}>
          {THEME_PALETTES.map((palette) => (
            <label key={palette} className={styles.option}>
              <input
                className={styles.input}
                type="radio"
                name="theme-palette"
                value={palette}
                checked={palette === selected}
                onChange={() => onPaletteChange(palette)}
              />
              <span className={styles.frame}>
                <ThemePreview palette={palette} mode={mode} />
              </span>
              <span className={styles.name}>
                {palette === selected && <Icon name="check" aria-hidden width={16} height={16} />}
                {t(`themePicker.palette_${palette}`)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <AccentColorField onChange={onAccentColorChange} />
    </>
  )
}
