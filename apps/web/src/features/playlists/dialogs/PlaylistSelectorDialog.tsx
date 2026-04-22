import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  usePlaylists,
  useAddVideoToPlaylist,
  useRemoveVideoFromPlaylist,
  usePlaylistsContainingVideo,
} from '@/api/playlists'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { Icon } from '@/components/ui/icon/Icon'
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
          onError: (err) => {
            const code = extractErrorCode(err)
            setErrorMessage(t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }))
          },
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
            const code = extractErrorCode(error)
            if (code === 'PLAYLIST_DUPLICATE_VIDEO') {
              setCheckedIds((prev) => new Set([...prev, playlistId]))
              if (playlist)
                push(
                  t('toast.alreadyInPlaylist', { name: playlist.name }),
                  'success',
                  videoThumbnailUrl,
                )
            } else {
              setErrorMessage(t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }))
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
                  {isChecked && <Icon name="check" aria-hidden />}
                </span>
                <span className={styles.playlistName}>{playlist.name}</span>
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
      </div>
    </div>
  )
}
