import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChannelFilter, CreateChannelFilterDto } from '@shared/schemas/channel-filter.schema.ts'
import { useCreateChannelFilter, useUpdateChannelFilter } from '@/api/channel-filters.ts'
import { useToastStore } from '@/stores/toast-store.ts'
import { Select } from '@/components/ui/select/Select'
import { Button } from '@/components/ui/button/Button'
import styles from './ChannelFiltersDialog.module.css'

interface ChannelFilterFormProps {
  channelId: number
  filter?: ChannelFilter
  onDone: () => void
  onCancel: () => void
}

export function ChannelFilterForm({ channelId, filter, onDone, onCancel }: ChannelFilterFormProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)

  const [field, setField] = useState<'TITLE' | 'DESCRIPTION'>(filter?.field ?? 'TITLE')
  const [mode, setMode] = useState<'WHITELIST' | 'BLACKLIST'>(filter?.mode ?? 'BLACKLIST')
  const [expressions, setExpressions] = useState<string[]>(filter?.expressions ?? [])
  const [expressionInput, setExpressionInput] = useState('')

  const { mutate: createFilter, isPending: isCreating } = useCreateChannelFilter(channelId)
  const { mutate: updateFilter, isPending: isUpdating } = useUpdateChannelFilter(channelId)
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

    const dto: CreateChannelFilterDto = { field, mode, expressions }

    if (filter) {
      updateFilter(
        { filterId: filter.id, dto },
        {
          onSuccess: () => {
            push(t('toast.filterUpdated'))
            onDone()
          },
          onError: () => push(t('common.error'), 'error'),
        },
      )
    } else {
      createFilter(dto, {
        onSuccess: () => {
          push(t('toast.filterCreated'))
          onDone()
        },
        onError: () => push(t('common.error'), 'error'),
      })
    }
  }

  return (
    <form className={styles.filterForm} onSubmit={handleSubmit}>
      <div className={styles.filterFormRow}>
        <Select
          id={`field-${filter?.id ?? 'new'}`}
          label={t('channelFiltersDialog.fieldLabel')}
          value={field}
          onChange={(e) => setField(e.target.value as 'TITLE' | 'DESCRIPTION')}
          containerClassName={styles.filterFormField}
          bg="var(--bg-surface)"
        >
          <option value="TITLE">{t('channelFiltersDialog.fieldTitle')}</option>
          <option value="DESCRIPTION">{t('channelFiltersDialog.fieldDescription')}</option>
        </Select>
        <Select
          id={`mode-${filter?.id ?? 'new'}`}
          label={t('channelFiltersDialog.modeLabel')}
          value={mode}
          onChange={(e) => setMode(e.target.value as 'WHITELIST' | 'BLACKLIST')}
          containerClassName={styles.filterFormField}
          bg="var(--bg-surface)"
        >
          <option value="BLACKLIST">{t('channelFiltersDialog.modeBlacklist')}</option>
          <option value="WHITELIST">{t('channelFiltersDialog.modeWhitelist')}</option>
        </Select>
      </div>
      <label htmlFor={`expr-input-${filter?.id ?? 'new'}`} className={styles.formLabel}>
        {t('channelFiltersDialog.expressionsLabel')}
      </label>
      <div className={styles.expressionList}>
        {expressions.map((expr, i) => (
          <span key={i} className={styles.expressionChip}>
            {expr}
            <button
              type="button"
              className={styles.chipRemoveButton}
              onClick={() => removeExpression(expr)}
              aria-label={t('channelFiltersDialog.removeExpression', { expr })}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className={styles.addExpressionRow}>
        <input
          id={`expr-input-${filter?.id ?? 'new'}`}
          className={styles.expressionInput}
          type="text"
          placeholder={t('channelFiltersDialog.expressionPlaceholder')}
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
          {t('channelFiltersDialog.addExpression')}
        </Button>
      </div>
      <div className={styles.formActions}>
        <Button
          type="button"
          variant="secondary-outline"
          className={styles.cancelButton}
          onClick={onCancel}
        >
          {t('channelFiltersDialog.cancelFilter')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          className={styles.submitButton}
          disabled={expressions.length === 0 || isPending}
        >
          {isPending ? t('channelFiltersDialog.saving') : t('channelFiltersDialog.saveFilter')}
        </Button>
      </div>
    </form>
  )
}
