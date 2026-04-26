import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { useGlobalFilters, useDeleteGlobalFilter } from '@/api/global-filters'
import { useToastStore } from '@/stores/toast-store'
import { Icon } from '@/components/ui/icon/Icon'
import { GlobalFilterForm } from './GlobalFilterForm'
import styles from './GlobalFiltersTab.module.css'

export function GlobalFiltersTab() {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: filters = [], isLoading } = useGlobalFilters()
  const { mutate: deleteFilter } = useDeleteGlobalFilter()

  const [addingFilter, setAddingFilter] = useState(false)
  const [editingFilter, setEditingFilter] = useState<GlobalFilter | null>(null)

  const handleDelete = (filter: GlobalFilter) => {
    deleteFilter(filter.id, {
      onSuccess: () => push(t('toast.filterDeleted')),
      onError: () => push(t('common.error'), 'error'),
    })
  }

  const fieldLabel = (field: GlobalFilter['field']) =>
    field === 'TITLE' ? t('globalFiltersTab.fieldTitle') : t('globalFiltersTab.fieldDescription')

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
                      <button
                        type="button"
                        className={styles.filterActionButton}
                        onClick={() => setEditingFilter(filter)}
                        aria-label={t('globalFiltersTab.editFilter')}
                      >
                        <Icon name="edit" aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={`${styles.filterActionButton} ${styles.deleteFilterButton}`}
                        onClick={() => handleDelete(filter)}
                        aria-label={t('globalFiltersTab.deleteFilter')}
                      >
                        <Icon name="delete" aria-hidden />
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
          <GlobalFilterForm
            onDone={() => setAddingFilter(false)}
            onCancel={() => setAddingFilter(false)}
          />
        </div>
      )}

    </div>
  )
}
