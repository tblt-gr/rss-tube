import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  usePlaylists,
  useAddVideoToPlaylist,
  useRemoveVideoFromPlaylist,
  usePlaylistsContainingVideo,
} from '@/api/playlists'
import { useToastStore, HIDE_TOAST_DURATION } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { compareTextInsensitive } from '@/lib/text-sort'
import { Icon } from '@/components/ui/icon/Icon'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { CreatePlaylistDialog } from './CreatePlaylistDialog'
import styles from './PlaylistSelectorDialog.module.css'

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
  const { data: playlists = [] } = usePlaylists()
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
    const filtered = normalizedQuery
      ? playlists.filter((playlist) =>
          getPlaylistDisplayName(playlist, t).toLowerCase().includes(normalizedQuery),
        )
      : [...playlists]
    return filtered.sort((a, b) =>
      compareTextInsensitive(getPlaylistDisplayName(a, t), getPlaylistDisplayName(b, t)),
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
        {filteredPlaylists.map((playlist) => {
          const isChecked = checkedSlugs.has(playlist.slug)
          const isPending = pendingSlug === playlist.slug
          return (
            <button
              key={playlist.slug}
              className={styles.playlistItem}
              onClick={() => handleToggle(playlist.slug)}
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
              <span
                className={`${styles.checkbox}${isChecked ? ` ${styles.checkboxChecked}` : ''}`}
              >
                {isChecked && <Icon name="check" aria-hidden />}
              </span>
              <span className={styles.playlistName}>{getPlaylistDisplayName(playlist, t)}</span>
            </button>
          )
        })}
      </div>

      {errorMessage && <div className={styles.error}>{errorMessage}</div>}

      <div className={styles.separator} />

      <button
        className={styles.createLink}
        onClick={() => setShowCreate(true)}
        aria-label={t('playlistSelectorDialog.createLinkAriaLabel')}
      >
        <Icon name="add-circle" aria-hidden />
        {t('playlistSelectorDialog.createLinkText')}
      </button>

      <div className={styles.actions}>
        <button className={styles.closeButton} onClick={onClose}>
          {t('common.close')}
        </button>
      </div>
    </Dialog>
  )
}
