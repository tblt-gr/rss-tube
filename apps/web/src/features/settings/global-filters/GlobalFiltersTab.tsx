import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import {
  useDeleteGlobalFilter,
  useGlobalFilters,
  useUpdateGlobalFilter,
} from '@/api/global-filters'
import { useToastStore } from '@/stores/toast-store'
import { Button } from '@/components/ui/button/Button'
import { Card } from '@/components/ui/card/Card'
import { Chip } from '@/components/ui/chip/Chip'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { DeleteFilterDialog } from '@/features/settings/components/DeleteFilterDialog'
import { FilterRowActions } from '@/features/settings/components/FilterRowActions'
import { GlobalFilterForm } from '@/features/settings/global-filters/GlobalFilterForm'
import { GlobalFiltersSkeleton } from '@/components/skeleton/settings/GlobalFiltersSkeleton'
import styles from './GlobalFiltersTab.module.css'

export function GlobalFiltersTab() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: filters = [], isLoading } = useGlobalFilters()
  const { mutate: deleteFilter, isPending: isDeletingFilter } = useDeleteGlobalFilter()
  const { mutate: updateFilter, isPending: isTogglingFilter } = useUpdateGlobalFilter()

  const [addingFilter, setAddingFilter] = useState(false)
  const [editingFilter, setEditingFilter] = useState<GlobalFilter | null>(null)
  const [deletingFilter, setDeletingFilter] = useState<GlobalFilter | null>(null)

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

  const handleToggle = (filter: GlobalFilter) => {
    updateFilter(
      { id: filter.id, dto: { isEnabled: !filter.isEnabled } },
      {
        onSuccess: () => push(t(filter.isEnabled ? 'toast.filterDisabled' : 'toast.filterEnabled')),
        onError: () => push(t('common.error'), 'error'),
      },
    )
  }

  const fieldLabel = (field: GlobalFilter['field']) =>
    field === 'TITLE' ? t('globalFiltersTab.fieldTitle') : t('globalFiltersTab.fieldDescription')

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <p className={styles.hint}>{t('globalFiltersTab.hint')}</p>
        <Button
          icon="add-circle"
          aria-label={t('globalFiltersTab.addFilter')}
          className={styles.addButton}
          onClick={() => setAddingFilter(true)}
          disabled={addingFilter || !!editingFilter}
        >
          <span className={styles.addButtonLabel}>{t('globalFiltersTab.addFilter')}</span>
        </Button>
      </div>

      {isLoading ? (
        <GlobalFiltersSkeleton />
      ) : filters.length === 0 ? (
        <p className={styles.emptyState}>{t('globalFiltersTab.emptyState')}</p>
      ) : (
        <ul className={styles.filterList} role="list">
          {filters.map((filter) => (
            <Card as="li" key={filter.id} className={styles.filterRow}>
              <div className={styles.filterRowHeader}>
                <span
                  className={[styles.filterMeta, filter.isEnabled ? '' : styles.filterMetaDisabled]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {fieldLabel(filter.field)}
                  {!filter.isEnabled && (
                    <>
                      {' — '}
                      <span>{t('globalFiltersTab.disabledStatus')}</span>
                    </>
                  )}
                </span>
                <div className={styles.filterActions}>
                  <FilterRowActions
                    isEnabled={filter.isEnabled}
                    isToggling={isTogglingFilter}
                    onToggle={() => handleToggle(filter)}
                    enableLabel={t('globalFiltersTab.enableFilter')}
                    disableLabel={t('globalFiltersTab.disableFilter')}
                    onEdit={() => setEditingFilter(filter)}
                    onDelete={() => setDeletingFilter(filter)}
                    editLabel={t('globalFiltersTab.editFilter')}
                    deleteLabel={t('globalFiltersTab.deleteFilter')}
                    menuLabel={t('globalFiltersTab.actionsMenuLabel')}
                  />
                </div>
              </div>
              <div className={styles.expressionList}>
                {filter.expressions.map((expr) => (
                  <Chip key={expr} muted={!filter.isEnabled}>
                    {expr}
                  </Chip>
                ))}
              </div>
            </Card>
          ))}
        </ul>
      )}

      {addingFilter && (
        <Dialog title={t('globalFiltersTab.addFilter')} onClose={() => setAddingFilter(false)}>
          <GlobalFilterForm
            onDone={() => setAddingFilter(false)}
            onCancel={() => setAddingFilter(false)}
          />
        </Dialog>
      )}

      {editingFilter && (
        <Dialog title={t('globalFiltersTab.editFilter')} onClose={() => setEditingFilter(null)}>
          <GlobalFilterForm
            filter={editingFilter}
            onDone={() => setEditingFilter(null)}
            onCancel={() => setEditingFilter(null)}
          />
        </Dialog>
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
