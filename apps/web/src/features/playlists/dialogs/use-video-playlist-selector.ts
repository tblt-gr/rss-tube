import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Playlist } from '@shared/schemas/playlist.schema'
import {
  useAddVideoToPlaylist,
  usePlaylistsContainingVideo,
  useRemoveVideoFromPlaylist,
} from '@/api/playlists'
import { useSortedPlaylists } from '@/hooks/use-sorted-playlists'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'

export interface PlaylistSelectorState {
  title: string
  playlists: Playlist[]
  isPending: boolean
  checkedSlugs: Set<string> | null
  errorMessage: string | null
  emptyMessage: string
  emptySearchMessage: string
  getItemAriaLabel: (playlist: Playlist, isChecked: boolean) => string
  onSelect: (slug: string) => void | Promise<void>
}

interface Props {
  videoId: number
  videoTitle: string
  videoThumbnailUrl?: string
}

export function useVideoPlaylistSelector({
  videoId,
  videoTitle,
  videoThumbnailUrl,
}: Props): PlaylistSelectorState {
  const { t } = useTranslation()
  const { playlists } = useSortedPlaylists()
  const { data: alreadyInSlugs, isSuccess } = usePlaylistsContainingVideo(videoId)
  const { mutate: addVideo } = useAddVideoToPlaylist()
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const push = useToastStore((s) => s.push)
  const [checkedSlugs, setCheckedSlugs] = useState<Set<string>>(new Set())
  const [pendingSlug, setPendingSlug] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const initializedRef = useRef(false)

  useEffect(() => {
    if (isSuccess && !initializedRef.current) {
      setCheckedSlugs(new Set(alreadyInSlugs))
      initializedRef.current = true
    }
  }, [isSuccess, alreadyInSlugs])

  const onSelect = (playlistSlug: string) => {
    if (pendingSlug !== null) return
    setErrorMessage(null)

    const isChecked = checkedSlugs.has(playlistSlug)
    const playlist = playlists.find((p) => p.slug === playlistSlug)

    if (isChecked) {
      setPendingSlug(playlistSlug)
      removeVideo(
        { playlistSlug, videoId },
        {
          onSuccess: () => {
            setCheckedSlugs((prev) => {
              const next = new Set(prev)
              next.delete(playlistSlug)
              return next
            })
            if (playlist)
              push(
                t('toast.removedFromPlaylist', { name: getPlaylistDisplayName(playlist, t) }),
                'success',
                videoThumbnailUrl,
                videoTitle,
                {
                  label: t('toast.undo'),
                  onClick: () => addVideo({ playlistSlug, videoId }),
                },
                HIDE_TOAST_DURATION,
              )
          },
          onError: (err) => {
            const code = extractErrorCode(err)
            setErrorMessage(t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }))
          },
          onSettled: () => setPendingSlug(null),
        },
      )
    } else {
      setPendingSlug(playlistSlug)
      addVideo(
        { playlistSlug, videoId },
        {
          onSuccess: () => {
            setCheckedSlugs((prev) => new Set([...prev, playlistSlug]))
            if (playlist)
              push(
                t('toast.addedToPlaylist', { name: getPlaylistDisplayName(playlist, t) }),
                'success',
                videoThumbnailUrl,
                videoTitle,
              )
          },
          onError: (error) => {
            const code = extractErrorCode(error)
            if (code === 'PLAYLIST_DUPLICATE_VIDEO') {
              setCheckedSlugs((prev) => new Set([...prev, playlistSlug]))
              if (playlist)
                push(
                  t('toast.alreadyInPlaylist', { name: getPlaylistDisplayName(playlist, t) }),
                  'success',
                  videoThumbnailUrl,
                  videoTitle,
                )
            } else {
              setErrorMessage(
                t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }),
              )
            }
          },
          onSettled: () => setPendingSlug(null),
        },
      )
    }
  }

  return {
    title: t('playlistSelectorDialog.title'),
    playlists,
    isPending: pendingSlug !== null,
    checkedSlugs,
    errorMessage,
    emptyMessage: t('playlistSelectorDialog.noPlaylists'),
    emptySearchMessage: t('playlistSelectorDialog.noSearchResults'),
    getItemAriaLabel: (playlist, isChecked) =>
      isChecked
        ? t('playlistSelectorDialog.removeAriaLabel', {
            title: videoTitle,
            name: getPlaylistDisplayName(playlist, t),
          })
        : t('playlistSelectorDialog.addAriaLabel', {
            title: videoTitle,
            name: getPlaylistDisplayName(playlist, t),
          }),
    onSelect,
  }
}
