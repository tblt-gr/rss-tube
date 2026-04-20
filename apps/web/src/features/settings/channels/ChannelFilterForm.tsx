import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChannelFilter, CreateChannelFilterDto } from '@shared/schemas/channel-filter.schema'
import { useCreateChannelFilter, useUpdateChannelFilter } from '@/api/channel-filters'
import { useToastStore } from '@/stores/toast-store'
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
        <div className={styles.filterFormField}>
          <label className={styles.formLabel} htmlFor={`field-${filter?.id ?? 'new'}`}>
            {t('channelFiltersDialog.fieldLabel')}
          </label>
          <select
            id={`field-${filter?.id ?? 'new'}`}
            className={styles.select}
            value={field}
            onChange={(e) => setField(e.target.value as 'TITLE' | 'DESCRIPTION')}
          >
            <option value="TITLE">{t('channelFiltersDialog.fieldTitle')}</option>
            <option value="DESCRIPTION">{t('channelFiltersDialog.fieldDescription')}</option>
          </select>
        </div>
        <div className={styles.filterFormField}>
          <label className={styles.formLabel} htmlFor={`mode-${filter?.id ?? 'new'}`}>
            {t('channelFiltersDialog.modeLabel')}
          </label>
          <select
            id={`mode-${filter?.id ?? 'new'}`}
            className={styles.select}
            value={mode}
            onChange={(e) => setMode(e.target.value as 'WHITELIST' | 'BLACKLIST')}
          >
            <option value="BLACKLIST">{t('channelFiltersDialog.modeBlacklist')}</option>
            <option value="WHITELIST">{t('channelFiltersDialog.modeWhitelist')}</option>
          </select>
        </div>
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
        <button
          type="button"
          className={styles.addExpressionButton}
          onClick={addExpression}
          disabled={!expressionInput.trim()}
        >
          {t('channelFiltersDialog.addExpression')}
        </button>
      </div>
      <div className={styles.formActions}>
        <button type="button" className={styles.cancelButton} onClick={onCancel}>
          {t('channelFiltersDialog.cancelFilter')}
        </button>
        <button
          type="submit"
          className={styles.submitButton}
          disabled={expressions.length === 0 || isPending}
        >
          {isPending ? t('channelFiltersDialog.saving') : t('channelFiltersDialog.saveFilter')}
        </button>
      </div>
    </form>
  )
}
