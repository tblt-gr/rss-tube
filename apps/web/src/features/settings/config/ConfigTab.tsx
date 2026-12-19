import { CleanupSettings } from '@/features/settings/config/CleanupSettings'
import { DataSettings } from '@/features/settings/config/DataSettings'
import { FeedSettings } from '@/features/settings/config/FeedSettings'
import { InterfaceSettings } from '@/features/settings/config/InterfaceSettings'
import { useSettingsForm } from '@/features/settings/config/use-settings-form'
import styles from './ConfigTab.module.css'

export function ConfigTab() {
  const settingsForm = useSettingsForm()

  return (
    <div className={styles.container}>
      <FeedSettings
        settings={settingsForm.settings}
        form={settingsForm.feedForm}
        errors={settingsForm.feedErrors}
        isSaving={settingsForm.isFeedSaving}
        onRefreshIntervalChange={settingsForm.handleRefreshIntervalChange}
        onFeedPeriodChange={settingsForm.handleFeedPeriodChange}
        onToggle={settingsForm.handleFeedToggle}
      />
      <InterfaceSettings
        form={settingsForm.interfaceForm}
        errors={settingsForm.interfaceErrors}
        isSaving={settingsForm.isInterfaceSaving}
        onFeedColumnsChange={settingsForm.handleFeedColumnsChange}
        onPlaybackSpeedChange={settingsForm.handlePlaybackSpeedChange}
        onThemePaletteChange={settingsForm.handleThemePaletteChange}
        onAccentColorChange={settingsForm.handleAccentColorChange}
      />
      <DataSettings onSettingsInvalidated={settingsForm.resetSettingsState} />
      <CleanupSettings onSettingsInvalidated={settingsForm.resetSettingsState} />
    </div>
  )
}
