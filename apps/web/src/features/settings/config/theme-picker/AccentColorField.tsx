import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { isHexColor, parseHexInput } from '@/lib/color-contrast'
import { useThemeStore, type Theme } from '@/stores/theme-store'
import styles from './AccentColorField.module.css'

const FALLBACK_COLOR = '#000000'
const MODES: Theme[] = ['dark', 'light']

interface AccentColorFieldProps {
  onChange: (color: string | null) => void
}

function readThemeAccent(): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
  return isHexColor(value) ? value : FALLBACK_COLOR
}

export function AccentColorField({ onChange }: AccentColorFieldProps) {
  const { t } = useTranslation()
  const accentColor = useThemeStore((state) => state.accentColor)
  const customAccent = useThemeStore((state) => state.customAccent)
  const palette = useThemeStore((state) => state.palette)
  const mode = useThemeStore((state) => state.theme)
  const themeAccent = useMemo(
    () => (accentColor ? null : readThemeAccent()),
    [accentColor, palette, mode],
  )

  const displayedColor = accentColor ?? themeAccent ?? FALLBACK_COLOR
  const [hexDraft, setHexDraft] = useState(displayedColor)
  const [syncedColor, setSyncedColor] = useState(displayedColor)
  const [hexTouched, setHexTouched] = useState(false)
  if (displayedColor !== syncedColor) {
    setSyncedColor(displayedColor)
    setHexDraft(displayedColor)
    setHexTouched(false)
  }
  const hexInvalid = hexTouched && parseHexInput(hexDraft) === null

  function handleHexChange(value: string) {
    setHexDraft(value)
    const color = parseHexInput(value)
    if (color && color !== displayedColor) onChange(color)
  }

  const adjustedModes = customAccent
    ? MODES.filter((mode) => customAccent[mode].accent !== customAccent.source)
    : []

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor="accent-color">
        {t('themePicker.accentLabel')}
      </label>
      <div className={styles.row}>
        <input
          id="accent-color"
          className={styles.picker}
          type="color"
          aria-describedby={adjustedModes.length > 0 ? 'accent-color-adjustments' : undefined}
          value={displayedColor}
          onChange={(event) => onChange(event.target.value)}
        />
        <Input
          id="accent-color-hex"
          label={t('themePicker.accentHexLabel')}
          containerClassName={styles.hex}
          value={hexDraft}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => handleHexChange(event.target.value)}
          onBlur={() => setHexTouched(true)}
          errorText={hexInvalid ? t('themePicker.accentHexInvalid') : undefined}
          bg="var(--bg-primary)"
        />
        <span className={styles.status}>
          {t(accentColor ? 'themePicker.accentCustom' : 'themePicker.accentFromTheme')}
        </span>
        {accentColor && (
          <Button type="button" variant="secondary" onClick={() => onChange(null)}>
            {t('themePicker.accentReset')}
          </Button>
        )}
      </div>
      <div id="accent-color-adjustments">
        {customAccent &&
          adjustedModes.map((mode) => (
            <p key={mode} className={styles.adjusted}>
              <span
                className={styles.swatch}
                style={{ background: customAccent[mode].accent }}
                aria-hidden="true"
              />
              {t(
                mode === 'dark'
                  ? 'themePicker.accentAdjustedDark'
                  : 'themePicker.accentAdjustedLight',
                {
                  color: customAccent[mode].accent,
                },
              )}
            </p>
          ))}
      </div>
    </div>
  )
}
