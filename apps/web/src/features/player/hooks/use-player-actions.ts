import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorCode } from '@shared/errors'
import type { Video } from '@shared/schemas/video.schema'
import { usePlaylists, usePlaylistsContainingVideo } from '@/api/playlists'
import { useLikeVideo, useMaterializeExternalVideo, useUnlikeVideo } from '@/api/videos'
import { useVideoActions } from '@/hooks/use-video-actions'
import { ApiError } from '@/lib/api'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'

interface UsePlayerActionsOptions {
  currentVideo: Video | null
  patchCurrentVideo: (patch: Partial<Video>) => void
}

export function usePlayerActions({ currentVideo, patchCurrentVideo }: UsePlayerActionsOptions) {
  const { t } = useTranslation()
  const push = useToastStore((state) => state.push)
  const { mutate: likeVideo, isPending: isLikePending } = useLikeVideo()
  const { mutate: unlikeVideo, isPending: isUnlikePending } = useUnlikeVideo()
  const { mutateAsync: materializeExternalVideo } = useMaterializeExternalVideo()
  const { data: playlists } = usePlaylists()
  const watchLaterSlug = playlists?.find((playlist) => playlist.type === 'WATCH_LATER')?.slug
  const { data: containingSlugs } = usePlaylistsContainingVideo(currentVideo?.id ?? 0)
  const isInWatchLater =
    watchLaterSlug != null && (containingSlugs?.includes(watchLaterSlug) ?? false)
  const {
    handleWatchLater: handleVideoWatchLater,
    handleSaveToPlaylist,
    playlistSelectorDialog,
  } = useVideoActions()

  const materializeVideo = useCallback(
    async (video: Video): Promise<Video> => {
      if (video.isEphemeral !== true) return video
      const real = { ...(await materializeExternalVideo(video.youtubeId)), isEphemeral: false }
      if (usePlayerStore.getState().currentVideo?.youtubeId === real.youtubeId) {
        patchCurrentVideo(real)
      }
      return real
    },
    [materializeExternalVideo, patchCurrentVideo],
  )

  const handleMaterializedWatchLater = useCallback(
    (video: Video) => {
      void materializeVideo(video).then(handleVideoWatchLater)
    },
    [handleVideoWatchLater, materializeVideo],
  )

  const handleMaterializedSaveToPlaylist = useCallback(
    (video: Video) => {
      void materializeVideo(video).then(handleSaveToPlaylist)
    },
    [handleSaveToPlaylist, materializeVideo],
  )

  const handleWatchLater = useCallback(() => {
    if (currentVideo) handleMaterializedWatchLater(currentVideo)
  }, [currentVideo, handleMaterializedWatchLater])

  const handleLike = useCallback(() => {
    const current = usePlayerStore.getState().currentVideo
    if (!current) return
    void materializeVideo(current).then((video) => {
      const wasLiked = video.isLiked
      patchCurrentVideo({ isLiked: !wasLiked })
      if (wasLiked) {
        unlikeVideo(video.id, {
          onSuccess: () =>
            push(t('toast.unliked'), 'success', video.thumbnailUrl ?? undefined, video.title),
          onError: (error: Error) => {
            if (
              error instanceof ApiError &&
              (error.status === 404 || error.code === ErrorCode.PLAYLIST_VIDEO_NOT_FOUND)
            ) {
              push(t('toast.unliked'), 'success', video.thumbnailUrl ?? undefined, video.title)
            } else {
              patchCurrentVideo({ isLiked: wasLiked })
              push(t('common.error'), 'error')
            }
          },
        })
      } else {
        likeVideo(video.id, {
          onSuccess: () =>
            push(t('toast.liked'), 'success', video.thumbnailUrl ?? undefined, video.title),
          onError: (error: Error) => {
            if (error instanceof ApiError && error.status === 409) {
              push(t('toast.liked'), 'success', video.thumbnailUrl ?? undefined, video.title)
            } else {
              patchCurrentVideo({ isLiked: wasLiked })
              push(t('common.error'), 'error')
            }
          },
        })
      }
    })
  }, [likeVideo, materializeVideo, patchCurrentVideo, push, t, unlikeVideo])

  return {
    handleLike,
    handleMaterializedSaveToPlaylist,
    handleMaterializedWatchLater,
    handleWatchLater,
    isInWatchLater,
    isLikePending,
    isUnlikePending,
    materializeVideo,
    playlistSelectorDialog,
  }
}
