import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { useCreateGlobalFilter, useUpdateGlobalFilter } from '@/api/global-filters'
import { useToastStore } from '@/stores/toast-store'
import { Select } from '@/components/ui/select/Select'
import { Button } from '@/components/ui/button/Button'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Chip } from '@/components/ui/chip/Chip'
import styles from './GlobalFiltersTab.module.css'

interface GlobalFilterFormProps {
  filter?: GlobalFilter
  inDialog?: boolean
  onDone: () => void
  onCancel: () => void
}

export function GlobalFilterForm({ filter, inDialog, onDone, onCancel }: GlobalFilterFormProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)

  const [field, setField] = useState<'TITLE' | 'DESCRIPTION'>(filter?.field ?? 'TITLE')
  const [expressions, setExpressions] = useState<string[]>(filter?.expressions ?? [])
  const [expressionInput, setExpressionInput] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const { mutate: createFilter, isPending: isCreating } = useCreateGlobalFilter()
  const { mutate: updateFilter, isPending: isUpdating } = useUpdateGlobalFilter()
  const isPending = isCreating || isUpdating

  useEffect(() => {
    if (isAdding) inputRef.current?.focus()
  }, [isAdding])

  const addExpression = () => {
    const trimmed = expressionInput.trim()
    setExpressionInput('')
    if (!trimmed) return
    if (expressions.some((e) => e.toLowerCase() === trimmed.toLowerCase())) return
    setExpressions((prev) => [...prev, trimmed])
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

  const handleExpressionBlur = () => {
    addExpression()
    setIsAdding(false)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const trimmed = expressionInput.trim()
    const finalExpressions =
      trimmed && !expressions.some((ex) => ex.toLowerCase() === trimmed.toLowerCase())
        ? [...expressions, trimmed]
        : expressions
    if (finalExpressions.length === 0) return

    if (filter) {
      updateFilter(
        { id: filter.id, dto: { field, expressions: finalExpressions } },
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
        { field, expressions: finalExpressions },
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
        bg={inDialog ? 'var(--bg-surface)' : 'var(--bg-primary)'}
      >
        <option value="TITLE">{t('globalFiltersTab.fieldTitle')}</option>
        <option value="DESCRIPTION">{t('globalFiltersTab.fieldDescription')}</option>
      </Select>
      <span className={styles.formLabel}>{t('globalFiltersTab.expressionsLabel')}</span>
      <div className={styles.expressionList}>
        {expressions.map((expr, i) => (
          <Chip
            key={i}
            onRemove={() => removeExpression(expr)}
            removeAriaLabel={t('globalFiltersTab.removeExpression', { expr })}
            className={inDialog ? styles.chipSurface : undefined}
          >
            {expr}
          </Chip>
        ))}
        {isAdding ? (
          <span className={inDialog ? `${styles.editChip} ${styles.editChipSurface}` : styles.editChip}>
            <input
              ref={inputRef}
              className={styles.editChipInput}
              type="text"
              aria-label={t('globalFiltersTab.expressionsLabel')}
              placeholder={t('globalFiltersTab.expressionPlaceholder')}
              value={expressionInput}
              onChange={(e) => setExpressionInput(e.target.value)}
              onKeyDown={handleExpressionKeyDown}
              onBlur={handleExpressionBlur}
            />
          </span>
        ) : (
          <IconButton
            icon="add"
            label={t('globalFiltersTab.addExpression')}
            variant="primary"
            size="sm"
            style={{ background: 'var(--hover-color)' }}
            onClick={() => setIsAdding(true)}
          />
        )}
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
          disabled={(expressions.length === 0 && !expressionInput.trim()) || isPending}
        >
          {isPending ? t('globalFiltersTab.saving') : t('globalFiltersTab.saveFilter')}
        </Button>
      </div>
    </form>
  )
}
