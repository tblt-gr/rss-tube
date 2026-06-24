import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { useCreateGlobalFilter, useUpdateGlobalFilter } from '@/api/global-filters'
import { useToastStore } from '@/stores/toast-store'
import { Select } from '@/components/ui/select/Select'
import { Button } from '@/components/ui/button/Button'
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
  const [expressions, setExpressions] = useState<string[]>(filter?.expressions ?? [])
  const [expressionInput, setExpressionInput] = useState('')

  const { mutate: createFilter, isPending: isCreating } = useCreateGlobalFilter()
  const { mutate: updateFilter, isPending: isUpdating } = useUpdateGlobalFilter()
  const isPending = isCreating || isUpdating

  const addExpression = () => {
    const trimmed = expressionInput.trim()
    if (!trimmed) return
    if (expressions.some((e) => e.toLowerCase() === trimmed.toLowerCase())) return
    setExpressions((prev) => [...prev, trimmed])
    setExpressionInput('')
  }

  const removeExpression = (expr: string) => {
    setExpressions((prev) => prev.filter((e) => e !== expr))
  }

  const handleExpressionKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addExpression()
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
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
        bg="var(--bg-primary)"
      >
        <option value="TITLE">{t('globalFiltersTab.fieldTitle')}</option>
        <option value="DESCRIPTION">{t('globalFiltersTab.fieldDescription')}</option>
      </Select>
      <label htmlFor={`global-expr-input-${filter?.id ?? 'new'}`} className={styles.formLabel}>
        {t('globalFiltersTab.expressionsLabel')}
      </label>
      <div className={styles.expressionList}>
        {expressions.map((expr, i) => (
          <span key={i} className={styles.expressionChip}>
            {expr}
            <button
              type="button"
              className={styles.chipRemoveButton}
              onClick={() => removeExpression(expr)}
              aria-label={t('globalFiltersTab.removeExpression', { expr })}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className={styles.addExpressionRow}>
        <input
          id={`global-expr-input-${filter?.id ?? 'new'}`}
          className={styles.expressionInput}
          type="text"
          placeholder={t('globalFiltersTab.expressionPlaceholder')}
          value={expressionInput}
          onChange={(e) => setExpressionInput(e.target.value)}
          onKeyDown={handleExpressionKeyDown}
        />
        <Button
          type="button"
          variant="secondary-outline"
          className={styles.addExpressionButton}
          onClick={addExpression}
          disabled={!expressionInput.trim()}
        >
          {t('globalFiltersTab.addExpression')}
        </Button>
      </div>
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
          disabled={expressions.length === 0 || isPending}
        >
          {isPending ? t('globalFiltersTab.saving') : t('globalFiltersTab.saveFilter')}
        </Button>
      </div>
    </form>
  )
}
