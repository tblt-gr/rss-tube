import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  exportAll,
  exportSettings,
  importAllStream,
  refreshAppData,
  useImportSettings,
} from '@/api/data'
import { downloadJson } from '@/lib/download'
import { useToastStore } from '@/stores/toast-store'
import { UpdateSettingsSchema } from '@shared/schemas/settings.schema'
import {
  AppDumpSchema,
  type AppDump,
  type ImportDataType,
  type ImportOptions,
} from '@shared/schemas/data.schema'
import {
  createEmptyImportSummary,
  pushImportTypeToast,
} from '@/features/settings/config/import-summary'

const IMPORT_PROCESS_ORDER: ImportDataType[] = [
  'categoriesAndChannels',
  'globalFilters',
  'videos',
  'markers',
  'watchSessionsAndProgress',
  'playlists',
  'settings',
]

export function useDataTransfer(onSettingsInvalidated: () => void) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const push = useToastStore((state) => state.push)
  const { mutate: importSettings, isPending: isImportingSettings } = useImportSettings()
  const [isImportingAll, setIsImportingAll] = useState(false)
  const [importProgress, setImportProgress] = useState<{
    done: number
    total: number
    label: string
  } | null>(null)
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

  function handleImportSettingsFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    if (file.size > 10 * 1024 * 1024) {
      push(t('configTab.importError'), 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = (loadEvent) => {
      try {
        const parsed = JSON.parse(loadEvent.target?.result as string)
        const result = UpdateSettingsSchema.safeParse(parsed)
        if (!result.success) {
          push(t('configTab.importError'), 'error')
          return
        }
        importSettings(result.data, {
          onSuccess: () => {
            onSettingsInvalidated()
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

  function handleImportAllFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    if (file.size > 50 * 1024 * 1024) {
      console.warn('[importAll] file too large:', file.size)
      push(t('configTab.importError'), 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = (loadEvent) => {
      try {
        const parsed = JSON.parse(loadEvent.target?.result as string)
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
      } catch (error) {
        console.error('[importAll] parse error:', error)
        push(t('configTab.importError'), 'error')
      }
    }
    reader.readAsText(file)
  }

  async function handleImportConfirm(options: ImportOptions) {
    if (!dialogDump) return
    setIsImportingAll(true)
    const ordered = IMPORT_PROCESS_ORDER.filter((type) => options.types.includes(type))
    setImportProgress({ done: 0, total: ordered.length, label: importTypeLabels[ordered[0]] ?? '' })
    const summary = createEmptyImportSummary()
    const completed = new Set<ImportDataType>()
    try {
      await importAllStream(dialogDump, options, (type, partial) => {
        Object.assign(summary, partial)
        pushImportTypeToast(type as ImportDataType, summary, push, t)
        completed.add(type as ImportDataType)
        const next = ordered.find((orderedType) => !completed.has(orderedType))
        setImportProgress({
          done: completed.size,
          total: ordered.length,
          label: next ? importTypeLabels[next] : '',
        })
      })
      setDialogDump(null)
      refreshAppData(queryClient)
    } catch (error) {
      console.error('[importAll] stream error:', error)
      setDialogDump(null)
      refreshAppData(queryClient)
      push(t('configTab.importError'), 'error')
    } finally {
      setIsImportingAll(false)
      setImportProgress(null)
    }
  }

  return {
    dialogDump,
    importProgress,
    importSettingsInputRef,
    importAllInputRef,
    isExportingSettings,
    isExportingAll,
    isImportingSettings,
    isImportingAll,
    handleExportSettings,
    handleExportAll,
    handleImportSettingsFile,
    handleImportAllFile,
    handleImportConfirm,
    closeDialog: () => setDialogDump(null),
  }
}
