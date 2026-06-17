import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useSettings, useUpdateSettings } from '@/api/settings'
import {
  exportAll,
  exportSettings,
  importAllStream,
  refreshAppData,
  useImportSettings,
  useResetAll,
} from '@/api/data'
import { useToastStore } from '@/stores/toast-store'
import { saveLanguage, type SupportedLanguage } from '@/lib/i18n'
import { ThemeToggle } from '@/components/ui/theme-toggle/ThemeToggle'
import { Icon } from '@/components/ui/icon/Icon'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { UpdateSettingsSchema } from '@shared/schemas/settings.schema'
import type {
  AppDump,
  ImportDataType,
  ImportOptions,
  ImportSummary,
} from '@shared/schemas/data.schema'
import { AppDumpSchema } from '@shared/schemas/data.schema'
import { ImportOptionsDialog } from './ImportOptionsDialog'
import styles from './ConfigTab.module.css'

const IMPORT_PROCESS_ORDER: ImportDataType[] = [
  'categoriesAndChannels',
  'globalFilters',
  'videos',
  'markers',
  'watchSessionsAndProgress',
  'playlists',
  'settings',
]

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
  const { mutate: saveSettings } = useUpdateSettings()
  const push = useToastStore((s) => s.push)

  const queryClient = useQueryClient()
  const { mutate: importSettings, isPending: isImportingSettings } = useImportSettings()
  const [isImportingAll, setIsImportingAll] = useState(false)
  const [importProgress, setImportProgress] = useState<{
    done: number
    total: number
    label: string
  } | null>(null)
  const { mutate: resetAll, isPending: isResetting } = useResetAll()
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [dialogDump, setDialogDump] = useState<AppDump | null>(null)
  const [isExportingSettings, setIsExportingSettings] = useState(false)
  const [isExportingAll, setIsExportingAll] = useState(false)

  const importSettingsInputRef = useRef<HTMLInputElement>(null)
  const importAllInputRef = useRef<HTMLInputElement>(null)

  const importTypeLabels = useMemo<Record<ImportDataType, string>>(
    () => ({
      categoriesAndChannels: t('importOptionsDialog.typeChannels'),
      globalFilters: t('importOptionsDialog.typeGlobalFilters'),
      playlists: t('importOptionsDialog.typePlaylists'),
      videos: t('importOptionsDialog.typeVideos'),
      markers: t('importOptionsDialog.typeMarkers'),
      watchSessionsAndProgress: t('importOptionsDialog.typeWatchSessions'),
      settings: t('importOptionsDialog.typeSettings'),
    }),
    [t],
  )

  const [feedForm, setFeedForm] = useState<FeedFormValues>({
    refreshIntervalMinutes: '15',
    feedPeriodDays: '30',
    hideNoDescriptionGlobal: false,
    autoDeleteEnabled: false,
    hideWatchedGlobal: false,
    skipShortsOnImport: true,
  })

  const [interfaceForm, setInterfaceForm] = useState<InterfaceFormValues>({
    feedColumns: '4',
    defaultPlaybackSpeed: 1.0,
  })

  const [feedErrors, setFeedErrors] = useState<FeedFormErrors>({})
  const [interfaceErrors, setInterfaceErrors] = useState<InterfaceFormErrors>({})
  const [isFeedSaving, setIsFeedSaving] = useState(false)
  const [isInterfaceSaving, setIsInterfaceSaving] = useState(false)

  const hasInitialized = useRef(false)
  const savedSettingsRef = useRef<Settings | undefined>(undefined)
  const savingCountRef = useRef(0)
  const feedSavingCountRef = useRef(0)
  const interfaceSavingCountRef = useRef(0)
  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  useEffect(() => {
    if (settings && !hasInitialized.current) {
      hasInitialized.current = true
      savedSettingsRef.current = settings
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

  useEffect(() => {
    const timers = debounceTimersRef.current
    return () => {
      Object.values(timers).forEach(clearTimeout)
    }
  }, [])

  function revertToSaved() {
    const s = savedSettingsRef.current
    if (!s) return
    setFeedForm({
      refreshIntervalMinutes: String(s.refreshIntervalMinutes),
      feedPeriodDays: String(s.feedPeriodDays),
      hideNoDescriptionGlobal: s.hideNoDescriptionGlobal,
      autoDeleteEnabled: s.autoDeleteEnabled,
      hideWatchedGlobal: s.hideWatchedGlobal,
      skipShortsOnImport: s.skipShortsOnImport,
    })
    setInterfaceForm({
      feedColumns: String(s.feedColumns),
      defaultPlaybackSpeed: s.defaultPlaybackSpeed,
    })
    setFeedErrors({})
    setInterfaceErrors({})
  }

  function doSave(dto: UpdateSettingsDto, section: 'feed' | 'interface') {
    const sectionCountRef = section === 'feed' ? feedSavingCountRef : interfaceSavingCountRef
    const setSaving = section === 'feed' ? setIsFeedSaving : setIsInterfaceSaving
    savingCountRef.current++
    sectionCountRef.current++
    setSaving(true)
    saveSettings(dto, {
      onSuccess: (newSettings) => {
        savedSettingsRef.current = newSettings
        savingCountRef.current--
        sectionCountRef.current--
        if (sectionCountRef.current === 0) setSaving(false)
      },
      onError: () => {
        savingCountRef.current--
        sectionCountRef.current--
        if (sectionCountRef.current === 0) setSaving(false)
        push(t('configTab.saveError'), 'error')
        if (savingCountRef.current === 0) revertToSaved()
      },
    })
  }

  function saveDebounced(field: string, dto: UpdateSettingsDto, section: 'feed' | 'interface') {
    clearTimeout(debounceTimersRef.current[field])
    debounceTimersRef.current[field] = setTimeout(() => doSave(dto, section), 500)
  }

  function handleRefreshIntervalChange(value: string) {
    setFeedForm((prev) => ({ ...prev, refreshIntervalMinutes: value }))
    const num = parseInt(value, 10)
    if (isNaN(num) || num < 5) {
      setFeedErrors((prev) => ({
        ...prev,
        refreshIntervalMinutes: t('configTab.validationMinRefresh'),
      }))
      clearTimeout(debounceTimersRef.current['refreshIntervalMinutes'])
      return
    }
    if (num > 1440) {
      setFeedErrors((prev) => ({
        ...prev,
        refreshIntervalMinutes: t('configTab.validationMaxRefresh'),
      }))
      clearTimeout(debounceTimersRef.current['refreshIntervalMinutes'])
      return
    }
    setFeedErrors((prev) => ({ ...prev, refreshIntervalMinutes: undefined }))
    saveDebounced('refreshIntervalMinutes', { refreshIntervalMinutes: num }, 'feed')
  }

  function handleFeedPeriodChange(value: string) {
    setFeedForm((prev) => ({ ...prev, feedPeriodDays: value }))
    const num = parseInt(value, 10)
    if (isNaN(num) || num < 1) {
      setFeedErrors((prev) => ({ ...prev, feedPeriodDays: t('configTab.validationMinPeriod') }))
      clearTimeout(debounceTimersRef.current['feedPeriodDays'])
      return
    }
    if (num > 365) {
      setFeedErrors((prev) => ({ ...prev, feedPeriodDays: t('configTab.validationMaxPeriod') }))
      clearTimeout(debounceTimersRef.current['feedPeriodDays'])
      return
    }
    setFeedErrors((prev) => ({ ...prev, feedPeriodDays: undefined }))
    saveDebounced('feedPeriodDays', { feedPeriodDays: num }, 'feed')
  }

  function handleFeedColumnsChange(value: string) {
    setInterfaceForm((prev) => ({ ...prev, feedColumns: value }))
    const num = parseInt(value, 10)
    if (isNaN(num) || num < 1) {
      setInterfaceErrors((prev) => ({
        ...prev,
        feedColumns: t('configTab.validationMinFeedColumns'),
      }))
      clearTimeout(debounceTimersRef.current['feedColumns'])
      return
    }
    if (num > 8) {
      setInterfaceErrors((prev) => ({
        ...prev,
        feedColumns: t('configTab.validationMaxFeedColumns'),
      }))
      clearTimeout(debounceTimersRef.current['feedColumns'])
      return
    }
    setInterfaceErrors((prev) => ({ ...prev, feedColumns: undefined }))
    saveDebounced('feedColumns', { feedColumns: num }, 'interface')
  }

  function handlePlaybackSpeedChange(value: number) {
    setInterfaceForm((prev) => ({ ...prev, defaultPlaybackSpeed: value }))
    saveDebounced('defaultPlaybackSpeed', { defaultPlaybackSpeed: value }, 'interface')
  }

  function handleLanguageChange(lang: SupportedLanguage) {
    i18n.changeLanguage(lang)
    saveLanguage(lang)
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
            savedSettingsRef.current = undefined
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
        setDialogDump(result.data)
      } catch (err) {
        console.error('[importAll] parse error:', err)
        push(t('configTab.importError'), 'error')
      }
    }
    reader.readAsText(file)
  }

  function createEmptySummary(): ImportSummary {
    return {
      categories: { created: 0, skipped: 0 },
      channels: { created: 0, skipped: 0 },
      globalFilters: { created: 0, skipped: 0 },
      playlists: { created: 0, skipped: 0, renamed: 0 },
      videos: { created: 0, skipped: 0 },
      markers: { created: 0, skipped: 0 },
      watchSessions: { created: 0 },
      videoProgress: { upserted: 0 },
      settings: { applied: false },
    }
  }

  function pushTypeToast(type: ImportDataType, summary: ImportSummary) {
    switch (type) {
      case 'categoriesAndChannels': {
        const params = {
          created: summary.channels.created + summary.categories.created,
          skipped: summary.channels.skipped + summary.categories.skipped,
        }
        if (params.created + params.skipped > 0)
          push(t('importOptionsDialog.importSuccessChannels', params))
        break
      }
      case 'globalFilters': {
        const params = {
          created: summary.globalFilters.created,
          skipped: summary.globalFilters.skipped,
        }
        if (params.created + params.skipped > 0)
          push(t('importOptionsDialog.importSuccessGlobalFilters', params))
        break
      }
      case 'videos': {
        const params = { created: summary.videos.created, skipped: summary.videos.skipped }
        if (params.created + params.skipped > 0)
          push(t('importOptionsDialog.importSuccessVideos', params))
        break
      }
      case 'markers': {
        const params = { created: summary.markers.created, skipped: summary.markers.skipped }
        if (params.created + params.skipped > 0)
          push(t('importOptionsDialog.importSuccessMarkers', params))
        break
      }
      case 'watchSessionsAndProgress': {
        const params = {
          created: summary.watchSessions.created,
          upserted: summary.videoProgress.upserted,
        }
        if (params.created + params.upserted > 0)
          push(t('importOptionsDialog.importSuccessWatchSessions', params))
        break
      }
      case 'playlists': {
        const params = {
          created: summary.playlists.created,
          skipped: summary.playlists.skipped,
          renamed: summary.playlists.renamed,
        }
        if (params.created + params.skipped + params.renamed > 0)
          push(t('importOptionsDialog.importSuccessPlaylists', params))
        break
      }
      case 'settings': {
        if (summary.settings.applied) push(t('importOptionsDialog.importSuccessSettings'))
        break
      }
    }
  }

  async function handleImportConfirm(options: ImportOptions) {
    if (!dialogDump) return
    setIsImportingAll(true)
    const ordered = IMPORT_PROCESS_ORDER.filter((tp) => options.types.includes(tp))
    setImportProgress({ done: 0, total: ordered.length, label: importTypeLabels[ordered[0]] ?? '' })
    const acc = createEmptySummary()
    const completed = new Set<ImportDataType>()
    try {
      await importAllStream(dialogDump, options, (type, partial) => {
        Object.assign(acc, partial)
        pushTypeToast(type as ImportDataType, acc)
        completed.add(type as ImportDataType)
        const next = ordered.find((tp) => !completed.has(tp))
        setImportProgress({
          done: completed.size,
          total: ordered.length,
          label: next ? importTypeLabels[next] : '',
        })
      })
      setDialogDump(null)
      refreshAppData(queryClient)
    } catch (err) {
      console.error('[importAll] stream error:', err)
      setDialogDump(null)
      refreshAppData(queryClient)
      push(t('configTab.importError'), 'error')
    } finally {
      setIsImportingAll(false)
      setImportProgress(null)
    }
  }

  return (
    <div className={styles.container}>
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{t('configTab.sectionFeed')}</h2>
          <span className={styles.savingIndicator} aria-live="polite" aria-atomic="true">
            {isFeedSaving && (
              <>
                <Icon name="settings" aria-hidden width={14} height={14} spinning />
                {t('configTab.saving')}
              </>
            )}
          </span>
        </div>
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
                onChange={(e) => handleRefreshIntervalChange(e.target.value)}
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
                onChange={(e) => handleFeedPeriodChange(e.target.value)}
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
                onChange={(e) => {
                  setFeedForm((prev) => ({ ...prev, hideNoDescriptionGlobal: e.target.checked }))
                  doSave({ hideNoDescriptionGlobal: e.target.checked }, 'feed')
                }}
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
                onChange={(e) => {
                  setFeedForm((prev) => ({ ...prev, hideWatchedGlobal: e.target.checked }))
                  doSave({ hideWatchedGlobal: e.target.checked }, 'feed')
                }}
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
                onChange={(e) => {
                  setFeedForm((prev) => ({ ...prev, skipShortsOnImport: e.target.checked }))
                  doSave({ skipShortsOnImport: e.target.checked }, 'feed')
                }}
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
                onChange={(e) => {
                  setFeedForm((prev) => ({ ...prev, autoDeleteEnabled: e.target.checked }))
                  doSave({ autoDeleteEnabled: e.target.checked }, 'feed')
                }}
              />
              {t('configTab.autoDeleteLabel')}
            </label>
            <p className={styles.fieldHint}>{t('configTab.autoDeleteHint')}</p>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{t('configTab.sectionInterface')}</h2>
          <span className={styles.savingIndicator} aria-live="polite" aria-atomic="true">
            {isInterfaceSaving && (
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
                onChange={(e) => handleFeedColumnsChange(e.target.value)}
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
              onChange={(e) => handlePlaybackSpeedChange(parseFloat(e.target.value))}
            />
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{t('configTab.sectionData')}</h2>
        </div>
        <div className={styles.fields}>
          <div className={styles.dataGrid}>
            <button
              type="button"
              className={styles.dataButton}
              onClick={handleExportSettings}
              disabled={isExportingSettings}
            >
              <Icon name="settings" aria-hidden="true" width={16} height={16} />
              {isExportingSettings
                ? t('configTab.exportSettingsLoading')
                : t('configTab.exportSettingsButton')}
            </button>
            <button
              type="button"
              className={styles.dataButton}
              onClick={handleExportAll}
              disabled={isExportingAll}
            >
              <Icon name="database" aria-hidden="true" width={16} height={16} />
              {isExportingAll ? t('configTab.exportAllLoading') : t('configTab.exportAllButton')}
            </button>
            <button
              type="button"
              className={styles.dataButton}
              onClick={() => importSettingsInputRef.current?.click()}
              disabled={isImportingSettings}
            >
              <Icon name="settings" aria-hidden="true" width={16} height={16} />
              {isImportingSettings
                ? t('configTab.importSettingsLoading')
                : t('configTab.importSettingsButton')}
            </button>
              <button
                type="button"
                className={styles.dataButton}
                onClick={() => importAllInputRef.current?.click()}
                disabled={isImportingAll}
              >
                <Icon name="database" aria-hidden="true" width={16} height={16} />
                {isImportingAll ? t('configTab.importAllLoading') : t('configTab.importAllButton')}
              </button>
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
        </div>
      </section>
      {dialogDump && (
        <ImportOptionsDialog
          isPending={isImportingAll}
          progress={importProgress}
          onConfirm={handleImportConfirm}
          onCancel={() => setDialogDump(null)}
        />
      )}

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{t('configTab.sectionDangerZone')}</h2>
        </div>
        <div className={styles.fields}>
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
                          savedSettingsRef.current = undefined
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
        </div>
      </section>
    </div>
  )
}
