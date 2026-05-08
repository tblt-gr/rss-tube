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
import { useUpdateVideoPosition, useLikeVideo, useUnlikeVideo } from '@/api/videos'
import { usePlaylists, useAddVideoToPlaylist } from '@/api/playlists'
import { useMarkers, useDeleteMarker } from '@/api/markers'
import { useToastStore } from '@/stores/toast-store'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import { ApiError } from '@/lib/api'
import { extractChapters } from '@/lib/description-parser'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count'
import { Icon } from '@/components/ui/icon/Icon'
import { YouTubeEmbed } from './youtube-embed/YouTubeEmbed'
import { VideoDescription } from './video-description/VideoDescription'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import { PlayerSidePanel } from './PlayerSidePanel'
import { AddMarkerDialog } from './markers/AddMarkerDialog'
import styles from './Player.module.css'

function ChannelAvatar({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const initial = name.charAt(0).toUpperCase()
  if (avatarUrl?.startsWith('https://')) {
    return <img src={avatarUrl} alt={name} className={styles.channelAvatar} aria-hidden="true" />
  }
  return (
    <div className={styles.channelAvatar} aria-hidden="true">
      {initial}
    </div>
  )
}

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
    })),
  )

  const isMobilePlayer = useMediaQuery('(max-width: 1015px)')
  const { navigateToChannel, pendingChannel, clearPendingChannel } = useChannelNavigateWithSubscribeCheck()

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
        if (savedPos > 0) {
          if (currentVideo?.duration != null && savedPos >= currentVideo.duration) {
            updateVideoPosition({ videoId: currentVideo.id, position: 0 })
            savePosition(0)
            playNext()
          } else {
            usePlayerStore.getState().seekTo(savedPos)
          }
        }
      }
    },
    [setIsPlaying, currentVideo, playNext, savePosition, updateVideoPosition],
  )

  useEffect(() => {
    if (!isPlaying || !currentVideo) return
    const interval = setInterval(() => {
      const pos = usePlayerStore.getState().getCurrentTime()
      if (pos > 0) {
        savePosition(Math.floor(pos))
        updateVideoPosition({ videoId: currentVideo.id, position: Math.floor(pos) })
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

  const handleFullscreen = useCallback(() => setPlayerState(PLAYER_STATE.FULLSCREEN), [setPlayerState])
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
        onSuccess: () => push(t('toast.unliked'), 'success', currentVideo.thumbnailUrl ?? undefined),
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
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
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
              onPlayerReady={({ togglePlayPause, seekTo, getCurrentTime }) => {
                setTogglePlayback(togglePlayPause)
                setSeekTo(seekTo)
                setGetCurrentTime(getCurrentTime)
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
            <button
              className={styles.prevButton}
              onClick={playPrev}
              aria-label={t('player.prevVideo')}
            >
              <Icon name="skip-prev" aria-hidden />
            </button>
          )}
          {currentPosition < queue.length - 1 && (
            <button
              className={styles.nextButton}
              onClick={playNext}
              aria-label={t('player.nextVideo')}
            >
              <Icon name="skip-next" aria-hidden />
            </button>
          )}
        </div>

        <button
          className={styles.expandButton}
          onClick={handleFullscreen}
          aria-label={t('player.fullscreen')}
        >
          <Icon name="fullscreen" aria-hidden />
        </button>

        <button
          className={styles.minimizeButton}
          onClick={handleMinimize}
          aria-label={t('player.minimize')}
        >
          <Icon name="minimize" width={48} height={48} aria-hidden />
        </button>

        <button className={styles.closeButton} onClick={handleClose} aria-label={t('player.close')}>
          <Icon name="close" aria-hidden />
        </button>

        <div className={styles.videoInfo}>
          <div className={styles.videoTitle}>{currentVideo.title}</div>
          <div className={styles.channelRow}>
            <div className={styles.channelInfo}>
              <ChannelAvatar name={currentVideo.channelName} avatarUrl={currentVideo.channelAvatarUrl} />
              {currentVideo.channelYoutubeId != null ? (
                <button
                  type="button"
                  className={styles.channelName}
                  aria-label={t('player.goToChannel', { name: currentVideo.channelName })}
                  onClick={() => navigateToChannel(currentVideo.channelYoutubeId!, currentVideo.channelName)}
                >
                  {currentVideo.channelName}
                </button>
              ) : currentVideo.channelYoutubeUrl ? (
                <a
                  className={styles.channelName}
                  href={currentVideo.channelYoutubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {currentVideo.channelName}
                </a>
              ) : (
                <span className={styles.channelName}>{currentVideo.channelName}</span>
              )}
            </div>
            <div className={styles.channelActions}>
              <button
                className={styles.iconButton}
                aria-label={t('player.addMarker')}
                onClick={() => {
                  if (usePlayerStore.getState().isPlaying) {
                    usePlayerStore.getState().togglePlayback()
                  }
                  setShowAddMarker(true)
                }}
              >
                <Icon name="marker" aria-hidden />
              </button>
              <button
                className={`${styles.iconButton}${currentVideo.isLiked ? ` ${styles.iconButtonActive}` : ''}`}
                aria-label={currentVideo.isLiked ? t('player.unlike') : t('player.like')}
                onClick={handleLike}
                disabled={isLikePending || isUnlikePending}
              >
                <Icon name={currentVideo.isLiked ? 'like-filled' : 'like'} aria-hidden />
              </button>
              <button
                className={styles.iconButton}
                aria-label={t('videoCard.watchLaterTitle')}
                onClick={handleWatchLater}
              >
                <Icon name="watch-later" aria-hidden />
              </button>
              <button
                className={styles.iconButton}
                aria-label={t('player.saveToPlaylist')}
                onClick={() => setShowPlaylistSelector(true)}
              >
                <Icon name="save-to-playlist" aria-hidden />
              </button>
            </div>
          </div>
          <div className={styles.videoMeta}>
            {currentVideo.viewCount != null && `${formatViewCount(currentVideo.viewCount, t)} · `}
            {formatRelativeDate(currentVideo.publishedAt, t)}
          </div>
          {isMobilePlayer ? (
            <CollapsibleSection title={t('player.description')} defaultExpanded={false}>
              <VideoDescription description={currentVideo.description} onTimecodeClick={handleTimecodeClick} />
            </CollapsibleSection>
          ) : (
            <VideoDescription description={currentVideo.description} onTimecodeClick={handleTimecodeClick} />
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
        <button
          className={styles.controlButton}
          onClick={handleClose}
          aria-label={t('player.close')}
        >
          <Icon name="close" aria-hidden />
        </button>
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
