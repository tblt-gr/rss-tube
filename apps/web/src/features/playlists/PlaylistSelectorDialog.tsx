import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  usePlaylists,
  useAddVideoToPlaylist,
  useRemoveVideoFromPlaylist,
  usePlaylistsContainingVideo,
} from '@/api/playlists'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { useToastStore } from '@/stores/toast.store'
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
  const { data: alreadyInIds, isSuccess } = usePlaylistsContainingVideo(videoId)
  const { mutate: addVideo } = useAddVideoToPlaylist()
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const push = useToastStore((s) => s.push)
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set())
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const dialogRef = useFocusTrap()
  const initializedRef = useRef(false)

  useEffect(() => {
    if (isSuccess && !initializedRef.current) {
      setCheckedIds(new Set(alreadyInIds))
      initializedRef.current = true
    }
  }, [isSuccess, alreadyInIds])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showCreate) {
          setShowCreate(false)
        } else {
          onClose()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, showCreate])

  const handleToggle = (playlistId: number) => {
    if (pendingId !== null) return
    setErrorMessage(null)

    const isChecked = checkedIds.has(playlistId)
    const playlist = playlists.find((p) => p.id === playlistId)

    if (isChecked) {
      setPendingId(playlistId)
      removeVideo(
        { playlistId, videoId },
        {
          onSuccess: () => {
            setCheckedIds((prev) => {
              const next = new Set(prev)
              next.delete(playlistId)
              return next
            })
            if (playlist) push(t('toast.removedFromPlaylist', { name: playlist.name }))
          },
          onError: (error) => setErrorMessage(error.message),
          onSettled: () => setPendingId(null),
        },
      )
    } else {
      setPendingId(playlistId)
      addVideo(
        { playlistId, videoId },
        {
          onSuccess: () => {
            setCheckedIds((prev) => new Set([...prev, playlistId]))
            if (playlist)
              push(
                t('toast.addedToPlaylist', { name: playlist.name }),
                'success',
                videoThumbnailUrl,
              )
          },
          onError: (error) => {
            if (error.message.includes('already')) {
              setCheckedIds((prev) => new Set([...prev, playlistId]))
              if (playlist)
                push(
                  t('toast.alreadyInPlaylist', { name: playlist.name }),
                  'success',
                  videoThumbnailUrl,
                )
            } else {
              setErrorMessage(error.message)
            }
          },
          onSettled: () => setPendingId(null),
        },
      )
    }
  }

  if (showCreate) {
    return <CreatePlaylistDialog onClose={() => setShowCreate(false)} />
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef as React.RefObject<HTMLDivElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('playlistSelectorDialog.ariaLabel')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title}>{t('playlistSelectorDialog.title')}</div>

        <div className={styles.listContainer}>
          {playlists.length === 0 && (
            <div className={styles.emptyMessage}>{t('playlistSelectorDialog.noPlaylists')}</div>
          )}
          {playlists.map((playlist) => {
            const isChecked = checkedIds.has(playlist.id)
            const isPending = pendingId === playlist.id
            return (
              <button
                key={playlist.id}
                className={styles.playlistItem}
                onClick={() => handleToggle(playlist.id)}
                disabled={isPending || pendingId !== null}
                aria-label={
                  isChecked
                    ? t('playlistSelectorDialog.removeAriaLabel', {
                        title: videoTitle,
                        name: playlist.name,
                      })
                    : t('playlistSelectorDialog.addAriaLabel', {
                        title: videoTitle,
                        name: playlist.name,
                      })
                }
                aria-pressed={isChecked}
              >
                <span
                  className={`${styles.checkbox}${isChecked ? ` ${styles.checkboxChecked}` : ''}`}
                >
                  {isChecked && (
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                    </svg>
                  )}
                </span>
                <span className={styles.playlistName}>{playlist.name}</span>
              </button>
            )
          })}
        </div>

        {errorMessage && (
          <div
            style={{
              color: 'var(--accent-red)',
              fontSize: 'var(--font-size-sm)',
              marginTop: 'var(--spacing-sm)',
            }}
          >
            {errorMessage}
          </div>
        )}

        <div className={styles.separator} />

        <button
          className={styles.createLink}
          onClick={() => setShowCreate(true)}
          aria-label={t('playlistSelectorDialog.createLinkAriaLabel')}
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M17,13h-4v4h-2v-4H7v-2h4V7h2v4h4V13z M12,3c-4.96,0-9,4.04-9,9s4.04,9,9,9c4.96,0,9-4.04,9-9S16.96,3,12,3 M12,2 c5.52,0,10,4.48,10,10s-4.48,10-10,10C6.48,22,2,17.52,2,12S6.48,2,12,2L12,2z" />
          </svg>
          {t('playlistSelectorDialog.createLinkText')}
        </button>

        <div className={styles.actions}>
          <button className={styles.closeButton} onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  )
}
