import { useTranslation } from 'react-i18next'
import { EmptyState as SharedEmptyState } from '@/components/ui/empty-state/EmptyState'

export function EmptyState() {
  const { t } = useTranslation()

  return (
    <SharedEmptyState
      icon="subscriptions"
      title={t('emptyState.title')}
      description={
        <>
          {t('emptyState.descriptionLine1')}
          <br />
          {t('emptyState.descriptionLine2')}
        </>
      }
    />
  )
}
