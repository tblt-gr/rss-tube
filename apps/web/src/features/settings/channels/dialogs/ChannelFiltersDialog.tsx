import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema'
import { useChannelFilters, useDeleteChannelFilter } from '@/api/channel-filters'
import { useToastStore } from '@/stores/toast-store'
import { DeleteFilterDialog } from '@/features/settings/components/DeleteFilterDialog'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ChannelFilterForm } from './ChannelFilterForm'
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

  const [addingFilter, setAddingFilter] = useState(false)
  const [editingFilter, setEditingFilter] = useState<ChannelFilter | null>(null)
  const [deletingFilter, setDeletingFilter] = useState<ChannelFilter | null>(null)
  const actionsMenu = useContextMenuState<ChannelFilter>()
  const actionsFilter = actionsMenu.data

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

  const actionMenuItems = useMemo<ContextMenuEntry[]>(() => {
    if (!actionsFilter) return []
    return [
      {
        icon: <Icon name="edit" aria-hidden />,
        label: t('channelFiltersDialog.editFilter'),
        onClick: () => setEditingFilter(actionsFilter),
      },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t('channelFiltersDialog.deleteFilter'),
        tone: 'danger',
        onClick: () => setDeletingFilter(actionsFilter),
      },
    ]
  }, [actionsFilter, t])

  const footerButtons =
    !addingFilter && !editingFilter
      ? [
          { label: t('common.cancel'), onClick: onClose, variant: 'ghost' as const },
          {
            label: t('channelFiltersDialog.addFilter'),
            onClick: () => setAddingFilter(true),
            variant: 'primary' as const,
          },
        ]
      : undefined

  return (
    <>
      <Dialog
        title={t('channelFiltersDialog.title', { name: channel.name })}
        onClose={onClose}
        disableEscapeWhenPending={true}
        dialogClassName={styles.wideDialog}
        buttons={footerButtons}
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
                      <span className={styles.filterMeta}>
                        {fieldLabel(filter.field)} — {modeLabel(filter.mode)}
                      </span>
                      <div className={styles.filterActions}>
                        <IconButton
                          icon="more-vert"
                          label={t('common.moreOptions')}
                          aria-haspopup="menu"
                          aria-expanded={actionsFilter?.id === filter.id}
                          onClick={(e) => actionsMenu.open(e.currentTarget, filter)}
                        />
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

        {actionsMenu.anchor && actionsFilter && (
          <ContextMenu
            anchor={actionsMenu.anchor}
            items={actionMenuItems}
            onClose={actionsMenu.close}
            label={t('channelFiltersDialog.actionsMenuLabel')}
            placement="bottom-end"
          />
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
