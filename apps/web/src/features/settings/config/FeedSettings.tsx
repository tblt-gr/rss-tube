import { useTranslation } from 'react-i18next'
import { useChannelsMetadataRefresh } from '@/hooks/use-channels-metadata-refresh'
import { useVideosMetadataBackfill } from '@/hooks/use-videos-metadata-backfill'
import { Button } from '@/components/ui/button/Button'
import { Card } from '@/components/ui/card/Card'
import { Icon } from '@/components/ui/icon/Icon'
import { Input } from '@/components/ui/input/Input'
import { Switch } from '@/components/ui/switch/Switch'
import type { Settings } from '@shared/schemas/settings.schema'
import type { FeedFormErrors, FeedFormValues } from '@/features/settings/config/config-types'
import styles from './ConfigTab.module.css'

interface FeedSettingsProps {
  settings?: Settings
  form: FeedFormValues
  errors: FeedFormErrors
  isSaving: boolean
  onRefreshIntervalChange: (value: string) => void
  onFeedPeriodChange: (value: string) => void
  onToggle: (
    field: keyof Pick<
      FeedFormValues,
      'hideNoDescriptionGlobal' | 'autoDeleteEnabled' | 'hideWatchedGlobal' | 'skipShortsOnImport'
    >,
    checked: boolean,
  ) => void
}

export function FeedSettings({
  settings,
  form,
  errors,
  isSaving,
  onRefreshIntervalChange,
  onFeedPeriodChange,
  onToggle,
}: FeedSettingsProps) {
  const { t } = useTranslation()
  const metadata = useChannelsMetadataRefresh()
  const videos = useVideosMetadataBackfill()

  return (
    <Card>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>{t('configTab.sectionFeed')}</h2>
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
        <div className={styles.field}>
          <div className={styles.inputRow}>
            <Input
              id="refresh-interval"
              label={t('configTab.refreshIntervalLabel')}
              type="number"
              min={5}
              max={1440}
              value={form.refreshIntervalMinutes}
              onChange={(event) => onRefreshIntervalChange(event.target.value)}
              bg="var(--bg-primary)"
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
          <div className={styles.inputRow}>
            <Input
              id="feed-period"
              label={t('configTab.feedPeriodLabel')}
              type="number"
              min={1}
              max={365}
              value={form.feedPeriodDays}
              onChange={(event) => onFeedPeriodChange(event.target.value)}
              bg="var(--bg-primary)"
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
          <Switch
            id="hide-no-description"
            label={t('configTab.hideNoDescriptionLabel')}
            checked={form.hideNoDescriptionGlobal}
            onChange={(event) => onToggle('hideNoDescriptionGlobal', event.target.checked)}
          />
        </div>

        <div className={styles.field}>
          <Switch
            id="hide-watched"
            label={t('configTab.hideWatchedLabel')}
            checked={form.hideWatchedGlobal}
            onChange={(event) => onToggle('hideWatchedGlobal', event.target.checked)}
          />
          <p className={styles.fieldHint}>{t('configTab.hideWatchedHint')}</p>
        </div>

        <div className={styles.field}>
          <Switch
            id="skip-shorts-on-import"
            label={t('configTab.skipShortsOnImportLabel')}
            checked={form.skipShortsOnImport}
            onChange={(event) => onToggle('skipShortsOnImport', event.target.checked)}
          />
          <p className={styles.fieldHint}>{t('configTab.skipShortsOnImportHint')}</p>
        </div>

        <div className={styles.field}>
          <Switch
            id="auto-delete-enabled"
            label={t('configTab.autoDeleteLabel')}
            checked={form.autoDeleteEnabled}
            onChange={(event) => onToggle('autoDeleteEnabled', event.target.checked)}
          />
          <p className={styles.fieldHint}>{t('configTab.autoDeleteHint')}</p>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>{t('configTab.refreshChannelsMetadataLabel')}</label>
          <p className={styles.fieldHint}>{t('configTab.refreshChannelsMetadataHint')}</p>
          <div className={styles.inlineAction}>
            {metadata.isRefreshing ? (
              <Button
                variant="accent-red"
                icon="close"
                onClick={metadata.cancel}
                disabled={metadata.isCancelling || metadata.progress.total === 0}
              >
                {metadata.isCancelling
                  ? t('configTab.refreshChannelsMetadataCancelling')
                  : t('configTab.refreshChannelsMetadataCancelButton', {
                      current: metadata.progress.current,
                      total: metadata.progress.total,
                    })}
              </Button>
            ) : (
              <Button variant="secondary-outline" icon="refresh" onClick={metadata.trigger}>
                {t('configTab.refreshChannelsMetadataButton')}
              </Button>
            )}
          </div>
          {metadata.isRefreshing && metadata.progress.name && (
            <p className={styles.fieldHint} aria-live="polite">
              {t('configTab.refreshChannelsMetadataUpdating', {
                name: metadata.progress.name,
              })}
            </p>
          )}
        </div>

        {settings?.googleApiKeyConfigured && (
          <div className={styles.field}>
            <label className={styles.label}>{t('configTab.backfillVideosMetadataLabel')}</label>
            <p className={styles.fieldHint}>{t('configTab.backfillVideosMetadataHint')}</p>
            <div className={styles.inlineAction}>
              {videos.isRefreshing ? (
                <Button
                  variant="accent-red"
                  icon="close"
                  onClick={videos.cancel}
                  disabled={videos.isCancelling || videos.progress.total === 0}
                >
                  {videos.isCancelling
                    ? t('configTab.backfillVideosMetadataCancelling')
                    : t('configTab.backfillVideosMetadataCancelButton', {
                        current: videos.progress.current,
                        total: videos.progress.total,
                      })}
                </Button>
              ) : (
                <Button variant="secondary-outline" icon="refresh" onClick={videos.trigger}>
                  {t('configTab.backfillVideosMetadataButton')}
                </Button>
              )}
            </div>
            {videos.isRefreshing && videos.progress.title && (
              <p className={styles.fieldHint} aria-live="polite">
                {t('configTab.backfillVideosMetadataUpdating', {
                  title: videos.progress.title,
                })}
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
