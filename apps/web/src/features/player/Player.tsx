import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { Video } from '@shared/schemas/video.schema'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useSettings } from '@/api/settings'
import { useLikeVideo, useUnlikeVideo, useUpdateVideoPosition } from '@/api/videos'
import { useAddVideoToPlaylist, usePlaylists } from '@/api/playlists'
import { useDeleteMarker, useMarkers } from '@/api/markers'
import { useToastStore } from '@/stores/toast-store'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import { ApiError } from '@/lib/api'
import { extractChapters } from '@/lib/description-parser'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count.js'
import { joinMetadata } from '@/lib/metadata.js'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { YouTubeEmbed } from './youtube-embed/YouTubeEmbed.js'
import { VideoDescription } from './video-description/VideoDescription'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import { PlayerSidePanel } from './PlayerSidePanel'
import { AddMarkerDialog } from './markers/AddMarkerDialog'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import styles from './Player.module.css'

export function Player() {
  const { t } = useTranslation()
  const {
    currentVideo,
    playerState,
    queue,
    currentPosition,
    isPlaying,
    setPlayerState,
    minimize,
    close,
    playNext,
    playPrev,
    savePosition,
    patchCurrentVideo,
    setIsPlaying,
    setTogglePlayback,
    setSeekTo,
    setGetCurrentTime,
    setGetDuration,
  } = usePlayerStore(
    useShallow((s) => ({
      currentVideo: s.currentVideo,
      playerState: s.playerState,
      queue: s.queue,
      currentPosition: s.currentPosition,
      isPlaying: s.isPlaying,
      setPlayerState: s.setPlayerState,
      minimize: s.minimize,
      close: s.close,
      playNext: s.playNext,
      playPrev: s.playPrev,
      savePosition: s.savePosition,
      patchCurrentVideo: s.patchCurrentVideo,
      setIsPlaying: s.setIsPlaying,
      setTogglePlayback: s.setTogglePlayback,
      setSeekTo: s.setSeekTo,
      setGetCurrentTime: s.setGetCurrentTime,
      setGetDuration: s.setGetDuration,
    })),
  )

  const isMobilePlayer = useMediaQuery('(max-width: 1015px)')
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()

  const [showCloseConfirm, setShowCloseConfirm] = useState(false)
  const [showAddMarker, setShowAddMarker] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const confirmDialogRef = useFocusTrap(showCloseConfirm)

  const push = useToastStore((s) => s.push)
  const { mutate: updateVideoPosition } = useUpdateVideoPosition()
  const { mutate: likeVideo, isPending: isLikePending } = useLikeVideo()
  const { mutate: unlikeVideo, isPending: isUnlikePending } = useUnlikeVideo()

  const restoredForVideoRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      setTogglePlayback(null)
      setSeekTo(null)
      setGetCurrentTime(null)
      setGetDuration(null)
    }
  }, [])

  useEffect(() => {
    restoredForVideoRef.current = null
  }, [currentVideo?.id])

  const handleStateChange = useCallback(
    (state: number) => {
      setIsPlaying(state === 1)
      if (state === 1 && restoredForVideoRef.current !== currentVideo?.id) {
        restoredForVideoRef.current = currentVideo?.id ?? null
        const savedPos = currentVideo?.savedPosition ?? 0
        const isAlreadyWatched = currentVideo?.watchedAt != null
        if (!isAlreadyWatched && savedPos > 0) {
          usePlayerStore.getState().seekTo(savedPos)
        }
      }
    },
    [setIsPlaying, currentVideo],
  )

  useEffect(() => {
    if (!isPlaying || !currentVideo) return
    const interval = setInterval(() => {
      const video = usePlayerStore.getState().currentVideo
      if (!video) return
      const pos = usePlayerStore.getState().getCurrentTime()
      if (pos > 0) {
        const rawDuration = usePlayerStore.getState().getDuration()
        const resolvedDuration = rawDuration > 0 ? Math.floor(rawDuration) : (video.duration ?? 0)
        const duration = resolvedDuration > 0 ? resolvedDuration : undefined
        savePosition(Math.floor(pos))
        updateVideoPosition({ videoId: video.id, position: Math.floor(pos), duration })
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [isPlaying, currentVideo?.id, savePosition, updateVideoPosition])

  const markersQuery = useMarkers(currentVideo?.id ?? null)
  const deleteMarkerMutation = useDeleteMarker()

  const handleDeleteMarker = useCallback(
    (markerId: number) => {
      if (!currentVideo) return
      deleteMarkerMutation.mutate(
        { videoId: currentVideo.id, markerId },
        {
          onSuccess: () => push(t('toast.markerDeleted'), 'success'),
          onError: () => push(t('common.error'), 'error'),
        },
      )
    },
    [currentVideo, deleteMarkerMutation, push, t],
  )

  const handleClose = useCallback(() => {
    if (queue.length > 1) {
      setShowCloseConfirm(true)
      return
    }
    close()
  }, [queue.length, close])

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false)
    close()
  }, [close])

  const handleFullscreen = useCallback(
    () => setPlayerState(PLAYER_STATE.FULLSCREEN),
    [setPlayerState],
  )
  const handleMinimize = useCallback(() => minimize(), [minimize])

  const { data: settings } = useSettings()
  const playbackRate = settings?.defaultPlaybackSpeed ?? 1

  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()
  const [showPlaylistSelector, setShowPlaylistSelector] = useState(false)
  const [queueSaveVideo, setQueueSaveVideo] = useState<Video | null>(null)

  const handleWatchLater = useCallback(() => {
    if (!currentVideo) return
    const watchLater = playlists.find((p) => p.type === 'WATCH_LATER')
    if (!watchLater) {
      push(t('common.error'), 'error')
      return
    }
    addVideoToPlaylist(
      { playlistSlug: watchLater.slug, videoId: currentVideo.id },
      {
        onSuccess: () =>
          push(t('toast.addedToWatchLater'), 'success', currentVideo.thumbnailUrl ?? undefined),
        onError: (error: Error) => {
          if (error instanceof ApiError && error.status === 409) {
            push(t('toast.alreadyInWatchLater'), 'success', currentVideo.thumbnailUrl ?? undefined)
          } else {
            push(t('common.error'), 'error')
          }
        },
      },
    )
  }, [currentVideo, playlists, addVideoToPlaylist, push, t])

  const handleLike = useCallback(() => {
    if (!currentVideo) return
    const wasLiked = currentVideo.isLiked
    patchCurrentVideo({ isLiked: !wasLiked })
    if (wasLiked) {
      unlikeVideo(currentVideo.id, {
        onSuccess: () =>
          push(t('toast.unliked'), 'success', currentVideo.thumbnailUrl ?? undefined),
        onError: () => {
          patchCurrentVideo({ isLiked: wasLiked })
          push(t('common.error'), 'error')
        },
      })
    } else {
      likeVideo(currentVideo.id, {
        onSuccess: () => push(t('toast.liked'), 'success', currentVideo.thumbnailUrl ?? undefined),
        onError: (error: Error) => {
          if (error instanceof ApiError && error.status === 409) {
            push(t('toast.liked'), 'success', currentVideo.thumbnailUrl ?? undefined)
          } else {
            patchCurrentVideo({ isLiked: wasLiked })
            push(t('common.error'), 'error')
          }
        },
      })
    }
  }, [currentVideo, patchCurrentVideo, likeVideo, unlikeVideo, push, t])

  const handleQueueWatchLater = useCallback(
    (video: Video) => {
      const watchLater = playlists.find((p) => p.type === 'WATCH_LATER')
      if (!watchLater) {
        push(t('common.error'), 'error')
        return
      }
      addVideoToPlaylist(
        { playlistSlug: watchLater.slug, videoId: video.id },
        {
          onSuccess: () =>
            push(t('toast.addedToWatchLater'), 'success', video.thumbnailUrl ?? undefined),
          onError: (error: Error) => {
            if (error instanceof ApiError && error.status === 409) {
              push(t('toast.alreadyInWatchLater'), 'success', video.thumbnailUrl ?? undefined)
            } else {
              push(t('common.error'), 'error')
            }
          },
        },
      )
    },
    [playlists, addVideoToPlaylist, push, t],
  )

  const handleQueueSaveToPlaylist = useCallback(
    (video: Video) => {
      setQueueSaveVideo(video)
    },
    [setQueueSaveVideo],
  )

  const handleTimecodeClick = useCallback((seconds: number) => {
    usePlayerStore.getState().seekTo(seconds)
  }, [])

  const handleSuggestionPlay = useCallback((video: Video) => {
    usePlayerStore.getState().play(video)
  }, [])

  const handleSuggestionAddToQueue = useCallback((video: Video) => {
    usePlayerStore.getState().addToQueue(video)
  }, [])

  const chapters = useMemo(
    () => extractChapters(currentVideo?.description ?? ''),
    [currentVideo?.description],
  )

  useEffect(() => {
    setVideoError(false)
  }, [currentVideo?.id])

  const [isEntering, setIsEntering] = useState(true)
  useEffect(() => {
    const id = requestAnimationFrame(() => setIsEntering(false))
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    if (playerState === PLAYER_STATE.FULLSCREEN) {
      containerRef.current?.focus()
    }
  }, [playerState])

  useEffect(() => {
    if (playerState === PLAYER_STATE.FULLSCREEN) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [playerState])

  useEffect(() => {
    if (playerState === PLAYER_STATE.HIDDEN) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        if (showCloseConfirm) {
          setShowCloseConfirm(false)
          return
        }
        if (playerState === PLAYER_STATE.FULLSCREEN) handleMinimize()
        else handleClose()
      }
      if (e.key === 'i' && !e.defaultPrevented) {
        const tag = (e.target as HTMLElement).tagName
        if (
          tag !== 'INPUT' &&
          tag !== 'TEXTAREA' &&
          tag !== 'SELECT' &&
          !(e.target as HTMLElement).isContentEditable
        ) {
          if (playerState === PLAYER_STATE.FULLSCREEN) handleMinimize()
          else if (playerState === PLAYER_STATE.MINI) handleFullscreen()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [playerState, showCloseConfirm, handleClose, handleMinimize])

  if (!currentVideo || playerState === PLAYER_STATE.HIDDEN) return null

  return (
    <div
      ref={containerRef}
      className={`${styles.container}${isEntering ? ` ${styles.entering}` : ''}`}
      data-state={playerState}
      role="region"
      aria-label={t('player.regionLabel')}
      tabIndex={-1}
    >
      <div className={styles.videoSection}>
        <div className={styles.videoWrapper}>
          <YouTubeEmbed
            videoId={currentVideo.youtubeId}
            playbackRate={playbackRate}
            onEnd={playNext}
            onStateChange={handleStateChange}
            onPlayerReady={({ togglePlayPause, seekTo, getCurrentTime, getDuration }) => {
              setTogglePlayback(togglePlayPause)
              setSeekTo(seekTo)
              setGetCurrentTime(getCurrentTime)
              setGetDuration(getDuration)
            }}
            onMaxRetriesReached={() => {
              if (currentPosition < queue.length - 1) playNext()
              else setVideoError(true)
            }}
          />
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
            </div>
          )}
          {currentPosition > 0 && (
            <IconButton
              variant="transparent"
              size="lg"
              className={styles.prevButton}
              onClick={playPrev}
              label={t('player.prevVideo')}
              icon="skip-prev"
            />
          )}
          {currentPosition < queue.length - 1 && (
            <IconButton
              variant="transparent"
              size="lg"
              className={styles.nextButton}
              onClick={playNext}
              label={t('player.nextVideo')}
              icon="skip-next"
            />
          )}
        </div>

        <IconButton
          variant="transparent"
          size="md"
          className={styles.expandButton}
          onClick={handleFullscreen}
          label={t('player.fullscreen')}
          icon="fullscreen"
        />

        <IconButton
          variant="transparent"
          size="md"
          className={styles.minimizeButton}
          onClick={handleMinimize}
          label={t('player.minimize')}
          icon="minimize"
        />

        <IconButton
          variant="transparent"
          size="md"
          className={styles.closeButton}
          onClick={handleClose}
          label={t('player.close')}
          icon="close"
        />

        <div className={styles.videoInfo}>
          <div className={styles.videoTitle}>{currentVideo.title}</div>
          <div className={styles.channelRow}>
            <div className={styles.channelInfo}>
              <ChannelAvatar
                name={currentVideo.channelName}
                avatarUrl={currentVideo.channelAvatarUrl}
                className={styles.channelAvatar}
              />
              <ChannelNameLink
                channelName={currentVideo.channelName}
                channelYoutubeId={currentVideo.channelYoutubeId}
                channelYoutubeUrl={currentVideo.channelYoutubeUrl}
                onNavigate={navigateToChannel}
                className={styles.channelName}
                ariaLabel={t('player.goToChannel', { name: currentVideo.channelName })}
              />
            </div>
            <div className={styles.channelActions}>
              <IconButton
                variant="transparent"
                className={styles.iconButton}
                label={t('player.addMarker')}
                onClick={() => {
                  if (usePlayerStore.getState().isPlaying) {
                    usePlayerStore.getState().togglePlayback()
                  }
                  setShowAddMarker(true)
                }}
                icon="marker"
              />
              <IconButton
                variant="transparent"
                className={`${styles.iconButton}${currentVideo.isLiked ? ` ${styles.iconButtonActive}` : ''}`}
                label={currentVideo.isLiked ? t('player.unlike') : t('player.like')}
                onClick={handleLike}
                disabled={isLikePending || isUnlikePending}
                icon={currentVideo.isLiked ? 'like-filled' : 'like'}
              />
              <IconButton
                variant="transparent"
                className={styles.iconButton}
                label={t('videoCard.watchLaterTitle')}
                onClick={handleWatchLater}
                icon="watch-later"
              />
              <IconButton
                variant="transparent"
                className={styles.iconButton}
                label={t('player.saveToPlaylist')}
                onClick={() => setShowPlaylistSelector(true)}
                icon="save-to-playlist"
              />
            </div>
          </div>
          <div className={styles.videoMeta}>
            {joinMetadata([
              currentVideo.viewCount != null ? formatViewCount(currentVideo.viewCount, t) : null,
              formatRelativeDate(currentVideo.publishedAt, t),
            ])}
          </div>
          {isMobilePlayer ? (
            <CollapsibleSection title={t('player.description')} defaultExpanded={false}>
              <VideoDescription
                description={currentVideo.description}
                onTimecodeClick={handleTimecodeClick}
              />
            </CollapsibleSection>
          ) : (
            <VideoDescription
              description={currentVideo.description}
              onTimecodeClick={handleTimecodeClick}
            />
          )}
        </div>
      </div>

      <div className={styles.miniControls}>
        <div className={styles.miniTitle}>{currentVideo.title}</div>
        {queue.length > 1 && (
          <span className={styles.queueInfo}>
            {t('player.queuePosition', { current: currentPosition + 1, total: queue.length })}
          </span>
        )}
        <IconButton
          variant="transparent"
          className={styles.controlButton}
          onClick={handleClose}
          label={t('player.close')}
          icon="close"
        />
      </div>

      <div className={styles.sideColumn}>
        <PlayerSidePanel
          currentVideoId={currentVideo.id}
          chapters={chapters}
          markers={markersQuery.data ?? []}
          onChapterClick={handleTimecodeClick}
          onMarkerClick={handleTimecodeClick}
          onDeleteMarker={handleDeleteMarker}
          onPlayVideo={handleSuggestionPlay}
          onAddToQueue={handleSuggestionAddToQueue}
          onWatchLater={handleQueueWatchLater}
          onSaveToPlaylist={handleQueueSaveToPlaylist}
          isMobile={isMobilePlayer}
        />
      </div>

      {showAddMarker && currentVideo && (
        <AddMarkerDialog videoId={currentVideo.id} onClose={() => setShowAddMarker(false)} />
      )}

      {showPlaylistSelector && currentVideo && (
        <PlaylistSelectorDialog
          videoId={currentVideo.id}
          videoTitle={currentVideo.title}
          videoThumbnailUrl={currentVideo.thumbnailUrl ?? undefined}
          onClose={() => setShowPlaylistSelector(false)}
        />
      )}

      {queueSaveVideo && (
        <PlaylistSelectorDialog
          videoId={queueSaveVideo.id}
          videoTitle={queueSaveVideo.title}
          videoThumbnailUrl={queueSaveVideo.thumbnailUrl ?? undefined}
          onClose={() => setQueueSaveVideo(null)}
        />
      )}

      {pendingChannel && (
        <SubscribeConfirmDialog
          channelName={pendingChannel.name}
          channelYoutubeId={pendingChannel.youtubeId}
          onClose={clearPendingChannel}
        />
      )}

      {showCloseConfirm && (
        <div
          ref={confirmDialogRef as React.RefObject<HTMLDivElement>}
          className={styles.confirmOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className={styles.confirmDialog}>
            <p id="confirm-title" className={styles.confirmMessage}>
              {t('player.closeConfirm')}
            </p>
            <div className={styles.confirmActions}>
              <button className={styles.confirmCancel} onClick={() => setShowCloseConfirm(false)}>
                {t('common.cancel')}
              </button>
              <button className={styles.confirmOk} onClick={handleConfirmClose}>
                {t('common.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
