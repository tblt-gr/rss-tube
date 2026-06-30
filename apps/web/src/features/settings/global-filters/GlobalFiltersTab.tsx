import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { useDeleteGlobalFilter, useGlobalFilters } from '@/api/global-filters'
import { useToastStore } from '@/stores/toast-store'
import { Button } from '@/components/ui/button/Button'
import { Card } from '@/components/ui/card/Card'
import { DeleteFilterDialog } from '@/features/settings/components/DeleteFilterDialog'
import { FilterRowActions } from '@/features/settings/components/FilterRowActions'
import { GlobalFilterForm } from '@/features/settings/global-filters/GlobalFilterForm'
import styles from './GlobalFiltersTab.module.css'

export function GlobalFiltersTab() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: filters = [], isLoading } = useGlobalFilters()
  const { mutate: deleteFilter, isPending: isDeletingFilter } = useDeleteGlobalFilter()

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

  const fieldLabel = (field: GlobalFilter['field']) =>
    field === 'TITLE' ? t('globalFiltersTab.fieldTitle') : t('globalFiltersTab.fieldDescription')

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <p className={styles.hint}>{t('globalFiltersTab.hint')}</p>
        <Button
          icon="add-circle"
          className={styles.addButton}
          onClick={() => setAddingFilter(true)}
          disabled={addingFilter || !!editingFilter}
        >
          {t('globalFiltersTab.addFilter')}
        </Button>
      </div>

      {isLoading ? (
        <p className={styles.emptyState}>{t('common.loading')}</p>
      ) : filters.length === 0 && !addingFilter ? (
        <p className={styles.emptyState}>{t('globalFiltersTab.emptyState')}</p>
      ) : (
        <ul className={styles.filterList} role="list">
          {filters.map((filter) => (
            <Card
              as="li"
              key={filter.id}
              className={styles.filterRow}
              style={{ padding: 'var(--spacing-lg)' }}
            >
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
                      <FilterRowActions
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
                      <span key={expr} className={styles.expressionChip}>
                        {expr}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </Card>
          ))}
          {addingFilter && (
            <Card as="li" className={styles.filterRow} style={{ padding: 'var(--spacing-lg)' }}>
              <GlobalFilterForm
                onDone={() => setAddingFilter(false)}
                onCancel={() => setAddingFilter(false)}
              />
            </Card>
          )}
        </ul>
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
