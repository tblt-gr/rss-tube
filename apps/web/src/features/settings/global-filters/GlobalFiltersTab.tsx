import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { useDeleteGlobalFilter, useGlobalFilters } from '@/api/global-filters'
import { useToastStore } from '@/stores/toast-store'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { DeleteFilterDialog } from '@/features/settings/components/DeleteFilterDialog'
import { GlobalFilterForm } from './GlobalFilterForm'
import styles from './GlobalFiltersTab.module.css'

export function GlobalFiltersTab() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: filters = [], isLoading } = useGlobalFilters()
  const { mutate: deleteFilter, isPending: isDeletingFilter } = useDeleteGlobalFilter()

  const [addingFilter, setAddingFilter] = useState(false)
  const [editingFilter, setEditingFilter] = useState<GlobalFilter | null>(null)
  const [deletingFilter, setDeletingFilter] = useState<GlobalFilter | null>(null)
  const actionsMenu = useContextMenuState<GlobalFilter>()
  const actionsFilter = actionsMenu.data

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

  const fieldLabel = (field: GlobalFilter['field']) =>
    field === 'TITLE' ? t('globalFiltersTab.fieldTitle') : t('globalFiltersTab.fieldDescription')

  const actionMenuItems = useMemo<ContextMenuEntry[]>(() => {
    if (!actionsFilter) return []
    return [
      {
        icon: <Icon name="edit" aria-hidden />,
        label: t('globalFiltersTab.editFilter'),
        onClick: () => setEditingFilter(actionsFilter),
      },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t('globalFiltersTab.deleteFilter'),
        tone: 'danger',
        onClick: () => setDeletingFilter(actionsFilter),
      },
    ]
  }, [actionsFilter, t])

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <p className={styles.hint}>{t('globalFiltersTab.hint')}</p>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => setAddingFilter(true)}
          disabled={addingFilter || !!editingFilter}
        >
          <Icon name="add-circle" aria-hidden />
          {t('globalFiltersTab.addFilter')}
        </button>
      </div>

      {isLoading ? (
        <p className={styles.emptyState}>{t('common.loading')}</p>
      ) : filters.length === 0 && !addingFilter ? (
        <p className={styles.emptyState}>{t('globalFiltersTab.emptyState')}</p>
      ) : (
        <ul className={styles.filterList} role="list">
          {filters.map((filter) => (
            <li key={filter.id} className={styles.filterRow}>
              {editingFilter?.id === filter.id ? (
                <GlobalFilterForm
                  filter={filter}
                  onDone={() => setEditingFilter(null)}
                  onCancel={() => setEditingFilter(null)}
                />
              ) : (
                <>
                  <div className={styles.filterRowHeader}>
                    <span className={styles.filterMeta}>{fieldLabel(filter.field)}</span>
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
          {addingFilter && (
            <li className={styles.filterRow}>
              <GlobalFilterForm
                onDone={() => setAddingFilter(false)}
                onCancel={() => setAddingFilter(false)}
              />
            </li>
          )}
        </ul>
      )}

      {actionsMenu.anchor && actionsFilter && (
        <ContextMenu
          anchor={actionsMenu.anchor}
          items={actionMenuItems}
          onClose={actionsMenu.close}
          label={t('globalFiltersTab.actionsMenuLabel')}
          placement="bottom-end"
        />
      )}

      {deletingFilter && (
        <DeleteFilterDialog
          scope="global"
          isPending={isDeletingFilter}
          onClose={() => setDeletingFilter(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}
