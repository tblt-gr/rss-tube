import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Marker } from '@shared/schemas/marker.schema'
import type { Video } from '@shared/schemas/video.schema'
import { useCreateMarker, useDeleteMarker, useMarkers } from '@/api/markers'
import { usePlayerStore } from '@/stores/player-store'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'

interface UsePlayerMarkersOptions {
  currentVideo: Video | null
  materializeVideo: (video: Video) => Promise<Video>
}

export function usePlayerMarkers({ currentVideo, materializeVideo }: UsePlayerMarkersOptions) {
  const { t } = useTranslation()
  const push = useToastStore((state) => state.push)
  const [showAddMarker, setShowAddMarker] = useState(false)
  const [editingMarker, setEditingMarker] = useState<Marker | null>(null)
  const markersQuery = useMarkers(currentVideo?.id ?? null)
  const deleteMarkerMutation = useDeleteMarker()
  const { mutate: createMarker } = useCreateMarker()

  const handleDeleteMarker = useCallback(
    (markerId: number) => {
      if (!currentVideo) return
      const marker = markersQuery.data?.find((item) => item.id === markerId)
      deleteMarkerMutation.mutate(
        { videoId: currentVideo.id, markerId },
        {
          onSuccess: () =>
            push(
              t('toast.markerDeleted'),
              'success',
              currentVideo.thumbnailUrl ?? undefined,
              currentVideo.title,
              marker
                ? {
                    label: t('toast.undo'),
                    onClick: () =>
                      createMarker({
                        videoId: currentVideo.id,
                        dto: { position: marker.position, note: marker.note ?? undefined },
                      }),
                  }
                : undefined,
              HIDE_TOAST_DURATION,
            ),
          onError: () => push(t('common.error'), 'error'),
        },
      )
    },
    [createMarker, currentVideo, deleteMarkerMutation, markersQuery.data, push, t],
  )

  const handleEditMarker = useCallback((marker: Marker) => {
    if (usePlayerStore.getState().isPlaying) usePlayerStore.getState().togglePlayback()
    setEditingMarker(marker)
  }, [])

  const handleAddMarker = useCallback(() => {
    const current = usePlayerStore.getState().currentVideo
    if (!current) return
    if (usePlayerStore.getState().isPlaying) usePlayerStore.getState().togglePlayback()
    void materializeVideo(current).then(() => setShowAddMarker(true))
  }, [materializeVideo])

  return {
    editingMarker,
    handleAddMarker,
    handleDeleteMarker,
    handleEditMarker,
    markers: markersQuery.data ?? [],
    setEditingMarker,
    setShowAddMarker,
    showAddMarker,
  }
}
