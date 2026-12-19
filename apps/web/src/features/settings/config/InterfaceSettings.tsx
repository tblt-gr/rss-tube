import { type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card/Card'
import { Icon } from '@/components/ui/icon/Icon'
import { Input } from '@/components/ui/input/Input'
import { Select } from '@/components/ui/select/Select'
import { ThemePicker } from '@/features/settings/config/theme-picker/ThemePicker'
import { ThemeToggle } from '@/features/settings/config/theme-toggle/ThemeToggle'
import { saveLanguage, type SupportedLanguage } from '@/lib/i18n'
import type { ThemePalette } from '@shared/schemas/settings.schema'
import type {
  InterfaceFormErrors,
  InterfaceFormValues,
} from '@/features/settings/config/config-types'
import styles from './ConfigTab.module.css'

interface InterfaceSettingsProps {
  form: InterfaceFormValues
  errors: InterfaceFormErrors
  isSaving: boolean
  onFeedColumnsChange: (value: string) => void
  onPlaybackSpeedChange: (value: number) => void
  onThemePaletteChange: (palette: ThemePalette) => void
  onAccentColorChange: (color: string | null) => void
}

export function InterfaceSettings({
  form,
  errors,
  isSaving,
  onFeedColumnsChange,
  onPlaybackSpeedChange,
  onThemePaletteChange,
  onAccentColorChange,
}: InterfaceSettingsProps) {
  const { t, i18n } = useTranslation()

  function handleLanguageChange(language: SupportedLanguage) {
    i18n.changeLanguage(language)
    saveLanguage(language)
  }

  return (
    <Card>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>{t('configTab.sectionInterface')}</h2>
        <span className={styles.savingIndicator} aria-live="polite" aria-atomic="true">
          {isSaving && (
            <>
              <Icon name="settings" aria-hidden width={14} height={14} spinning />
              {t('configTab.saving')}
            </>
          )}
        </span>
      </div>
      <div className={styles.fields}>
        <div className={styles.themeField}>
          <label className={styles.label}>{t('themeToggle.label')}</label>
          <ThemeToggle />
        </div>
        <ThemePicker
          onPaletteChange={onThemePaletteChange}
          onAccentColorChange={onAccentColorChange}
        />
        <div className={styles.languageField}>
          <Select
            id="language-select"
            label={t('configTab.languageLabel')}
            value={i18n.resolvedLanguage}
            onChange={(event) => handleLanguageChange(event.target.value as SupportedLanguage)}
            containerClassName={styles.languageSelect}
            bg="var(--bg-primary)"
          >
            <option value="fr">{t('configTab.languageOption_fr')}</option>
            <option value="en">{t('configTab.languageOption_en')}</option>
          </Select>
        </div>

        <div className={styles.field}>
          <div className={styles.inputRow}>
            <Input
              id="feed-columns"
              label={t('configTab.feedColumnsLabel')}
              type="number"
              min={1}
              max={8}
              value={form.feedColumns}
              onChange={(event) => onFeedColumnsChange(event.target.value)}
              bg="var(--bg-primary)"
            />
            <span className={styles.unit}>{t('configTab.feedColumnsUnit')}</span>
          </div>
          {errors.feedColumns && (
            <p className={styles.error} role="alert">
              {errors.feedColumns}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="playback-speed">
            {t('configTab.playbackSpeedLabel')}
            <span className={styles.speedValue}>{form.defaultPlaybackSpeed}x</span>
          </label>
          <input
            id="playback-speed"
            className={styles.slider}
            type="range"
            min={0.25}
            max={2}
            step={0.01}
            value={form.defaultPlaybackSpeed}
            onChange={(event) => onPlaybackSpeedChange(parseFloat(event.target.value))}
            style={
              {
                '--slider-progress': `${((form.defaultPlaybackSpeed - 0.25) / (2 - 0.25)) * 100}%`,
              } as CSSProperties
            }
          />
        </div>
      </div>

      <p className={styles.version}>
        {t('configTab.version', {
          version: __APP_VERSION__,
          year: new Date().getFullYear(),
        })}
      </p>
    </Card>
  )
}
