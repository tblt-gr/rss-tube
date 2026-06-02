import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings, useUpdateSettings } from '@/api/settings'
import { exportAll, exportSettings, useImportAll, useImportSettings, useResetAll } from '@/api/data'
import { useToastStore } from '@/stores/toast-store'
import { saveLanguage, type SupportedLanguage } from '@/lib/i18n'
import { ThemeToggle } from '@/components/ui/theme-toggle/ThemeToggle'
import { Icon } from '@/components/ui/icon/Icon'
import { UpdateSettingsSchema } from '@shared/schemas/settings.schema'
import { AppDumpSchema } from '@shared/schemas/data.schema'
import styles from './ConfigTab.module.css'

interface FeedFormValues {
  refreshIntervalMinutes: string
  feedPeriodDays: string
  hideNoDescriptionGlobal: boolean
  autoDeleteEnabled: boolean
  hideWatchedGlobal: boolean
  skipShortsOnImport: boolean
}

interface InterfaceFormValues {
  feedColumns: string
  defaultPlaybackSpeed: number
}

interface FeedFormErrors {
  refreshIntervalMinutes?: string
  feedPeriodDays?: string
}

interface InterfaceFormErrors {
  feedColumns?: string
}

export function ConfigTab() {
  const { t, i18n } = useTranslation()
  const { data: settings } = useSettings()
  const { mutate: updateFeedSettings, isPending: isFeedPending } = useUpdateSettings()
  const { mutate: updateInterfaceSettings, isPending: isInterfacePending } = useUpdateSettings()
  const push = useToastStore((s) => s.push)

  const { mutate: importSettings, isPending: isImportingSettings } = useImportSettings()
  const { mutate: importAll, isPending: isImportingAll } = useImportAll()
  const { mutate: resetAll, isPending: isResetting } = useResetAll()
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [isExportingSettings, setIsExportingSettings] = useState(false)
  const [isExportingAll, setIsExportingAll] = useState(false)

  const importSettingsInputRef = useRef<HTMLInputElement>(null)
  const importAllInputRef = useRef<HTMLInputElement>(null)

  const [feedForm, setFeedForm] = useState<FeedFormValues>({
    refreshIntervalMinutes: '15',
    feedPeriodDays: '30',
    hideNoDescriptionGlobal: false,
    autoDeleteEnabled: false,
    hideWatchedGlobal: false,
    skipShortsOnImport: false,
  })

  const [interfaceForm, setInterfaceForm] = useState<InterfaceFormValues>({
    feedColumns: '4',
    defaultPlaybackSpeed: 1.0,
  })

  const [feedErrors, setFeedErrors] = useState<FeedFormErrors>({})
  const [interfaceErrors, setInterfaceErrors] = useState<InterfaceFormErrors>({})

  const hasInitialized = useRef(false)
  useEffect(() => {
    if (settings && !hasInitialized.current) {
      hasInitialized.current = true
      setFeedForm({
        refreshIntervalMinutes: String(settings.refreshIntervalMinutes),
        feedPeriodDays: String(settings.feedPeriodDays),
        hideNoDescriptionGlobal: settings.hideNoDescriptionGlobal,
        autoDeleteEnabled: settings.autoDeleteEnabled,
        hideWatchedGlobal: settings.hideWatchedGlobal,
        skipShortsOnImport: settings.skipShortsOnImport,
      })
      setInterfaceForm({
        feedColumns: String(settings.feedColumns),
        defaultPlaybackSpeed: settings.defaultPlaybackSpeed,
      })
    }
  }, [settings])

  function validateFeed(values: FeedFormValues): FeedFormErrors {
    const errs: FeedFormErrors = {}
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
    return errs
  }

  function validateInterface(values: InterfaceFormValues): InterfaceFormErrors {
    const errs: InterfaceFormErrors = {}
    const feedColumns = parseInt(values.feedColumns, 10)
    if (isNaN(feedColumns) || feedColumns < 1) {
      errs.feedColumns = t('configTab.validationMinFeedColumns')
    } else if (feedColumns > 8) {
      errs.feedColumns = t('configTab.validationMaxFeedColumns')
    }
    return errs
  }

  function handleLanguageChange(lang: SupportedLanguage) {
    i18n.changeLanguage(lang)
    saveLanguage(lang)
  }

  function handleFeedSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validateFeed(feedForm)
    setFeedErrors(errs)
    if (Object.keys(errs).length > 0) return

    updateFeedSettings(
      {
        refreshIntervalMinutes: parseInt(feedForm.refreshIntervalMinutes, 10),
        feedPeriodDays: parseInt(feedForm.feedPeriodDays, 10),
        hideNoDescriptionGlobal: feedForm.hideNoDescriptionGlobal,
        autoDeleteEnabled: feedForm.autoDeleteEnabled,
        hideWatchedGlobal: feedForm.hideWatchedGlobal,
        skipShortsOnImport: feedForm.skipShortsOnImport,
      },
      { onSuccess: () => push(t('toast.settingsSaved')) },
    )
  }

  function handleInterfaceSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validateInterface(interfaceForm)
    setInterfaceErrors(errs)
    if (Object.keys(errs).length > 0) return

    updateInterfaceSettings(
      {
        feedColumns: parseInt(interfaceForm.feedColumns, 10),
        defaultPlaybackSpeed: interfaceForm.defaultPlaybackSpeed,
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
          onSuccess: () => {
            hasInitialized.current = false
            push(t('configTab.importSuccess'))
          },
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
    if (file.size > 50 * 1024 * 1024) {
      console.warn('[importAll] file too large:', file.size)
      push(t('configTab.importError'), 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string)
        const result = AppDumpSchema.safeParse(parsed)
        if (!result.success) {
          console.warn(
            '[importAll] zod validation failed:',
            result.error.issues.slice(0, 20).map((issue) => ({
              path: issue.path.join('.'),
              message: issue.message,
              code: issue.code,
            })),
          )
          push(t('configTab.importError'), 'error')
          return
        }
        importAll(result.data, {
          onSuccess: () => {
            push(t('configTab.importSuccess'))
          },
          onError: (err) => {
            console.error('[importAll] api error:', err)
            push(t('configTab.importError'), 'error')
          },
        })
      } catch (err) {
        console.error('[importAll] parse error:', err)
        push(t('configTab.importError'), 'error')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className={styles.container}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t('configTab.sectionFeed')}</h2>
        <form className={styles.form} onSubmit={handleFeedSubmit} noValidate>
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
                  value={feedForm.refreshIntervalMinutes}
                  onChange={(e) =>
                    setFeedForm((prev) => ({ ...prev, refreshIntervalMinutes: e.target.value }))
                  }
                />
                <span className={styles.unit}>{t('configTab.refreshIntervalUnit')}</span>
              </div>
              {feedErrors.refreshIntervalMinutes && (
                <p className={styles.error} role="alert">
                  {feedErrors.refreshIntervalMinutes}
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
                  value={feedForm.feedPeriodDays}
                  onChange={(e) =>
                    setFeedForm((prev) => ({ ...prev, feedPeriodDays: e.target.value }))
                  }
                />
                <span className={styles.unit}>{t('configTab.feedPeriodUnit')}</span>
              </div>
              {feedErrors.feedPeriodDays && (
                <p className={styles.error} role="alert">
                  {feedErrors.feedPeriodDays}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="hide-no-description">
                <input
                  id="hide-no-description"
                  type="checkbox"
                  checked={feedForm.hideNoDescriptionGlobal}
                  onChange={(e) =>
                    setFeedForm((prev) => ({ ...prev, hideNoDescriptionGlobal: e.target.checked }))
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
                  checked={feedForm.hideWatchedGlobal}
                  onChange={(e) =>
                    setFeedForm((prev) => ({ ...prev, hideWatchedGlobal: e.target.checked }))
                  }
                />
                {t('configTab.hideWatchedLabel')}
              </label>
              <p className={styles.fieldHint}>{t('configTab.hideWatchedHint')}</p>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="skip-shorts-on-import">
                <input
                  id="skip-shorts-on-import"
                  type="checkbox"
                  checked={feedForm.skipShortsOnImport}
                  onChange={(e) =>
                    setFeedForm((prev) => ({ ...prev, skipShortsOnImport: e.target.checked }))
                  }
                />
                {t('configTab.skipShortsOnImportLabel')}
              </label>
              <p className={styles.fieldHint}>{t('configTab.skipShortsOnImportHint')}</p>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="auto-delete-enabled">
                <input
                  id="auto-delete-enabled"
                  type="checkbox"
                  checked={feedForm.autoDeleteEnabled}
                  onChange={(e) =>
                    setFeedForm((prev) => ({ ...prev, autoDeleteEnabled: e.target.checked }))
                  }
                />
                {t('configTab.autoDeleteLabel')}
              </label>
              <p className={styles.fieldHint}>{t('configTab.autoDeleteHint')}</p>
            </div>
          </div>
          <div className={styles.actions}>
            <button type="submit" className={styles.submitButton} disabled={isFeedPending}>
              {isFeedPending ? t('configTab.saving') : t('configTab.saveButton')}
            </button>
          </div>
        </form>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t('configTab.sectionInterface')}</h2>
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
        <form className={styles.form} onSubmit={handleInterfaceSubmit} noValidate>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="feed-columns">
                {t('configTab.feedColumnsLabel')}
              </label>
              <div className={styles.inputRow}>
                <input
                  id="feed-columns"
                  className={styles.input}
                  type="number"
                  min={1}
                  max={8}
                  value={interfaceForm.feedColumns}
                  onChange={(e) =>
                    setInterfaceForm((prev) => ({ ...prev, feedColumns: e.target.value }))
                  }
                />
                <span className={styles.unit}>{t('configTab.feedColumnsUnit')}</span>
              </div>
              {interfaceErrors.feedColumns && (
                <p className={styles.error} role="alert">
                  {interfaceErrors.feedColumns}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="playback-speed">
                {t('configTab.playbackSpeedLabel')}
                <span className={styles.speedValue}>{interfaceForm.defaultPlaybackSpeed}x</span>
              </label>
              <input
                id="playback-speed"
                className={styles.slider}
                type="range"
                min={0.25}
                max={2}
                step={0.25}
                value={interfaceForm.defaultPlaybackSpeed}
                onChange={(e) =>
                  setInterfaceForm((prev) => ({
                    ...prev,
                    defaultPlaybackSpeed: parseFloat(e.target.value),
                  }))
                }
              />
            </div>
          </div>
          <div className={styles.actions}>
            <button type="submit" className={styles.submitButton} disabled={isInterfacePending}>
              {isInterfacePending ? t('configTab.saving') : t('configTab.saveButton')}
            </button>
          </div>
        </form>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t('configTab.sectionData')}</h2>
        <div className={styles.dataGrid}>
          <button
            type="button"
            className={styles.dataButton}
            onClick={handleExportSettings}
            disabled={isExportingSettings}
          >
            <Icon name="settings" aria-hidden="true" width={16} height={16} spinning={isExportingSettings} />
            {t('configTab.exportSettingsButton')}
          </button>
          <button
            type="button"
            className={styles.dataButton}
            onClick={handleExportAll}
            disabled={isExportingAll}
          >
            <Icon name="database" aria-hidden="true" width={16} height={16} spinning={isExportingAll} />
            {t('configTab.exportAllButton')}
          </button>
          <button
            type="button"
            className={styles.dataButton}
            onClick={() => importSettingsInputRef.current?.click()}
            disabled={isImportingSettings}
          >
            <Icon name="settings" aria-hidden="true" width={16} height={16} spinning={isImportingSettings} />
            {t('configTab.importSettingsButton')}
          </button>
          <div>
            <button
              type="button"
              className={styles.dataButton}
              onClick={() => importAllInputRef.current?.click()}
              disabled={isImportingAll}
            >
              <Icon name="database" aria-hidden="true" width={16} height={16} spinning={isImportingAll} />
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

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t('configTab.sectionDangerZone')}</h2>
        <div className={styles.dangerZone}>
          {!showResetConfirm ? (
            <button
              type="button"
              className={styles.dangerButton}
              onClick={() => setShowResetConfirm(true)}
            >
              {t('configTab.resetAllButton')}
            </button>
          ) : (
            <div className={styles.confirmRow}>
              <p className={styles.dangerWarning}>{t('configTab.resetAllWarning')}</p>
              <div className={styles.confirmActions}>
                <button
                  type="button"
                  className={styles.dangerButton}
                  onClick={() => {
                    resetAll(undefined, {
                      onSuccess: () => {
                        hasInitialized.current = false
                        push(t('configTab.resetAllSuccess'))
                        setShowResetConfirm(false)
                      },
                      onError: () => {
                        push(t('configTab.resetAllError'), 'error')
                        setShowResetConfirm(false)
                      },
                    })
                  }}
                  disabled={isResetting}
                >
                  {t('configTab.resetAllConfirm')}
                </button>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setShowResetConfirm(false)}
                  disabled={isResetting}
                >
                  {t('configTab.resetAllCancel')}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
