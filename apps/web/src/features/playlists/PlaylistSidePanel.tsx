import type { CSSProperties } from 'react'
import { memo, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useResetPlaylistThumbnail } from '@/api/playlists'
import { useToastStore } from '@/stores/toast-store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Button } from '@/components/ui/button/Button'
import { useDominantColor } from '@/hooks/use-dominant-color'
import { formatRelativeDate } from '@/lib/relative-date'
import { PlaylistDialog } from '@/features/playlists/dialogs/PlaylistDialog'
import { DeletePlaylistDialog } from '@/features/playlists/dialogs/DeletePlaylistDialog'
import { AddExternalVideoDialog } from '@/features/playlists/dialogs/AddExternalVideoDialog'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import styles from './PlaylistSidePanel.module.css'

interface PlaylistSidePanelProps {
  playlist: {
    slug: string
    thumbnailUrl: string | null
    videoCount?: number | null
    updatedAt?: string | null
  }
  displayName: string
  firstVideoThumbnail: string | null | undefined
  isProtected: boolean
  isFetchingAll: boolean
  onPlayAll: () => void
  onShuffle: () => void
}

export const PlaylistSidePanel = memo(function PlaylistSidePanel({
  playlist,
  displayName,
  firstVideoThumbnail,
  isProtected,
  isFetchingAll,
  onPlayAll,
  onShuffle,
}: PlaylistSidePanelProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const push = useToastStore((s) => s.push)
  const { mutate: resetThumbnail } = useResetPlaylistThumbnail()
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [showAddExternal, setShowAddExternal] = useState(false)
  const [showAddAllTo, setShowAddAllTo] = useState(false)
  const [showRename, setShowRename] = useState(false)
  const [showDelete, setShowDelete] = useState(false)

  const firstThumbnail = playlist.thumbnailUrl ?? firstVideoThumbnail ?? undefined
  const dominantColor = useDominantColor(firstThumbnail)

  const menuItems: ContextMenuEntry[] = useMemo(() => {
    if (isProtected) {
      return [
        {
          icon: <Icon name="add" aria-hidden />,
          label: t('playlistView.addVideoMenuItem'),
          onClick: () => setShowAddExternal(true),
        },
        ...(playlist.thumbnailUrl
          ? [
              {
                icon: <Icon name="image" aria-hidden />,
                label: t('playlistView.resetThumbnail'),
                onClick: () =>
                  resetThumbnail(
                    { playlistSlug: playlist.slug },
                    {
                      onSuccess: () => push(t('toast.thumbnailReset')),
                      onError: () => push(t('common.error'), 'error'),
                    },
                  ),
              },
            ]
          : []),
      ]
    }

    return [
      {
        icon: <Icon name="shuffle" aria-hidden />,
        label: t('playlistView.shuffleAriaLabel'),
        onClick: onShuffle,
      },
      {
        icon: <Icon name="save-to-playlist" aria-hidden />,
        label: t('playlistView.addAllToMenuItem'),
        onClick: () => setShowAddAllTo(true),
      },
      ...(playlist.thumbnailUrl
        ? [
            {
              icon: <Icon name="image" aria-hidden />,
              label: t('playlistView.resetThumbnail'),
              onClick: () =>
                resetThumbnail(
                  { playlistSlug: playlist.slug },
                  {
                    onSuccess: () => push(t('toast.thumbnailReset')),
                    onError: () => push(t('common.error'), 'error'),
                  },
                ),
            },
          ]
        : []),
      { separator: true as const },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t('playlistView.deletePlaylistMenuItem'),
        tone: 'danger' as const,
        onClick: () => setShowDelete(true),
      },
    ]
  }, [isProtected, playlist.thumbnailUrl, playlist.slug, push, resetThumbnail, t, onShuffle])

  const handleMenuToggle = (anchor: HTMLElement) =>
    setMenuAnchor((current) => (current === anchor ? null : anchor))

  return (
    <>
      <div
        className={styles.sidePanelOuter}
        style={{ '--dominant-color': dominantColor } as CSSProperties}
      >
        {firstThumbnail && (
          <img className={styles.sidePanelBlurBg} src={firstThumbnail} alt="" aria-hidden="true" />
        )}
        <div className={styles.sidePanel}>
          <div className={styles.sidePanelContent}>
            {firstThumbnail ? (
              <button
                type="button"
                className={styles.thumbnailButton}
                aria-label={t('playlistView.playAllAriaLabel')}
                onClick={onPlayAll}
                disabled={isFetchingAll}
              >
                <img
                  className={styles.thumbnail}
                  src={firstThumbnail}
                  alt={t('playlistView.thumbnailAlt', { name: displayName })}
                />
                <span className={styles.thumbnailOverlay} aria-hidden="true">
                  <Icon name="play" aria-hidden />
                  <span>{t('playlistView.playAllText')}</span>
                </span>
              </button>
            ) : (
              <div className={styles.thumbnail} />
            )}
            <div className={styles.playlistTitle}>{displayName}</div>
            <div className={styles.playlistMeta}>
              {t('playlistView.videoCount', { count: playlist.videoCount ?? 0 })}
              {playlist.updatedAt && ` • ${formatRelativeDate(playlist.updatedAt, t)}`}
            </div>
            {isProtected ? (
              <>
                <div className={styles.optionsActionRow}>
                  <IconButton
                    className={`${styles.iconButton} ${styles.glassIconButton}`}
                    label={t('playlistView.optionsAriaLabel')}
                    onClick={(e) => handleMenuToggle(e.currentTarget)}
                    aria-expanded={menuAnchor !== null}
                    aria-haspopup="menu"
                    icon="more-vert"
                    size="md"
                  />
                </div>
                <div className={styles.playbackActionRow}>
                  <Button
                    variant="primary"
                    className={`${styles.playbackActionButton} ${styles.playAllButton}`}
                    onClick={onPlayAll}
                    aria-label={t('playlistView.playAllAriaLabel')}
                    disabled={isFetchingAll}
                    icon="play"
                  >
                    {t('playlistView.playAllText')}
                  </Button>
                  <Button
                    variant="blurred"
                    className={styles.playbackActionButton}
                    onClick={onShuffle}
                    aria-label={t('playlistView.shuffleAriaLabel')}
                    disabled={isFetchingAll}
                    icon="shuffle"
                  >
                    {t('playlistView.shuffleAriaLabel')}
                  </Button>
                </div>
              </>
            ) : (
              <div className={styles.playlistActionsRow}>
                <Button
                  variant="primary"
                  className={`${styles.playbackActionButton} ${styles.playAllFull}`}
                  onClick={onPlayAll}
                  aria-label={t('playlistView.playAllAriaLabel')}
                  disabled={isFetchingAll}
                  icon="play"
                >
                  {t('playlistView.playAllText')}
                </Button>
                <IconButton
                  className={`${styles.iconButton} ${styles.glassIconButton}`}
                  label={t('playlistView.addVideoMenuItem')}
                  onClick={() => setShowAddExternal(true)}
                  icon="add"
                  size="md"
                />
                <IconButton
                  className={`${styles.iconButton} ${styles.glassIconButton}`}
                  label={t('playlistView.renameAriaLabel')}
                  onClick={() => setShowRename(true)}
                  icon="edit"
                  size="md"
                />
                <IconButton
                  className={`${styles.iconButton} ${styles.glassIconButton}`}
                  label={t('playlistView.optionsAriaLabel')}
                  onClick={(e) => handleMenuToggle(e.currentTarget)}
                  aria-expanded={menuAnchor !== null}
                  aria-haspopup="menu"
                  icon="more-vert"
                  size="md"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {menuAnchor && (
        <ContextMenu
          anchor={menuAnchor}
          items={menuItems}
          label={t('playlistView.optionsAriaLabel')}
          placement="bottom-start"
          onClose={() => setMenuAnchor(null)}
        />
      )}

      {showAddAllTo && (
        <PlaylistSelectorDialog
          mode="addAll"
          sourcePlaylistSlug={playlist.slug}
          sourcePlaylistName={displayName}
          onClose={() => setShowAddAllTo(false)}
        />
      )}

      {showAddExternal && (
        <AddExternalVideoDialog
          playlistSlug={playlist.slug}
          playlistName={displayName}
          onClose={() => setShowAddExternal(false)}
        />
      )}

      {showRename && (
        <PlaylistDialog
          playlist={{ slug: playlist.slug, name: displayName }}
          onClose={() => setShowRename(false)}
          onRenameSuccess={(newSlug) => navigate(`/playlists/${newSlug}`, { replace: true })}
        />
      )}

      {showDelete && (
        <DeletePlaylistDialog
          playlist={{ slug: playlist.slug, name: displayName }}
          onClose={() => setShowDelete(false)}
        />
      )}
    </>
  )
})
