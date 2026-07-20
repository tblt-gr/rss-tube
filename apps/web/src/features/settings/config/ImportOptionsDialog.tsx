import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { Checkbox } from '@/components/ui/checkbox/Checkbox'
import { Radio } from '@/components/ui/radio/Radio'
import { ProgressBar } from '@/components/ui/progress-bar/ProgressBar'
import type { ImportDataType, ImportOptions } from '@shared/schemas/data.schema'
import styles from './ImportOptionsDialog.module.css'

const DATA_TYPES: ImportDataType[] = [
  'categoriesAndChannels',
  'globalFilters',
  'playlists',
  'videos',
  'markers',
  'watchSessionsAndProgress',
  'settings',
]

const VIDEO_DEPENDENTS = new Set<ImportDataType>([
  'markers',
  'watchSessionsAndProgress',
  'playlists',
])

interface ImportProgress {
  done: number
  total: number
  label: string
}

interface ImportOptionsDialogProps {
  isPending: boolean
  progress: ImportProgress | null
  onConfirm: (options: ImportOptions) => void
  onCancel: () => void
}

export function ImportOptionsDialog({
  isPending,
  progress,
  onConfirm,
  onCancel,
}: ImportOptionsDialogProps) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [selectedTypes, setSelectedTypes] = useState<Set<ImportDataType>>(new Set(DATA_TYPES))
  const [replaceConfirmed, setReplaceConfirmed] = useState(false)

  const allSelected = selectedTypes.size === DATA_TYPES.length

  function toggleType(type: ImportDataType) {
    setSelectedTypes((prev) => {
      const next = new Set(prev)
      if (next.has(type)) {
        next.delete(type)
        if (type === 'videos') {
          VIDEO_DEPENDENTS.forEach((dep) => next.delete(dep))
        }
      } else {
        next.add(type)
        if (VIDEO_DEPENDENTS.has(type)) {
          next.add('videos')
        }
      }
      return next
    })
  }

  function selectAll() {
    setSelectedTypes(new Set(DATA_TYPES))
  }

  function deselectAll() {
    setSelectedTypes(new Set())
  }

  function handleConfirm() {
    onConfirm({ mode, types: Array.from(selectedTypes) })
  }

  const canImport = selectedTypes.size > 0 && (mode === 'merge' || replaceConfirmed) && !isPending

  const typeLabels: Record<ImportDataType, string> = {
    categoriesAndChannels: t('importOptionsDialog.typeChannels'),
    globalFilters: t('importOptionsDialog.typeGlobalFilters'),
    playlists: t('importOptionsDialog.typePlaylists'),
    videos: t('importOptionsDialog.typeVideos'),
    markers: t('importOptionsDialog.typeMarkers'),
    watchSessionsAndProgress: t('importOptionsDialog.typeWatchSessions'),
    settings: t('importOptionsDialog.typeSettings'),
  }

  return (
    <Dialog
      title={t('importOptionsDialog.title')}
      onClose={onCancel}
      disableEscapeWhenPending={isPending}
      disableOverlayClose={isPending}
      buttons={[
        {
          label: t('importOptionsDialog.cancelButton'),
          onClick: onCancel,
          disabled: isPending,
        },
        {
          label: isPending
            ? t('configTab.importAllLoading')
            : t('importOptionsDialog.importButton'),
          onClick: handleConfirm,
          variant: 'primary',
          disabled: !canImport,
        },
      ]}
    >
      <div className={styles.content}>
        {progress && (
          <div className={styles.progress} role="status" aria-live="polite">
            <div className={styles.progressHeader}>
              <span>
                {progress.label
                  ? t('importOptionsDialog.importingType', { type: progress.label })
                  : t('importOptionsDialog.importing')}
              </span>
              <span>
                {progress.done}/{progress.total}
              </span>
            </div>
            <ProgressBar
              value={progress.total > 0 ? (progress.done / progress.total) * 100 : 0}
              className={styles.progressTrack}
              aria-label={t('importOptionsDialog.progressLabel')}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
            />
          </div>
        )}
        <div className={styles.modeSection}>
          <Radio
            name="import-mode"
            value="merge"
            checked={mode === 'merge'}
            onChange={() => {
              setMode('merge')
              setReplaceConfirmed(false)
            }}
            label={t('importOptionsDialog.modeMerge')}
            containerClassName={styles.modeOption}
          />
          <Radio
            name="import-mode"
            value="replace"
            checked={mode === 'replace'}
            onChange={() => setMode('replace')}
            label={t('importOptionsDialog.modeReplace')}
            containerClassName={styles.modeOption}
          />
        </div>

        {mode === 'replace' && (
          <div className={styles.warning} role="alert">
            <p className={styles.warningText}>{t('importOptionsDialog.replaceWarning')}</p>
            <Checkbox
              checked={replaceConfirmed}
              onChange={(e) => setReplaceConfirmed(e.target.checked)}
              label={t('importOptionsDialog.replaceConfirmLabel')}
              containerClassName={styles.confirmLabel}
            />
          </div>
        )}

        {mode === 'replace' && selectedTypes.has('videos') && (
          <div className={styles.warning} role="alert">
            <p className={styles.warningText}>{t('importOptionsDialog.replaceVideosWarning')}</p>
          </div>
        )}

        <div className={styles.typesSection}>
          <div className={styles.helperLinks}>
            <button
              type="button"
              className={styles.helperLink}
              onClick={selectAll}
              disabled={allSelected}
            >
              {t('importOptionsDialog.selectAll')}
            </button>
            <span className={styles.helperSeparator}>·</span>
            <button
              type="button"
              className={styles.helperLink}
              onClick={deselectAll}
              disabled={selectedTypes.size === 0}
            >
              {t('importOptionsDialog.deselectAll')}
            </button>
          </div>
          <ul className={styles.typeList} role="list">
            {DATA_TYPES.map((type) => (
              <li key={type}>
                <Checkbox
                  checked={selectedTypes.has(type)}
                  onChange={() => toggleType(type)}
                  containerClassName={styles.typeLabel}
                  label={
                    <span>
                      {typeLabels[type]}
                      {VIDEO_DEPENDENTS.has(type) && (
                        <span className={styles.typeHint}>
                          {t('importOptionsDialog.requiresVideos')}
                        </span>
                      )}
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Dialog>
  )
}
