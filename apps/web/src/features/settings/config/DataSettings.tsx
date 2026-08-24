import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button/Button'
import { Card } from '@/components/ui/card/Card'
import { ImportOptionsDialog } from '@/features/settings/config/ImportOptionsDialog'
import { useDataTransfer } from '@/features/settings/config/use-data-transfer'
import styles from './ConfigTab.module.css'

interface DataSettingsProps {
  onSettingsInvalidated: () => void
}

export function DataSettings({ onSettingsInvalidated }: DataSettingsProps) {
  const { t } = useTranslation()
  const transfer = useDataTransfer(onSettingsInvalidated)

  return (
    <>
      <Card>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{t('configTab.sectionData')}</h2>
        </div>
        <div className={styles.fields}>
          <div className={styles.dataGrid}>
            <Button
              variant="secondary-outline"
              icon="settings"
              onClick={transfer.handleExportSettings}
              disabled={transfer.isExportingSettings}
            >
              {transfer.isExportingSettings
                ? t('configTab.exportSettingsLoading')
                : t('configTab.exportSettingsButton')}
            </Button>
            <Button
              variant="secondary-outline"
              icon="database"
              onClick={transfer.handleExportAll}
              disabled={transfer.isExportingAll}
            >
              {transfer.isExportingAll
                ? t('configTab.exportAllLoading')
                : t('configTab.exportAllButton')}
            </Button>
            <Button
              variant="secondary-outline"
              icon="settings"
              onClick={() => transfer.importSettingsInputRef.current?.click()}
              disabled={transfer.isImportingSettings}
            >
              {transfer.isImportingSettings
                ? t('configTab.importSettingsLoading')
                : t('configTab.importSettingsButton')}
            </Button>
            <Button
              variant="secondary-outline"
              icon="database"
              onClick={() => transfer.importAllInputRef.current?.click()}
              disabled={transfer.isImportingAll}
            >
              {transfer.isImportingAll
                ? t('configTab.importAllLoading')
                : t('configTab.importAllButton')}
            </Button>
          </div>
          <input
            ref={transfer.importSettingsInputRef}
            type="file"
            accept=".json"
            aria-hidden="true"
            tabIndex={-1}
            className={styles.hiddenInput}
            onChange={transfer.handleImportSettingsFile}
          />
          <input
            ref={transfer.importAllInputRef}
            type="file"
            accept=".json"
            aria-hidden="true"
            tabIndex={-1}
            className={styles.hiddenInput}
            onChange={transfer.handleImportAllFile}
          />
        </div>
      </Card>
      {transfer.dialogDump && (
        <ImportOptionsDialog
          isPending={transfer.isImportingAll}
          progress={transfer.importProgress}
          onConfirm={transfer.handleImportConfirm}
          onCancel={transfer.closeDialog}
        />
      )}
    </>
  )
}
