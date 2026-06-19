import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Playlist } from '@shared/schemas/playlist.schema'
import { useDominantColor } from '@/hooks/use-dominant-color'
import {
  useAddVideoToPlaylist,
  usePlaylistsContainingVideo,
  useRemoveVideoFromPlaylist,
} from '@/api/playlists'
import { useSortedPlaylists } from '@/hooks/use-sorted-playlists'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { Icon } from '@/components/ui/icon/Icon'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { CreatePlaylistDialog } from './CreatePlaylistDialog'
import styles from './PlaylistSelectorDialog.module.css'
import { Button } from '@/components/ui/button/Button.tsx'

interface PlaylistItemProps {
  playlist: Playlist
  isChecked: boolean
  isPending: boolean
  pendingSlug: string | null
  videoTitle: string
  onToggle: (slug: string) => void
}

function PlaylistItem({
  playlist,
  isChecked,
  isPending,
  pendingSlug,
  videoTitle,
  onToggle,
}: PlaylistItemProps) {
  const { t } = useTranslation()
  const dominantColor = useDominantColor(playlist.thumbnailUrl ?? undefined)

  const stackStyle = {
    '--stack-color': `rgba(${dominantColor}, 0.7)`,
  } as React.CSSProperties

  return (
    <button
      className={styles.playlistItem}
      onClick={() => onToggle(playlist.slug)}
      disabled={isPending || pendingSlug !== null}
      aria-label={
        isChecked
          ? t('playlistSelectorDialog.removeAriaLabel', {
              title: videoTitle,
              name: getPlaylistDisplayName(playlist, t),
            })
          : t('playlistSelectorDialog.addAriaLabel', {
              title: videoTitle,
              name: getPlaylistDisplayName(playlist, t),
            })
      }
      aria-pressed={isChecked}
    >
      <div className={styles.thumbnailWrapper} style={stackStyle}>
        <div className={styles.thumbnailStack} />
        {playlist.thumbnailUrl ? (
          <img
            className={styles.thumbnail}
            src={playlist.thumbnailUrl}
            alt=""
            loading="lazy"
          />
        ) : (
          <span className={styles.thumbnailPlaceholder} />
        )}
      </div>
      <span className={styles.playlistName}>{getPlaylistDisplayName(playlist, t)}</span>
      <Icon
        name={isChecked ? 'save-to-playlist-filled' : 'save-to-playlist'}
        className={styles.saveIcon}
        aria-hidden
      />
    </button>
  )
}

interface PlaylistSelectorDialogProps {
  videoId: number
  videoTitle: string
  videoThumbnailUrl?: string
  onClose: () => void
}

export function PlaylistSelectorDialog({
  videoId,
  videoTitle,
  videoThumbnailUrl,
  onClose,
}: PlaylistSelectorDialogProps) {
  const { t } = useTranslation()
  const { playlists } = useSortedPlaylists()
  const { data: alreadyInSlugs, isSuccess } = usePlaylistsContainingVideo(videoId)
  const { mutate: addVideo } = useAddVideoToPlaylist()
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const push = useToastStore((s) => s.push)
  const [checkedSlugs, setCheckedSlugs] = useState<Set<string>>(new Set())
  const [pendingSlug, setPendingSlug] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const initializedRef = useRef(false)

  const filteredPlaylists = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    if (!normalizedQuery) return playlists
    return playlists.filter((playlist) =>
      getPlaylistDisplayName(playlist, t).toLowerCase().includes(normalizedQuery),
    )
  }, [playlists, searchQuery, t])

  useEffect(() => {
    if (isSuccess && !initializedRef.current) {
      setCheckedSlugs(new Set(alreadyInSlugs))
      initializedRef.current = true
    }
  }, [isSuccess, alreadyInSlugs])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (showCreate) {
        setShowCreate(false)
      } else {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, showCreate])

  const handleToggle = (playlistSlug: string) => {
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

  if (showCreate) {
    return <CreatePlaylistDialog onClose={() => setShowCreate(false)} />
  }

  return (
    <Dialog
      title={t('playlistSelectorDialog.title')}
      onClose={onClose}
      disableEscapeWhenPending={true}
      dialogClassName={styles.selectorDialog}
    >
      {playlists.length > 0 && (
        <input
          type="search"
          className={styles.searchInput}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('playlistSelectorDialog.searchPlaceholder')}
          aria-label={t('playlistSelectorDialog.searchAriaLabel')}
        />
      )}

      <div className={styles.listContainer}>
        {playlists.length === 0 && (
          <div className={styles.emptyMessage}>{t('playlistSelectorDialog.noPlaylists')}</div>
        )}
        {playlists.length > 0 && filteredPlaylists.length === 0 && (
          <div className={styles.emptyMessage}>{t('playlistSelectorDialog.noSearchResults')}</div>
        )}
        {filteredPlaylists.map((playlist) => (
          <PlaylistItem
            key={playlist.slug}
            playlist={playlist}
            isChecked={checkedSlugs.has(playlist.slug)}
            isPending={pendingSlug === playlist.slug}
            pendingSlug={pendingSlug}
            videoTitle={videoTitle}
            onToggle={handleToggle}
          />
        ))}
      </div>

      {errorMessage && <div className={styles.error}>{errorMessage}</div>}

      <div className={styles.separator} />

      <Button
        className={styles.createPlaylist}
        variant="secondary"
        icon="add"
        onClick={() => setShowCreate(true)}
      >
        {t('playlistSelectorDialog.createLinkText')}
      </Button>
    </Dialog>
  )
}
