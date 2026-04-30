import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings, useUpdateSettings } from '@/api/settings'
import { exportSettings, exportAll, useImportSettings, useImportAll } from '@/api/data'
import { useToastStore } from '@/stores/toast-store'
import { type SupportedLanguage, saveLanguage } from '@/lib/i18n'
import { ThemeToggle } from '@/components/ui/theme-toggle/ThemeToggle'
import { UpdateSettingsSchema } from '@shared/schemas/settings.schema'
import { AppDumpSchema } from '@shared/schemas/data.schema'
import styles from './ConfigTab.module.css'

interface FormValues {
  refreshIntervalMinutes: string
  feedPeriodDays: string
  videosPerPage: string
  defaultPlaybackSpeed: number
  hideNoDescriptionGlobal: boolean
  autoDeleteEnabled: boolean
  hideWatchedGlobal: boolean
  hideShortsGlobal: boolean
  hideLiveGlobal: boolean
}

interface FormErrors {
  refreshIntervalMinutes?: string
  feedPeriodDays?: string
  videosPerPage?: string
}

export function ConfigTab() {
  const { t, i18n } = useTranslation()
  const { data: settings } = useSettings()
  const { mutate: updateSettings, isPending } = useUpdateSettings()
  const push = useToastStore((s) => s.push)

  const { mutate: importSettings, isPending: isImportingSettings } = useImportSettings()
  const { mutate: importAll, isPending: isImportingAll } = useImportAll()
  const [isExportingSettings, setIsExportingSettings] = useState(false)
  const [isExportingAll, setIsExportingAll] = useState(false)

  const importSettingsInputRef = useRef<HTMLInputElement>(null)
  const importAllInputRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<FormValues>({
    refreshIntervalMinutes: '15',
    feedPeriodDays: '30',
    videosPerPage: '30',
    defaultPlaybackSpeed: 1.0,
    hideNoDescriptionGlobal: false,
    autoDeleteEnabled: false,
    hideWatchedGlobal: false,
    hideShortsGlobal: false,
    hideLiveGlobal: false,
  })

  const [errors, setErrors] = useState<FormErrors>({})

  useEffect(() => {
    if (settings) {
      setForm({
        refreshIntervalMinutes: String(settings.refreshIntervalMinutes),
        feedPeriodDays: String(settings.feedPeriodDays),
        videosPerPage: String(settings.videosPerPage),
        defaultPlaybackSpeed: settings.defaultPlaybackSpeed,
        hideNoDescriptionGlobal: settings.hideNoDescriptionGlobal,
        autoDeleteEnabled: settings.autoDeleteEnabled,
        hideWatchedGlobal: settings.hideWatchedGlobal,
        hideShortsGlobal: settings.hideShortsGlobal,
        hideLiveGlobal: settings.hideLiveGlobal,
      })
    }
  }, [settings])

  function validate(values: FormValues): FormErrors {
    const errs: FormErrors = {}
    const refreshInterval = parseInt(values.refreshIntervalMinutes, 10)
    if (isNaN(refreshInterval) || refreshInterval < 5) {
      errs.refreshIntervalMinutes = t('configTab.validationMinRefresh')
    } else if (refreshInterval > 1440) {
      errs.refreshIntervalMinutes = t('configTab.validationMaxRefresh')
    }
    const feedPeriod = parseInt(values.feedPeriodDays, 10)
    if (isNaN(feedPeriod) || feedPeriod < 1) {
      errs.feedPeriodDays = t('configTab.validationMinPeriod')
    } else if (feedPeriod > 365) {
      errs.feedPeriodDays = t('configTab.validationMaxPeriod')
    }
    const videosPerPage = parseInt(values.videosPerPage, 10)
    if (isNaN(videosPerPage) || videosPerPage < 1) {
      errs.videosPerPage = t('configTab.validationMinVideosPerPage')
    } else if (videosPerPage > 200) {
      errs.videosPerPage = t('configTab.validationMaxVideosPerPage')
    }
    return errs
  }

  function handleLanguageChange(lang: SupportedLanguage) {
    i18n.changeLanguage(lang)
    saveLanguage(lang)
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validate(form)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    updateSettings(
      {
        refreshIntervalMinutes: parseInt(form.refreshIntervalMinutes, 10),
        feedPeriodDays: parseInt(form.feedPeriodDays, 10),
        videosPerPage: parseInt(form.videosPerPage, 10),
        defaultPlaybackSpeed: form.defaultPlaybackSpeed,
        hideNoDescriptionGlobal: form.hideNoDescriptionGlobal,
        autoDeleteEnabled: form.autoDeleteEnabled,
        hideWatchedGlobal: form.hideWatchedGlobal,
        hideShortsGlobal: form.hideShortsGlobal,
        hideLiveGlobal: form.hideLiveGlobal,
      },
      { onSuccess: () => push(t('toast.settingsSaved')) },
    )
  }

  function downloadJson(data: unknown, filename: string) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.click()
    URL.revokeObjectURL(url)
  }

  async function handleExportSettings() {
    setIsExportingSettings(true)
    try {
      const data = await exportSettings()
      downloadJson(data, 'rsstube-settings.json')
      push(t('configTab.exportSuccess'))
    } catch {
      push(t('configTab.importError'), 'error')
    } finally {
      setIsExportingSettings(false)
    }
  }

  async function handleExportAll() {
    setIsExportingAll(true)
    try {
      const data = await exportAll()
      const date = new Date().toISOString().slice(0, 10)
      downloadJson(data, `rsstube-export-${date}.json`)
      push(t('configTab.exportSuccess'))
    } catch {
      push(t('configTab.importError'), 'error')
    } finally {
      setIsExportingAll(false)
    }
  }

  function handleImportSettingsFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 10 * 1024 * 1024) {
      push(t('configTab.importError'), 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string)
        const result = UpdateSettingsSchema.safeParse(parsed)
        if (!result.success) {
          push(t('configTab.importError'), 'error')
          return
        }
        importSettings(result.data, {
          onSuccess: () => push(t('configTab.importSuccess')),
          onError: () => push(t('configTab.importError'), 'error'),
        })
      } catch {
        push(t('configTab.importError'), 'error')
      }
    }
    reader.readAsText(file)
  }

  function handleImportAllFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 10 * 1024 * 1024) {
      push(t('configTab.importError'), 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string)
        const result = AppDumpSchema.safeParse(parsed)
        if (!result.success) {
          push(t('configTab.importError'), 'error')
          return
        }
        importAll(result.data, {
          onSuccess: () => push(t('configTab.importSuccess')),
          onError: () => push(t('configTab.importError'), 'error'),
        })
      } catch {
        push(t('configTab.importError'), 'error')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className={styles.container}>
      <section className={styles.section} aria-labelledby="section-interface">
        <h2 id="section-interface" className={styles.sectionTitle}>
          {t('configTab.sectionInterface')}
        </h2>
        <div className={styles.fields}>
          <div className={styles.themeField}>
            <label className={styles.label}>{t('themeToggle.label')}</label>
            <ThemeToggle />
          </div>
          <div className={styles.languageField}>
            <label className={styles.label} htmlFor="language-select">
              {t('configTab.languageLabel')}
            </label>
            <select
              id="language-select"
              className={styles.select}
              value={i18n.resolvedLanguage}
              onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
            >
              <option value="fr">{t('configTab.languageOption_fr')}</option>
              <option value="en">{t('configTab.languageOption_en')}</option>
            </select>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="section-feed">
        <h2 id="section-feed" className={styles.sectionTitle}>
          {t('configTab.sectionFeed')}
        </h2>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="refresh-interval">
                {t('configTab.refreshIntervalLabel')}
              </label>
              <div className={styles.inputRow}>
                <input
                  id="refresh-interval"
                  className={styles.input}
                  type="number"
                  min={5}
                  max={1440}
                  value={form.refreshIntervalMinutes}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, refreshIntervalMinutes: e.target.value }))
                  }
                />
                <span className={styles.unit}>{t('configTab.refreshIntervalUnit')}</span>
              </div>
              {errors.refreshIntervalMinutes && (
                <p className={styles.error} role="alert">
                  {errors.refreshIntervalMinutes}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="feed-period">
                {t('configTab.feedPeriodLabel')}
              </label>
              <div className={styles.inputRow}>
                <input
                  id="feed-period"
                  className={styles.input}
                  type="number"
                  min={1}
                  max={365}
                  value={form.feedPeriodDays}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, feedPeriodDays: e.target.value }))
                  }
                />
                <span className={styles.unit}>{t('configTab.feedPeriodUnit')}</span>
              </div>
              {errors.feedPeriodDays && (
                <p className={styles.error} role="alert">
                  {errors.feedPeriodDays}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="videos-per-page">
                {t('configTab.videosPerPageLabel')}
              </label>
              <div className={styles.inputRow}>
                <input
                  id="videos-per-page"
                  className={styles.input}
                  type="number"
                  min={1}
                  max={200}
                  value={form.videosPerPage}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, videosPerPage: e.target.value }))
                  }
                />
                <span className={styles.unit}>{t('configTab.videosPerPageUnit')}</span>
              </div>
              {errors.videosPerPage && (
                <p className={styles.error} role="alert">
                  {errors.videosPerPage}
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
                step={0.25}
                value={form.defaultPlaybackSpeed}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultPlaybackSpeed: parseFloat(e.target.value),
                  }))
                }
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="hide-no-description">
                <input
                  id="hide-no-description"
                  type="checkbox"
                  checked={form.hideNoDescriptionGlobal}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, hideNoDescriptionGlobal: e.target.checked }))
                  }
                />
                {t('configTab.hideNoDescriptionLabel')}
              </label>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="hide-watched">
                <input
                  id="hide-watched"
                  type="checkbox"
                  checked={form.hideWatchedGlobal}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, hideWatchedGlobal: e.target.checked }))
                  }
                />
                {t('configTab.hideWatchedLabel')}
              </label>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="hide-shorts">
                <input
                  id="hide-shorts"
                  type="checkbox"
                  checked={form.hideShortsGlobal}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, hideShortsGlobal: e.target.checked }))
                  }
                />
                {t('configTab.hideShortsLabel')}
              </label>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="hide-live">
                <input
                  id="hide-live"
                  type="checkbox"
                  checked={form.hideLiveGlobal}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, hideLiveGlobal: e.target.checked }))
                  }
                />
                {t('configTab.hideLiveLabel')}
              </label>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="auto-delete-enabled">
                <input
                  id="auto-delete-enabled"
                  type="checkbox"
                  checked={form.autoDeleteEnabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, autoDeleteEnabled: e.target.checked }))
                  }
                />
                {t('configTab.autoDeleteLabel')}
              </label>
              <p className={styles.fieldHint}>{t('configTab.autoDeleteHint')}</p>
            </div>
          </div>
          <div className={styles.actions}>
            <button type="submit" className={styles.submitButton} disabled={isPending}>
              {isPending ? t('configTab.saving') : t('configTab.saveButton')}
            </button>
          </div>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="section-data">
        <h2 id="section-data" className={styles.sectionTitle}>
          {t('configTab.sectionData')}
        </h2>
        <div className={styles.dataGrid}>
          <button type="button" className={styles.dataButton} onClick={handleExportSettings} disabled={isExportingSettings}>
            {t('configTab.exportSettingsButton')}
          </button>
          <button
            type="button"
            className={styles.dataButton}
            onClick={() => importSettingsInputRef.current?.click()}
            disabled={isImportingSettings}
          >
            {t('configTab.importSettingsButton')}
          </button>
          <button type="button" className={styles.dataButton} onClick={handleExportAll} disabled={isExportingAll}>
            {t('configTab.exportAllButton')}
          </button>
          <div>
            <button
              type="button"
              className={styles.dataButton}
              onClick={() => importAllInputRef.current?.click()}
              disabled={isImportingAll}
            >
              {t('configTab.importAllButton')}
            </button>
            <p className={styles.fieldHint}>{t('configTab.importAllWarning')}</p>
          </div>
        </div>
        <input
          ref={importSettingsInputRef}
          type="file"
          accept=".json"
          aria-hidden="true"
          tabIndex={-1}
          className={styles.hiddenInput}
          onChange={handleImportSettingsFile}
        />
        <input
          ref={importAllInputRef}
          type="file"
          accept=".json"
          aria-hidden="true"
          tabIndex={-1}
          className={styles.hiddenInput}
          onChange={handleImportAllFile}
        />
      </section>
    </div>
  )
}
