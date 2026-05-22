import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema'
import { useChannelFilters, useDeleteChannelFilter } from '@/api/channel-filters'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import { DeleteFilterDialog } from '@/features/settings/components/DeleteFilterDialog'
import { ChannelFilterForm } from './ChannelFilterForm'
import styles from './ChannelFiltersDialog.module.css'

interface ChannelFiltersDialogProps {
  channel: Channel
  onClose: () => void
}

export function ChannelFiltersDialog({ channel, onClose }: ChannelFiltersDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const dialogRef = useFocusTrap()
  const { data: filters = [], isLoading } = useChannelFilters(channel.id)
  const { mutate: deleteFilter, isPending: isDeletingFilter } = useDeleteChannelFilter(channel.id)

  const [addingFilter, setAddingFilter] = useState(false)
  const [editingFilter, setEditingFilter] = useState<ChannelFilter | null>(null)
  const [deletingFilter, setDeletingFilter] = useState<ChannelFilter | null>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (deletingFilter) {
        if (!isDeletingFilter) setDeletingFilter(null)
        return
      }
      if (editingFilter) {
        setEditingFilter(null)
        return
      }
      if (addingFilter) {
        setAddingFilter(false)
        return
      }
      onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, deletingFilter, isDeletingFilter, editingFilter, addingFilter])

  const handleDelete = () => {
    if (!deletingFilter) return
    deleteFilter(deletingFilter.id, {
      onSuccess: () => {
        push(t('toast.filterDeleted'))
        setDeletingFilter(null)
      },
      onError: () => push(t('common.error'), 'error'),
    })
  }

  const fieldLabel = (field: ChannelFilter['field']) =>
    field === 'TITLE'
      ? t('channelFiltersDialog.fieldTitle')
      : t('channelFiltersDialog.fieldDescription')

  const modeLabel = (mode: ChannelFilter['mode']) =>
    mode === 'WHITELIST'
      ? t('channelFiltersDialog.modeWhitelist')
      : t('channelFiltersDialog.modeBlacklist')

  return (
    <div className={styles.overlay} onClick={onClose}>
      <dialog
        ref={dialogRef as React.RefObject<HTMLDialogElement>}
        className={styles.dialog}
        aria-modal="true"
        aria-labelledby="channel-filters-title"
        open
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title} id="channel-filters-title">
          {t('channelFiltersDialog.title', { name: channel.name })}
        </div>

        <p className={styles.hint}>{t('channelFiltersDialog.applyOnRefreshHint')}</p>

        {isLoading ? (
          <p className={styles.emptyState}>{t('common.loading')}</p>
        ) : filters.length === 0 && !addingFilter ? (
          <p className={styles.emptyState}>{t('channelFiltersDialog.emptyState')}</p>
        ) : (
          <ul className={styles.filterList} role="list">
            {filters.map((filter) => (
              <li key={filter.id} className={styles.filterRow}>
                {editingFilter?.id === filter.id ? (
                  <ChannelFilterForm
                    channelId={channel.id}
                    filter={filter}
                    onDone={() => setEditingFilter(null)}
                    onCancel={() => setEditingFilter(null)}
                  />
                ) : (
                  <>
                    <div className={styles.filterRowHeader}>
                      <span className={styles.filterMeta}>
                        {fieldLabel(filter.field)} — {modeLabel(filter.mode)}
                      </span>
                      <div className={styles.filterActions}>
                        <button
                          type="button"
                          className={styles.filterActionButton}
                          onClick={() => setEditingFilter(filter)}
                          aria-label={t('channelFiltersDialog.editFilter')}
                        >
                          {t('channelFiltersDialog.editFilter')}
                        </button>
                        <button
                          type="button"
                          className={`${styles.filterActionButton} ${styles.deleteFilterButton}`}
                          onClick={() => setDeletingFilter(filter)}
                          aria-label={t('channelFiltersDialog.deleteFilter')}
                        >
                          {t('channelFiltersDialog.deleteFilter')}
                        </button>
                      </div>
                    </div>
                    <div className={styles.expressionList}>
                      {filter.expressions.map((expr) => (
                        <span key={expr} className={styles.expressionChip}>
                          {expr}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {addingFilter && (
          <div className={styles.addFilterSection}>
            <ChannelFilterForm
              channelId={channel.id}
              onDone={() => setAddingFilter(false)}
              onCancel={() => setAddingFilter(false)}
            />
          </div>
        )}

        {!addingFilter && !editingFilter && (
          <div className={styles.dialogFooter}>
            <button type="button" className={styles.cancelButton} onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className={styles.submitButton}
              onClick={() => setAddingFilter(true)}
            >
              {t('channelFiltersDialog.addFilter')}
            </button>
          </div>
        )}

        {deletingFilter && (
          <DeleteFilterDialog
            scope="channel"
            isPending={isDeletingFilter}
            onClose={() => setDeletingFilter(null)}
            onConfirm={handleDelete}
          />
        )}
      </dialog>
    </div>
  )
}
