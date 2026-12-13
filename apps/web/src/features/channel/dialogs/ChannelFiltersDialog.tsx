import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema.ts'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema.ts'
import {
  useChannelFilters,
  useDeleteChannelFilter,
  useUpdateChannelFilter,
} from '@/api/channel-filters.ts'
import { useToastStore } from '@/stores/toast-store.ts'
import { DeleteFilterDialog } from '@/features/settings/components/DeleteFilterDialog.tsx'
import { FilterRowActions } from '@/features/settings/components/FilterRowActions.tsx'
import { Dialog } from '@/components/ui/dialog/Dialog.tsx'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { Button } from '@/components/ui/button/Button'
import { Chip } from '@/components/ui/chip/Chip'
import { ChannelFilterForm } from '@/features/channel/dialogs/ChannelFilterForm.tsx'
import styles from './ChannelFiltersDialog.module.css'

interface ChannelFiltersDialogProps {
  channel: Channel
  onClose: () => void
}

export function ChannelFiltersDialog({ channel, onClose }: ChannelFiltersDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: filters = [], isLoading } = useChannelFilters(channel.id)
  const { mutate: deleteFilter, isPending: isDeletingFilter } = useDeleteChannelFilter(channel.id)
  const { mutate: updateFilter, isPending: isTogglingFilter } = useUpdateChannelFilter(channel.id)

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

  const handleToggle = (filter: ChannelFilter) => {
    updateFilter(
      { filterId: filter.id, dto: { isEnabled: !filter.isEnabled } },
      {
        onSuccess: () => push(t(filter.isEnabled ? 'toast.filterDisabled' : 'toast.filterEnabled')),
        onError: () => push(t('common.error'), 'error'),
      },
    )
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
    <>
      <Dialog
        title={
          <span className={styles.dialogTitle}>
            <ChannelAvatar
              name={channel.name}
              avatarUrl={channel.avatarUrl}
              className={styles.titleAvatar}
            />
            {t('channelFiltersDialog.title', { name: channel.name })}
          </span>
        }
        ariaLabel={t('channelFiltersDialog.title', { name: channel.name })}
        onClose={onClose}
        disableEscapeWhenPending={true}
        dialogClassName={styles.wideDialog}
      >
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
                      <span
                        className={[
                          styles.filterMeta,
                          filter.isEnabled ? '' : styles.filterMetaDisabled,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {fieldLabel(filter.field)} — {modeLabel(filter.mode)}
                        {!filter.isEnabled && (
                          <>
                            {' — '}
                            <span>{t('channelFiltersDialog.disabledStatus')}</span>
                          </>
                        )}
                      </span>
                      <div className={styles.filterActions}>
                        <FilterRowActions
                          isEnabled={filter.isEnabled}
                          isToggling={isTogglingFilter}
                          onToggle={() => handleToggle(filter)}
                          enableLabel={t('channelFiltersDialog.enableFilter')}
                          disableLabel={t('channelFiltersDialog.disableFilter')}
                          onEdit={() => setEditingFilter(filter)}
                          onDelete={() => setDeletingFilter(filter)}
                          editLabel={t('channelFiltersDialog.editFilter')}
                          deleteLabel={t('channelFiltersDialog.deleteFilter')}
                          menuLabel={t('channelFiltersDialog.actionsMenuLabel')}
                        />
                      </div>
                    </div>
                    <div className={styles.expressionList}>
                      {filter.expressions.map((expr) => (
                        <Chip key={expr} noHover muted={!filter.isEnabled} className={styles.chip}>
                          {expr}
                        </Chip>
                      ))}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        {addingFilter ? (
          <div className={styles.inlineForm}>
            <ChannelFilterForm
              channelId={channel.id}
              onDone={() => setAddingFilter(false)}
              onCancel={() => setAddingFilter(false)}
            />
          </div>
        ) : (
          <div className={styles.addFilterRow}>
            <Button icon="add-circle" onClick={() => setAddingFilter(true)}>
              {t('channelFiltersDialog.addFilter')}
            </Button>
          </div>
        )}
      </Dialog>

      {deletingFilter && (
        <DeleteFilterDialog
          scope="channel"
          isPending={isDeletingFilter}
          onClose={() => setDeletingFilter(null)}
          onConfirm={handleDelete}
        />
      )}
    </>
  )
}
