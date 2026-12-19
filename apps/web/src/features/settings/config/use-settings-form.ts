import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings, useUpdateSettings } from '@/api/settings'
import { useThemeStore } from '@/stores/theme-store'
import { useToastStore } from '@/stores/toast-store'
import type { Settings, ThemePalette, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import type {
  FeedFormErrors,
  FeedFormValues,
  InterfaceFormErrors,
  InterfaceFormValues,
} from '@/features/settings/config/config-types'

export function useSettingsForm() {
  const { t } = useTranslation()
  const { data: settings } = useSettings()
  const { mutate: saveSettings } = useUpdateSettings()
  const push = useToastStore((state) => state.push)
  const setAppearance = useThemeStore((state) => state.setAppearance)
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
    defaultPlaybackSpeed: 1,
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
  const pendingSavesRef = useRef<Record<string, UpdateSettingsDto>>({})
  const saveSettingsRef = useRef(saveSettings)

  useEffect(() => {
    if (!settings || hasInitialized.current) return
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
  }, [settings])

  useEffect(() => {
    saveSettingsRef.current = saveSettings
  }, [saveSettings])

  useEffect(() => {
    const timers = debounceTimersRef.current
    const pendingSaves = pendingSavesRef.current
    return () => {
      Object.values(timers).forEach(clearTimeout)
      const dto: UpdateSettingsDto = Object.assign({}, ...Object.values(pendingSaves))
      if (Object.keys(dto).length > 0) saveSettingsRef.current(dto)
    }
  }, [])

  const resetSettingsState = useCallback(() => {
    hasInitialized.current = false
    savedSettingsRef.current = undefined
    useThemeStore.getState().allowSettingsSync()
  }, [])

  const revertToSaved = useCallback(() => {
    const saved = savedSettingsRef.current
    if (!saved) return
    setFeedForm({
      refreshIntervalMinutes: String(saved.refreshIntervalMinutes),
      feedPeriodDays: String(saved.feedPeriodDays),
      hideNoDescriptionGlobal: saved.hideNoDescriptionGlobal,
      autoDeleteEnabled: saved.autoDeleteEnabled,
      hideWatchedGlobal: saved.hideWatchedGlobal,
      skipShortsOnImport: saved.skipShortsOnImport,
    })
    setInterfaceForm({
      feedColumns: String(saved.feedColumns),
      defaultPlaybackSpeed: saved.defaultPlaybackSpeed,
    })
    setAppearance({ palette: saved.themePalette, accentColor: saved.accentColor })
    setFeedErrors({})
    setInterfaceErrors({})
  }, [setAppearance])

  const save = useCallback(
    (dto: UpdateSettingsDto, section: 'feed' | 'interface') => {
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
    },
    [push, revertToSaved, saveSettings, t],
  )

  const cancelDebounced = useCallback((field: string) => {
    clearTimeout(debounceTimersRef.current[field])
    delete pendingSavesRef.current[field]
  }, [])

  const saveDebounced = useCallback(
    (field: string, dto: UpdateSettingsDto, section: 'feed' | 'interface') => {
      cancelDebounced(field)
      pendingSavesRef.current[field] = dto
      debounceTimersRef.current[field] = setTimeout(() => {
        delete pendingSavesRef.current[field]
        save(dto, section)
      }, 500)
    },
    [cancelDebounced, save],
  )

  function handleRefreshIntervalChange(value: string) {
    setFeedForm((previous) => ({ ...previous, refreshIntervalMinutes: value }))
    const number = parseInt(value, 10)
    if (isNaN(number) || number < 5) {
      setFeedErrors((previous) => ({
        ...previous,
        refreshIntervalMinutes: t('configTab.validationMinRefresh'),
      }))
      cancelDebounced('refreshIntervalMinutes')
      return
    }
    if (number > 1440) {
      setFeedErrors((previous) => ({
        ...previous,
        refreshIntervalMinutes: t('configTab.validationMaxRefresh'),
      }))
      cancelDebounced('refreshIntervalMinutes')
      return
    }
    setFeedErrors((previous) => ({ ...previous, refreshIntervalMinutes: undefined }))
    saveDebounced('refreshIntervalMinutes', { refreshIntervalMinutes: number }, 'feed')
  }

  function handleFeedPeriodChange(value: string) {
    setFeedForm((previous) => ({ ...previous, feedPeriodDays: value }))
    const number = parseInt(value, 10)
    if (isNaN(number) || number < 1) {
      setFeedErrors((previous) => ({
        ...previous,
        feedPeriodDays: t('configTab.validationMinPeriod'),
      }))
      cancelDebounced('feedPeriodDays')
      return
    }
    if (number > 365) {
      setFeedErrors((previous) => ({
        ...previous,
        feedPeriodDays: t('configTab.validationMaxPeriod'),
      }))
      cancelDebounced('feedPeriodDays')
      return
    }
    setFeedErrors((previous) => ({ ...previous, feedPeriodDays: undefined }))
    saveDebounced('feedPeriodDays', { feedPeriodDays: number }, 'feed')
  }

  function handleFeedColumnsChange(value: string) {
    setInterfaceForm((previous) => ({ ...previous, feedColumns: value }))
    const number = parseInt(value, 10)
    if (isNaN(number) || number < 1) {
      setInterfaceErrors((previous) => ({
        ...previous,
        feedColumns: t('configTab.validationMinFeedColumns'),
      }))
      cancelDebounced('feedColumns')
      return
    }
    if (number > 8) {
      setInterfaceErrors((previous) => ({
        ...previous,
        feedColumns: t('configTab.validationMaxFeedColumns'),
      }))
      cancelDebounced('feedColumns')
      return
    }
    setInterfaceErrors((previous) => ({ ...previous, feedColumns: undefined }))
    saveDebounced('feedColumns', { feedColumns: number }, 'interface')
  }

  function handlePlaybackSpeedChange(value: number) {
    setInterfaceForm((previous) => ({ ...previous, defaultPlaybackSpeed: value }))
    saveDebounced('defaultPlaybackSpeed', { defaultPlaybackSpeed: value }, 'interface')
  }

  function handleThemePaletteChange(themePalette: ThemePalette) {
    setAppearance({ palette: themePalette })
    save({ themePalette }, 'interface')
  }

  function handleAccentColorChange(accentColor: string | null) {
    setAppearance({ accentColor })
    if (accentColor === null) {
      cancelDebounced('accentColor')
      save({ accentColor }, 'interface')
      return
    }
    saveDebounced('accentColor', { accentColor }, 'interface')
  }

  function handleFeedToggle(
    field: keyof Pick<
      FeedFormValues,
      'hideNoDescriptionGlobal' | 'autoDeleteEnabled' | 'hideWatchedGlobal' | 'skipShortsOnImport'
    >,
    checked: boolean,
  ) {
    setFeedForm((previous) => ({ ...previous, [field]: checked }))
    save({ [field]: checked }, 'feed')
  }

  return {
    settings,
    feedForm,
    interfaceForm,
    feedErrors,
    interfaceErrors,
    isFeedSaving,
    isInterfaceSaving,
    handleRefreshIntervalChange,
    handleFeedPeriodChange,
    handleFeedColumnsChange,
    handlePlaybackSpeedChange,
    handleThemePaletteChange,
    handleAccentColorChange,
    handleFeedToggle,
    resetSettingsState,
  }
}
