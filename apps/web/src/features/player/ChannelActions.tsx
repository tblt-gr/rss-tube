import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { Button } from '@/components/ui/button/Button'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { PlaybackRateMenu } from '@/features/player/playback-rate/PlaybackRateMenu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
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
  isMobile?: boolean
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
  isMobile,
}: ChannelActionsProps) {
  const { t } = useTranslation()
  const menu = useContextMenuState<null>()

  const openOnYoutube = () =>
    window.open(
      `https://www.youtube.com/watch?v=${video.youtubeId}`,
      '_blank',
      'noopener,noreferrer',
    )

  if (isMobile) {
    const menuItems: ContextMenuEntry[] = [
      {
        icon: <Icon name="watch-later" />,
        label: t('videoCard.watchLaterTitle'),
        onClick: onWatchLater,
        disabled: isInWatchLater,
      },
      {
        icon: <Icon name="marker" />,
        label: t('player.addMarker'),
        onClick: onAddMarker,
      },
      {
        icon: <Icon name="external-link" />,
        label: t('player.openOnYoutube'),
        onClick: openOnYoutube,
      },
    ]

    return (
      <div className={styles.channelActions}>
        <PlaybackRateMenu placement="bottom-end" />
        <IconButton
          variant="primary"
          className={`${styles.iconButton}${video.isLiked ? ` ${styles.iconButtonActive}` : ''}`}
          label={video.isLiked ? t('player.unlike') : t('player.like')}
          onClick={onLike}
          disabled={isLikePending || isUnlikePending}
          icon={video.isLiked ? 'like-filled' : 'like'}
        />
        <IconButton
          variant="primary"
          className={styles.iconButton}
          label={t('player.saveToPlaylist')}
          onClick={() => onSaveToPlaylist(video)}
          icon="save-to-playlist"
        />
        <IconButton
          variant="primary"
          className={styles.iconButton}
          label={t('videoCard.moreOptions')}
          onClick={(e) => menu.open(e.currentTarget, null)}
          icon="more-vert"
          aria-haspopup="menu"
          aria-expanded={menu.isOpen}
        />
        {menu.anchor && (
          <ContextMenu
            anchor={menu.anchor}
            items={menuItems}
            placement="bottom-end"
            onClose={menu.close}
          />
        )}
      </div>
    )
  }

  return (
    <div className={styles.channelActions}>
      <PlaybackRateMenu placement="bottom-end" />
      <IconButton
        variant="secondary"
        className={styles.iconButton}
        label={t('player.openOnYoutube')}
        onClick={openOnYoutube}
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
