import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { CategoriesTab } from './CategoriesTab'
import { ChannelsTab } from './ChannelsTab'
import { ConfigTab } from './ConfigTab'
import styles from './SettingsDialog.module.css'

type TabId = 'channels' | 'categories' | 'config'

interface SettingsDialogProps {
  onClose: () => void
}

export function SettingsDialog({ onClose }: SettingsDialogProps) {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState<TabId>('config')
  const titleId = useId()
  const dialogRef = useFocusTrap(true)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const tabs: { id: TabId; label: string }[] = [
    { id: 'channels', label: t('settingsDialog.tabChannels') },
    { id: 'categories', label: t('settingsDialog.tabCategories') },
    { id: 'config', label: t('settingsDialog.tabConfig') },
  ]

  return (
    <div
      className={styles.overlay}
      onClick={onClose}
    >
      <div
        ref={dialogRef as React.Ref<HTMLDivElement>}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {t('settingsDialog.title')}
          </h2>
          <button
            className={styles.closeButton}
            onClick={onClose}
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </div>

        <div
          className={styles.tabBar}
          role="tablist"
          aria-label={t('settingsDialog.title')}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`${styles.tab}${activeTab === tab.id ? ` ${styles.tabActive}` : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" className={styles.tabContent}>
          {activeTab === 'channels' && <ChannelsTab />}
          {activeTab === 'categories' && <CategoriesTab />}
          {activeTab === 'config' && <ConfigTab />}
        </div>
      </div>
    </div>
  )
}
