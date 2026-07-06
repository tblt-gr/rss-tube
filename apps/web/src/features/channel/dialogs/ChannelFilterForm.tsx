import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  ChannelFilter,
  CreateChannelFilterDto,
} from '@shared/schemas/channel-filter.schema.ts'
import { useCreateChannelFilter, useUpdateChannelFilter } from '@/api/channel-filters.ts'
import { useToastStore } from '@/stores/toast-store.ts'
import { useFilterExpressions } from '@/hooks/use-filter-expressions.ts'
import { Select } from '@/components/ui/select/Select'
import { Button } from '@/components/ui/button/Button'
import { FilterExpressionsField } from '@/features/settings/components/FilterExpressionsField.tsx'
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
  const expr = useFilterExpressions(filter?.expressions ?? [])

  const { mutate: createFilter, isPending: isCreating } = useCreateChannelFilter(channelId)
  const { mutate: updateFilter, isPending: isUpdating } = useUpdateChannelFilter(channelId)
  const isPending = isCreating || isUpdating

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const expressions = expr.resolveExpressions()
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
      <FilterExpressionsField
        label={t('channelFiltersDialog.expressionsLabel')}
        addLabel={t('channelFiltersDialog.addExpression')}
        placeholder={t('channelFiltersDialog.expressionPlaceholder')}
        removeLabel={(expression) => t('channelFiltersDialog.removeExpression', { expr: expression })}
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
          {t('channelFiltersDialog.cancelFilter')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          className={styles.submitButton}
          disabled={!expr.canSubmit || isPending}
        >
          {isPending ? t('channelFiltersDialog.saving') : t('channelFiltersDialog.saveFilter')}
        </Button>
      </div>
    </form>
  )
}
