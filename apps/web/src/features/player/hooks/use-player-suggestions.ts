import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'

export function usePlayerSuggestions() {
  const { t } = useTranslation()
  const push = useToastStore((state) => state.push)

  const handleSuggestionPlay = useCallback((video: Video, startPosition?: number) => {
    usePlayerStore.getState().queueNext(video, startPosition)
  }, [])

  const handleSuggestionAddToQueue = useCallback(
    (video: Video) => {
      const added = usePlayerStore.getState().addToQueue(video)
      push(
        t(added ? 'toast.addedToQueue' : 'toast.alreadyInQueue'),
        'success',
        video.thumbnailUrl ?? undefined,
        video.title,
      )
    },
    [push, t],
  )

  return { handleSuggestionPlay, handleSuggestionAddToQueue }
}
