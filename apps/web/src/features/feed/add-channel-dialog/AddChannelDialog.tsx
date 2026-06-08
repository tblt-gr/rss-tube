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
}

export function AddChannelDialog({ onClose }: AddChannelDialogProps) {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [categoryId, setCategoryId] = useState<number | null>(null)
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
      { input: normalizedInput, categoryIds: categoryId !== null ? [categoryId] : [] },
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
        <label className={styles.label} htmlFor="add-channel-category">
          {t('addChannelDialog.categoryLabel')}
        </label>
        <select
          id="add-channel-category"
          className={styles.select}
          value={categoryId ?? ''}
          disabled={!hasCategories || categoriesLoading}
          onChange={(e) => {
            const val = parseInt(e.target.value, 10)
            setCategoryId(isNaN(val) ? null : val)
          }}
        >
          <option value="">
            {hasCategories ? t('addChannelDialog.noCategory') : t('addChannelDialog.noCategoriesYet')}
          </option>
          {categories?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        {errorMessage && <div className={styles.error}>{errorMessage}</div>}
      </form>
    </Dialog>
  )
}
