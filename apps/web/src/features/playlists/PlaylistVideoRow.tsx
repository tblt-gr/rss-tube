import { useTranslation } from 'react-i18next'
import { highlightText } from '@/lib/highlight-text'
import type { Video } from '@shared/schemas/video.schema'
import { VideoListItem } from '@/components/ui/video-list-item/VideoListItem.js'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { Icon } from '@/components/ui/icon/Icon'
import styles from './PlaylistView.module.css'

interface PlaylistVideoRowProps {
  video: Video
  index: number
  total: number
  canDrag: boolean
  isCurrentVideo: boolean
  isPlaying: boolean
  searchQuery: string
  handleRefs: React.MutableRefObject<Record<number, HTMLButtonElement | null>>
  dragHandleProps: React.ButtonHTMLAttributes<HTMLButtonElement>
  onPlay: (video: Video) => void
  playButtonLabel: string
  onMenuClick: (video: Video, anchor: HTMLElement) => void
  onNavigateToChannel: (youtubeId: string, name: string) => void
}

export function PlaylistVideoRow({
  video,
  index,
  total,
  canDrag,
  isCurrentVideo,
  isPlaying,
  searchQuery,
  handleRefs,
  dragHandleProps,
  onPlay,
  playButtonLabel,
  onMenuClick,
  onNavigateToChannel,
}: PlaylistVideoRowProps) {
  const { t } = useTranslation()

  return (
    <VideoListItem
      className={styles.videoItemContent}
      video={video}
      onPlay={onPlay}
      playButtonLabel={playButtonLabel}
      menuButtonLabel={t('playlistView.videoOptionsAriaLabel', { title: video.title })}
      onMenuClick={onMenuClick}
      onNavigateToChannel={onNavigateToChannel}
      surfacePlayable
      titleContent={
        searchQuery
          ? highlightText(video.title, searchQuery).map((seg, i) =>
              seg.highlight ? <mark key={i}>{seg.text}</mark> : seg.text,
            )
          : video.title
      }
      leading={
        <div className={styles.positionCell}>
          <span className={styles.positionNumber} aria-hidden={canDrag}>
            {index + 1}
          </span>
          {canDrag && (
            <button
              ref={(node) => {
                handleRefs.current[video.id] = node
              }}
              type="button"
              className={styles.dragHandle}
              aria-label={t('playlistView.reorderVideo', {
                title: video.title,
                current: index + 1,
                total,
              })}
              title={t('playlistView.reorderVideoHint')}
              onClick={(e) => e.stopPropagation()}
              {...dragHandleProps}
            >
              <Icon name="drag-handle" aria-hidden />
            </button>
          )}
        </div>
      }
      overlay={isCurrentVideo ? <NowPlayingOverlay isPlaying={isPlaying} /> : null}
      stopPropagation
      thumbnailAlt={video.title}
    />
  )
}
