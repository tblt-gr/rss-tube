import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { useCreateGlobalFilter, useUpdateGlobalFilter } from '@/api/global-filters'
import { useToastStore } from '@/stores/toast-store'
import { useFilterExpressions } from '@/hooks/use-filter-expressions'
import { Select } from '@/components/ui/select/Select'
import { Button } from '@/components/ui/button/Button'
import { FilterExpressionsField } from '@/features/settings/components/FilterExpressionsField'
import styles from './GlobalFiltersTab.module.css'

interface GlobalFilterFormProps {
  filter?: GlobalFilter
  onDone: () => void
  onCancel: () => void
}

export function GlobalFilterForm({ filter, onDone, onCancel }: GlobalFilterFormProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)

  const [field, setField] = useState<'TITLE' | 'DESCRIPTION'>(filter?.field ?? 'TITLE')
  const expr = useFilterExpressions(filter?.expressions ?? [])

  const { mutate: createFilter, isPending: isCreating } = useCreateGlobalFilter()
  const { mutate: updateFilter, isPending: isUpdating } = useUpdateGlobalFilter()
  const isPending = isCreating || isUpdating

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const expressions = expr.resolveExpressions()
    if (expressions.length === 0) return

    if (filter) {
      updateFilter(
        { id: filter.id, dto: { field, expressions } },
        {
          onSuccess: () => {
            push(t('toast.filterUpdated'))
            onDone()
          },
          onError: () => push(t('common.error'), 'error'),
        },
      )
    } else {
      createFilter(
        { field, expressions },
        {
          onSuccess: () => {
            push(t('toast.filterCreated'))
            onDone()
          },
          onError: () => push(t('common.error'), 'error'),
        },
      )
    }
  }

  return (
    <form className={styles.filterForm} onSubmit={handleSubmit}>
      <Select
        id={`global-field-${filter?.id ?? 'new'}`}
        label={t('globalFiltersTab.fieldLabel')}
        value={field}
        onChange={(e) => setField(e.target.value as 'TITLE' | 'DESCRIPTION')}
        containerClassName={styles.filterFormField}
        bg="var(--bg-surface)"
      >
        <option value="TITLE">{t('globalFiltersTab.fieldTitle')}</option>
        <option value="DESCRIPTION">{t('globalFiltersTab.fieldDescription')}</option>
      </Select>
      <FilterExpressionsField
        label={t('globalFiltersTab.expressionsLabel')}
        addLabel={t('globalFiltersTab.addExpression')}
        placeholder={t('globalFiltersTab.expressionPlaceholder')}
        removeLabel={(expression) => t('globalFiltersTab.removeExpression', { expr: expression })}
        expressions={expr.expressions}
        expressionInput={expr.expressionInput}
        isAdding={expr.isAdding}
        inputRef={expr.inputRef}
        onInputChange={expr.setExpressionInput}
        onKeyDown={expr.handleKeyDown}
        onBlur={expr.handleBlur}
        onRemove={expr.removeExpression}
        onStartAdding={() => expr.setIsAdding(true)}
      />
      <div className={styles.formActions}>
        <Button
          type="button"
          variant="secondary-outline"
          className={styles.cancelButton}
          onClick={onCancel}
        >
          {t('globalFiltersTab.cancelFilter')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          className={styles.submitButton}
          disabled={!expr.canSubmit || isPending}
        >
          {isPending ? t('globalFiltersTab.saving') : t('globalFiltersTab.saveFilter')}
        </Button>
      </div>
    </form>
  )
}
