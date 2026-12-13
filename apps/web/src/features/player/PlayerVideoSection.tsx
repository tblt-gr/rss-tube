import type { Dispatch, SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { ChannelAvatarLink } from '@/components/ui/channel-avatar-link/ChannelAvatarLink'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { ChannelActions } from '@/features/player/ChannelActions'
import { ChannelSubscriptionButton } from '@/features/player/ChannelSubscriptionButton'
import { DeleteVideoDialog } from '@/features/player/DeleteVideoDialog'
import { PlaybackRateFeedback } from '@/features/player/playback-rate/PlaybackRateFeedback'
import { VideoDescription } from '@/features/player/video-description/VideoDescription'
import { YouTubeEmbed } from '@/features/player/youtube-embed/YouTubeEmbed'
import type { YoutubeLink } from '@/lib/youtube'
import { usePlayerStore } from '@/stores/player-store'
import styles from './Player.module.css'

interface PlayerControls {
  togglePlayPause: () => void
  seekTo: (seconds: number) => void
  getCurrentTime: () => number
  getDuration: () => number
  setPlaybackRate: (rate: number) => void
}

interface PlayerVideoSectionProps {
  currentVideo: Video
  playbackRate: number
  currentPosition: number
  queueLength: number
  isPlaying: boolean
  isDragging: boolean
  videoError: boolean
  showDeleteConfirm: boolean
  videoMeta: string | null
  isLikePending: boolean
  isUnlikePending: boolean
  isInWatchLater: boolean
  isMobilePlayer: boolean
  onPlaybackEnd: () => void
  onStateChange: (state: number) => void
  onPlayerReady: (controls: PlayerControls) => void
  onPlayNext: () => void
  onPlayPrev: () => void
  onFullscreen: () => void
  onMinimize: () => void
  onClose: () => void
  onDeleteSuccess: () => void
  onLike: () => void
  onWatchLater: () => void
  onAddMarker: () => void
  onSaveToPlaylist: (video: Video) => void
  onTimecodeClick: (seconds: number) => void
  onYoutubeLinkClick: (link: YoutubeLink) => void
  onNavigateToChannel: (youtubeId: string, channelName: string) => void
  setVideoError: Dispatch<SetStateAction<boolean>>
  setShowDeleteConfirm: Dispatch<SetStateAction<boolean>>
}

export function PlayerVideoSection({
  currentVideo,
  playbackRate,
  currentPosition,
  queueLength,
  isPlaying,
  isDragging,
  videoError,
  showDeleteConfirm,
  videoMeta,
  isLikePending,
  isUnlikePending,
  isInWatchLater,
  isMobilePlayer,
  onPlaybackEnd,
  onStateChange,
  onPlayerReady,
  onPlayNext,
  onPlayPrev,
  onFullscreen,
  onMinimize,
  onClose,
  onDeleteSuccess,
  onLike,
  onWatchLater,
  onAddMarker,
  onSaveToPlaylist,
  onTimecodeClick,
  onYoutubeLinkClick,
  onNavigateToChannel,
  setVideoError,
  setShowDeleteConfirm,
}: PlayerVideoSectionProps) {
  const { t } = useTranslation()
  const syncPlaybackRate = usePlayerStore((s) => s.syncPlaybackRate)

  return (
    <div className={`${styles.videoSection}${!isPlaying ? ` ${styles.controlsVisible}` : ''}`}>
      <div className={styles.videoSticky}>
        <div
          className={styles.videoWrapper}
          style={isDragging ? { pointerEvents: 'none' } : undefined}
        >
          <YouTubeEmbed
            videoId={currentVideo.youtubeId}
            playbackRate={playbackRate}
            onEnd={onPlaybackEnd}
            onStateChange={onStateChange}
            onPlaybackRateChange={(rate) => {
              if (rate !== playbackRate) syncPlaybackRate(rate)
            }}
            onPlayerReady={onPlayerReady}
            onMaxRetriesReached={() => {
              if (currentPosition < queueLength - 1) onPlayNext()
              else setVideoError(true)
            }}
          />
          <PlaybackRateFeedback />
          {videoError && (
            <div className={styles.videoErrorOverlay} role="alert">
              <p>{t('player.videoError')}</p>
              <a
                href={`https://www.youtube.com/watch?v=${currentVideo.youtubeId}`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.youtubeLink}
              >
                {t('player.openOnYoutube')}
              </a>
              <button
                className={styles.deleteVideoButton}
                onClick={() => setShowDeleteConfirm(true)}
              >
                {t('player.deleteVideo')}
              </button>
            </div>
          )}
          {showDeleteConfirm && (
            <DeleteVideoDialog
              videoId={currentVideo.id}
              videoTitle={currentVideo.title}
              videoThumbnailUrl={currentVideo.thumbnailUrl ?? undefined}
              onClose={() => setShowDeleteConfirm(false)}
              onSuccess={onDeleteSuccess}
            />
          )}
          {currentPosition > 0 && (
            <IconButton
              variant="transparent"
              size="lg"
              className={styles.prevButton}
              onClick={onPlayPrev}
              label={t('player.prevVideo')}
              icon="skip-prev"
            />
          )}
          {currentPosition < queueLength - 1 && (
            <IconButton
              variant="transparent"
              size="lg"
              className={styles.nextButton}
              onClick={onPlayNext}
              label={t('player.nextVideo')}
              icon="skip-next"
            />
          )}
        </div>

        <IconButton
          variant="transparent"
          size="md"
          className={styles.expandButton}
          onClick={onFullscreen}
          label={t('player.fullscreen')}
          icon="fullscreen"
        />
        <IconButton
          variant="transparent"
          size="md"
          className={styles.minimizeButton}
          onClick={onMinimize}
          label={t('player.minimize')}
          icon="minimize"
        />
        <IconButton
          variant="transparent"
          size="md"
          className={styles.closeButton}
          onClick={onClose}
          label={t('player.close')}
          icon="close"
        />
      </div>

      <div className={styles.videoInfo}>
        <div className={styles.videoTitle} title={currentVideo.title}>
          {currentVideo.title}
        </div>
        <div className={styles.channelRow}>
          <div className={styles.channelInfo}>
            <ChannelAvatarLink
              name={currentVideo.channelName}
              avatarUrl={currentVideo.channelAvatarUrl}
              channelYoutubeId={currentVideo.channelYoutubeId}
              channelYoutubeUrl={currentVideo.channelYoutubeUrl}
              onNavigate={onNavigateToChannel}
              className={styles.channelAvatarButton}
              avatarClassName={styles.channelAvatar}
              ariaLabel={t('player.goToChannel', { name: currentVideo.channelName })}
            />
            <ChannelNameLink
              channelName={currentVideo.channelName}
              channelYoutubeId={currentVideo.channelYoutubeId}
              channelYoutubeUrl={currentVideo.channelYoutubeUrl}
              onNavigate={onNavigateToChannel}
              className={styles.channelName}
              ariaLabel={t('player.goToChannel', { name: currentVideo.channelName })}
            />
            {currentVideo.channelYoutubeId && (
              <ChannelSubscriptionButton channelYoutubeId={currentVideo.channelYoutubeId} />
            )}
          </div>
          <ChannelActions
            video={currentVideo}
            isLikePending={isLikePending}
            isUnlikePending={isUnlikePending}
            onLike={onLike}
            isInWatchLater={isInWatchLater}
            onWatchLater={onWatchLater}
            onAddMarker={onAddMarker}
            onSaveToPlaylist={onSaveToPlaylist}
            isMobile={isMobilePlayer}
          />
        </div>
        <VideoDescription
          header={videoMeta ? <div className={styles.descriptionMeta}>{videoMeta}</div> : null}
          description={currentVideo.description}
          onTimecodeClick={onTimecodeClick}
          onYoutubeLinkClick={onYoutubeLinkClick}
          thumbnailUrl={currentVideo.thumbnailUrl}
        />
      </div>
    </div>
  )
}
