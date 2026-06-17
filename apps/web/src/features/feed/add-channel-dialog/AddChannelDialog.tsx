import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCategories } from '@/api/categories'
import { useCreateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { normalizeYoutubeChannelInput } from '@/lib/youtube'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './AddChannelDialog.module.css'

interface AddChannelDialogProps {
  onClose: () => void
  initialCategoryId?: number | null
}

export function AddChannelDialog({ onClose, initialCategoryId }: AddChannelDialogProps) {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<number>>(() =>
    initialCategoryId != null ? new Set([initialCategoryId]) : new Set(),
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { mutate, isPending } = useCreateChannel()
  const push = useToastStore((s) => s.push)
  const { data: categories, isLoading: categoriesLoading } = useCategories()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const normalizedInput = normalizeYoutubeChannelInput(input)
    if (!normalizedInput) {
      setErrorMessage(t('errors.INVALID_CHANNEL_URL'))
      return
    }

    mutate(
      { input: normalizedInput, categoryIds: Array.from(selectedCategoryIds) },
      {
        onSuccess: (data) => {
          push(t('toast.channelAdded', { name: data.name }))
          onClose()
        },
        onError: (err) => {
          const code = extractErrorCode(err)
          setErrorMessage(t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }))
        },
      },
    )
  }

  const toggleCategory = (id: number) => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const hasCategories = categories && categories.length > 0

  return (
    <Dialog
      title={t('addChannelDialog.title')}
      onClose={onClose}
      dialogClassName={styles.narrowDialog}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.adding') : t('common.add'),
          variant: 'primary',
          type: 'submit',
          form: 'add-channel-form',
          disabled: !input.trim() || isPending,
        },
      ]}
    >
      <form id="add-channel-form" onSubmit={handleSubmit}>
        <label className={`${styles.label} ${styles.labelFirst}`} htmlFor="channel-url">
          {t('addChannelDialog.label')}
        </label>
        <input
          id="channel-url"
          className={styles.input}
          type="text"
          placeholder={t('addChannelDialog.placeholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <div className={styles.hint}>{t('addChannelDialog.hint')}</div>
        {hasCategories && !categoriesLoading && (
          <>
            <span className={styles.label}>{t('addChannelDialog.categoriesLabel')}</span>
            <ul className={styles.categoryList} role="list">
              {categories.map((category) => (
                <li key={category.id} className={styles.categoryRow}>
                  <label className={styles.categoryLabel}>
                    <input
                      type="checkbox"
                      className={styles.checkbox}
                      checked={selectedCategoryIds.has(category.id)}
                      onChange={() => toggleCategory(category.id)}
                    />
                    <span>{category.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
        {errorMessage && <div className={styles.error}>{errorMessage}</div>}
      </form>
    </Dialog>
  )
}
