import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Playlist } from '@shared/schemas/playlist.schema'
import type { Video } from '@shared/schemas/video.schema'
import { useDominantColor } from '@/hooks/use-dominant-color'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { Icon } from '@/components/ui/icon/Icon'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { SearchInput } from '@/components/ui/search-input/SearchInput'
import { Button } from '@/components/ui/button/Button'
import {
  type PlaylistSelectorState,
  useVideoPlaylistSelector,
} from '@/features/playlists/dialogs/use-video-playlist-selector'
import { useQueuePlaylistSelector } from '@/features/playlists/dialogs/use-queue-playlist-selector'
import { useAddAllPlaylistSelector } from '@/features/playlists/dialogs/use-add-all-playlist-selector'
import { CreatePlaylistDialog } from '@/features/playlists/dialogs/CreatePlaylistDialog'
import styles from './PlaylistSelectorDialog.module.css'

type PlaylistSelectorDialogProps =
  | {
      mode?: 'video'
      videoId: number
      videoTitle: string
      videoThumbnailUrl?: string
      onClose: () => void
    }
  | { mode: 'queue'; queue: Video[]; onClose: () => void }
  | { mode: 'addAll'; sourcePlaylistSlug: string; sourcePlaylistName: string; onClose: () => void }

export function PlaylistSelectorDialog(props: PlaylistSelectorDialogProps) {
  if (props.mode === 'queue') {
    return <QueuePlaylistSelector queue={props.queue} onClose={props.onClose} />
  }
  if (props.mode === 'addAll') {
    return (
      <AddAllPlaylistSelector
        sourcePlaylistSlug={props.sourcePlaylistSlug}
        sourcePlaylistName={props.sourcePlaylistName}
        onClose={props.onClose}
      />
    )
  }
  return (
    <VideoPlaylistSelector
      videoId={props.videoId}
      videoTitle={props.videoTitle}
      videoThumbnailUrl={props.videoThumbnailUrl}
      onClose={props.onClose}
    />
  )
}

interface VideoProps {
  videoId: number
  videoTitle: string
  videoThumbnailUrl?: string
  onClose: () => void
}

function VideoPlaylistSelector({ videoId, videoTitle, videoThumbnailUrl, onClose }: VideoProps) {
  const state = useVideoPlaylistSelector({ videoId, videoTitle, videoThumbnailUrl })
  return <PlaylistSelectorShell state={state} onClose={onClose} />
}

interface QueueProps {
  queue: Video[]
  onClose: () => void
}

function QueuePlaylistSelector({ queue, onClose }: QueueProps) {
  const state = useQueuePlaylistSelector({ queue, onClose })
  return <PlaylistSelectorShell state={state} onClose={onClose} />
}

interface AddAllProps {
  sourcePlaylistSlug: string
  sourcePlaylistName: string
  onClose: () => void
}

function AddAllPlaylistSelector({ sourcePlaylistSlug, sourcePlaylistName, onClose }: AddAllProps) {
  const state = useAddAllPlaylistSelector({ sourcePlaylistSlug, sourcePlaylistName, onClose })
  return <PlaylistSelectorShell state={state} onClose={onClose} />
}

interface ShellProps {
  state: PlaylistSelectorState
  onClose: () => void
}

function PlaylistSelectorShell({ state, onClose }: ShellProps) {
  const { t } = useTranslation()
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  const filteredPlaylists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return state.playlists
    return state.playlists.filter((p) => getPlaylistDisplayName(p, t).toLowerCase().includes(q))
  }, [state.playlists, searchQuery, t])

  if (showCreate) {
    return <CreatePlaylistDialog onClose={() => setShowCreate(false)} />
  }

  return (
    <Dialog
      title={state.title}
      onClose={onClose}
      disableEscapeWhenPending={state.isPending}
      dialogClassName={styles.selectorDialog}
    >
      {state.playlists.length > 0 && (
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={t('playlistSelectorDialog.searchPlaceholder')}
          ariaLabel={t('playlistSelectorDialog.searchAriaLabel')}
          autoFocus={false}
        />
      )}

      <div className={styles.listContainer}>
        {state.playlists.length === 0 && (
          <div className={styles.emptyMessage}>{state.emptyMessage}</div>
        )}
        {state.playlists.length > 0 && filteredPlaylists.length === 0 && (
          <div className={styles.emptyMessage}>{state.emptySearchMessage}</div>
        )}
        {filteredPlaylists.map((playlist) => (
          <PlaylistItem
            key={playlist.slug}
            playlist={playlist}
            isChecked={state.checkedSlugs?.has(playlist.slug) ?? false}
            showCheckmark={state.checkedSlugs !== null}
            disabled={state.isPending}
            ariaLabel={state.getItemAriaLabel(
              playlist,
              state.checkedSlugs?.has(playlist.slug) ?? false,
            )}
            onSelect={state.onSelect}
          />
        ))}
      </div>

      {state.errorMessage && <div className={styles.error}>{state.errorMessage}</div>}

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

interface PlaylistItemProps {
  playlist: Playlist
  isChecked: boolean
  showCheckmark: boolean
  disabled: boolean
  ariaLabel: string
  onSelect: (slug: string) => void
}

function PlaylistItem({
  playlist,
  isChecked,
  showCheckmark,
  disabled,
  ariaLabel,
  onSelect,
}: PlaylistItemProps) {
  const { t } = useTranslation()
  const dominantColor = useDominantColor(playlist.thumbnailUrl ?? undefined)

  return (
    <button
      className={styles.playlistItem}
      onClick={() => onSelect(playlist.slug)}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={showCheckmark ? isChecked : undefined}
    >
      <div
        className={styles.thumbnailWrapper}
        style={{ '--stack-color': `rgba(${dominantColor}, 0.7)` } as React.CSSProperties}
      >
        <div className={styles.thumbnailStack} />
        {playlist.thumbnailUrl ? (
          <img className={styles.thumbnail} src={playlist.thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <span className={styles.thumbnailPlaceholder} />
        )}
      </div>
      <span className={styles.playlistName}>{getPlaylistDisplayName(playlist, t)}</span>
      {showCheckmark && (
        <Icon
          name={isChecked ? 'save-to-playlist-filled' : 'save-to-playlist'}
          className={styles.saveIcon}
          aria-hidden
        />
      )}
    </button>
  )
}
