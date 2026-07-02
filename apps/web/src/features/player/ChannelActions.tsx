import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { Button } from '@/components/ui/button/Button'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import styles from './Player.module.css'

interface ChannelActionsProps {
  video: Video
  isLikePending: boolean
  isUnlikePending: boolean
  onLike: () => void
  isInWatchLater: boolean
  onWatchLater: () => void
  onAddMarker: () => void
  onSaveToPlaylist: (video: Video) => void
}

export function ChannelActions({
  video,
  isLikePending,
  isUnlikePending,
  onLike,
  isInWatchLater,
  onWatchLater,
  onAddMarker,
  onSaveToPlaylist,
}: ChannelActionsProps) {
  const { t } = useTranslation()

  return (
    <div className={styles.channelActions}>
      <IconButton
        variant="secondary"
        className={styles.iconButton}
        label={t('player.openOnYoutube')}
        onClick={() =>
          window.open(
            `https://www.youtube.com/watch?v=${video.youtubeId}`,
            '_blank',
            'noopener,noreferrer',
          )
        }
        icon="external-link"
      />
      <IconButton
        variant="secondary"
        className={`${styles.iconButton}${video.isLiked ? ` ${styles.iconButtonActive}` : ''}`}
        label={video.isLiked ? t('player.unlike') : t('player.like')}
        onClick={onLike}
        disabled={isLikePending || isUnlikePending}
        icon={video.isLiked ? 'like-filled' : 'like'}
      />
      <IconButton
        variant="secondary"
        className={styles.iconButton}
        label={t('player.addMarker')}
        onClick={onAddMarker}
        icon="marker"
      />
      <IconButton
        variant="secondary"
        className={`${styles.iconButton}${isInWatchLater ? ` ${styles.iconButtonActive}` : ''}`}
        label={t('videoCard.watchLaterTitle')}
        onClick={onWatchLater}
        disabled={isInWatchLater}
        icon="watch-later"
      />
      <Button
        variant="secondary"
        className={styles.saveToPlaylistButton}
        onClick={() => onSaveToPlaylist(video)}
        icon="save-to-playlist"
      >
        {t('player.saveToPlaylist')}
      </Button>
    </div>
  )
}
