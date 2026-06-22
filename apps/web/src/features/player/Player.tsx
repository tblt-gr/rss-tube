import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { ErrorCode } from '@shared/errors'
import type { Video } from '@shared/schemas/video.schema'
import type { Marker } from '@shared/schemas/marker.schema'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useSettings } from '@/api/settings'
import { useLikeVideo, useUnlikeVideo, useUpdateVideoPosition } from '@/api/videos'
import { useCreateMarker, useDeleteMarker, useMarkers } from '@/api/markers'
import { useCloseWatchSession, useHeartbeatSession, useOpenWatchSession } from '@/api/history'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { ApiError } from '@/lib/api'
import { extractChapters } from '@/lib/description-parser'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count'
import { joinMetadata } from '@/lib/metadata'
import { Button } from '@/components/ui/button/Button'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { YouTubeEmbed } from './youtube-embed/YouTubeEmbed'
import { VideoDescription } from './video-description/VideoDescription'
import videoDescriptionStyles from './video-description/VideoDescription.module.css'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import { PlayerSidePanel } from './PlayerSidePanel'
import { QueuePanel } from './queue/QueuePanel'
import { MarkerDialog } from './markers/MarkerDialog'
import { DeleteVideoDialog } from './DeleteVideoDialog'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { useVideoActions } from '@/hooks/use-video-actions'
import { useDraggableCorner } from '@/hooks/use-draggable-corner'
import styles from './Player.module.css'

export function Player() {
  const { t } = useTranslation()
  const {
    currentVideo,
    playerState,
    queue,
    currentPosition,
    queueSourceName,
    isPlaying,
    setPlayerState,
    minimize,
    miniCorner,
    setMiniCorner,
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
    removeFromQueue,
  } = usePlayerStore(
    useShallow((s) => ({
      currentVideo: s.currentVideo,
      playerState: s.playerState,
      queue: s.queue,
      currentPosition: s.currentPosition,
      queueSourceName: s.queueSourceName,
      isPlaying: s.isPlaying,
      setPlayerState: s.setPlayerState,
      minimize: s.minimize,
      miniCorner: s.miniCorner,
      setMiniCorner: s.setMiniCorner,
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
      removeFromQueue: s.removeFromQueue,
    })),
  )

  const isMobilePlayer = useMediaQuery('(max-width: 1015px)')
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()

  const [showCloseConfirm, setShowCloseConfirm] = useState(false)
  const [showAddMarker, setShowAddMarker] = useState(false)
  const [editingMarker, setEditingMarker] = useState<Marker | null>(null)
  const [showMiniQueue, setShowMiniQueue] = useState(false)
  const [isMiniQueueTransitioning, setIsMiniQueueTransitioning] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [currentPlayback, setCurrentPlayback] = useState<{
    videoId: number
    seconds: number
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const pauseAfterLoadRef = useRef(false)

  const push = useToastStore((s) => s.push)
  const { mutate: updateVideoPosition } = useUpdateVideoPosition()
  const { mutate: likeVideo, isPending: isLikePending } = useLikeVideo()
  const { mutate: unlikeVideo, isPending: isUnlikePending } = useUnlikeVideo()

  const { data: settings } = useSettings()

  const restoredForVideoRef = useRef<number | null>(null)
  const activeSessionIdRef = useRef<number | null>(null)
  const watchedDurationRef = useRef<number>(0)

  const { mutateAsync: openWatchSession } = useOpenWatchSession()
  const { mutate: heartbeatSession } = useHeartbeatSession()
  const { mutate: closeWatchSession } = useCloseWatchSession()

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

  useEffect(() => {
    let cancelledClosePayload: {
      position: number
      watchedDuration: number
    } | null = null
    if (activeSessionIdRef.current !== null) {
      const sessionId = activeSessionIdRef.current
      const pos = usePlayerStore.getState().getCurrentTime()
      closeWatchSession(
        {
          sessionId,
          position: Math.max(0, Math.floor(pos)),
          watchedDuration: watchedDurationRef.current,
        },
        { onError: () => {} },
      )
      activeSessionIdRef.current = null
    }
    watchedDurationRef.current = 0
    if (currentVideo != null) {
      void openWatchSession({ videoId: currentVideo.id })
        .then((data) => {
          if (cancelledClosePayload !== null) {
            closeWatchSession(
              { sessionId: data.id, ...cancelledClosePayload },
              { onError: () => {} },
            )
            return
          }
          activeSessionIdRef.current = data.id
        })
        .catch(() => {})
    }
    return () => {
      if (currentVideo != null) {
        const pos = usePlayerStore.getState().getCurrentTime()
        cancelledClosePayload = {
          position: Math.max(0, Math.floor(pos)),
          watchedDuration: watchedDurationRef.current,
        }
      }
    }
  }, [currentVideo?.id, openWatchSession, closeWatchSession])

  const handleStateChange = useCallback(
    (state: number) => {
      setIsPlaying(state === 1)
      if (state === 1 && pauseAfterLoadRef.current) {
        pauseAfterLoadRef.current = false
        usePlayerStore.getState().togglePlayback()
        if (restoredForVideoRef.current !== currentVideo?.id) {
          restoredForVideoRef.current = currentVideo?.id ?? null
          const startPos = usePlayerStore.getState().consumePendingStart()
          if (startPos !== null) {
            usePlayerStore.getState().seekTo(startPos)
          } else {
            const savedPos = currentVideo?.savedPosition ?? 0
            const isAlreadyWatched = currentVideo?.watchedAt != null
            if (!isAlreadyWatched && savedPos > 0) {
              usePlayerStore.getState().seekTo(savedPos)
            }
          }
        }
        return
      }
      if (state === 1 && restoredForVideoRef.current !== currentVideo?.id) {
        restoredForVideoRef.current = currentVideo?.id ?? null
        const startPos = usePlayerStore.getState().consumePendingStart()
        if (startPos !== null) {
          usePlayerStore.getState().seekTo(startPos)
        } else {
          const savedPos = currentVideo?.savedPosition ?? 0
          const isAlreadyWatched = currentVideo?.watchedAt != null
          if (!isAlreadyWatched && savedPos > 0) {
            usePlayerStore.getState().seekTo(savedPos)
          }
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
      watchedDurationRef.current += 5
      if (activeSessionIdRef.current !== null) {
        const sessionId = activeSessionIdRef.current
        const pos = usePlayerStore.getState().getCurrentTime()
        heartbeatSession(
          {
            sessionId,
            position: Math.max(0, Math.floor(pos)),
            watchedDuration: watchedDurationRef.current,
          },
          { onError: () => {} },
        )
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [isPlaying, currentVideo?.id, savePosition, updateVideoPosition, heartbeatSession])

  const handlePlaybackEnd = useCallback(() => {
    const video = usePlayerStore.getState().currentVideo
    if (video) {
      const rawDuration = usePlayerStore.getState().getDuration()
      const rawPosition = usePlayerStore.getState().getCurrentTime()
      const resolvedDuration = rawDuration > 0 ? Math.floor(rawDuration) : (video.duration ?? 0)
      const fallbackPosition = rawPosition > 0 ? Math.floor(rawPosition) : resolvedDuration
      const duration =
        resolvedDuration > 0
          ? resolvedDuration
          : fallbackPosition > 0
            ? fallbackPosition
            : undefined
      const position = duration ?? Math.max(0, Math.floor(rawPosition))

      if (position > 0) {
        savePosition(position)
        updateVideoPosition({
          videoId: video.id,
          position,
          ...(duration != null ? { duration } : {}),
          hideFromFeedOnWatched: settings?.hideWatchedGlobal === true,
        })
      }

      if (activeSessionIdRef.current !== null) {
        const sessionId = activeSessionIdRef.current
        closeWatchSession(
          {
            sessionId,
            position,
            watchedDuration: watchedDurationRef.current,
            ...(duration != null ? { videoDuration: duration } : {}),
          },
          { onError: () => {} },
        )
        activeSessionIdRef.current = null
      }
    }

    playNext()
  }, [playNext, savePosition, settings?.hideWatchedGlobal, updateVideoPosition, closeWatchSession])

  useEffect(() => {
    if (!currentVideo) {
      setCurrentPlayback(null)
      return
    }

    const videoId = currentVideo.id
    const updatePlaybackSeconds = () => {
      const pos = usePlayerStore.getState().getCurrentTime()
      setCurrentPlayback({ videoId, seconds: Math.max(0, Math.floor(pos)) })
    }

    updatePlaybackSeconds()
    const interval = setInterval(updatePlaybackSeconds, 500)
    return () => clearInterval(interval)
  }, [currentVideo?.id])

  const markersQuery = useMarkers(currentVideo?.id ?? null)
  const deleteMarkerMutation = useDeleteMarker()
  const { mutate: createMarker } = useCreateMarker()

  const handleDeleteMarker = useCallback(
    (markerId: number) => {
      if (!currentVideo) return
      const marker = markersQuery.data?.find((m) => m.id === markerId)
      deleteMarkerMutation.mutate(
        { videoId: currentVideo.id, markerId },
        {
          onSuccess: () =>
            push(
              t('toast.markerDeleted'),
              'success',
              currentVideo.thumbnailUrl ?? undefined,
              currentVideo.title,
              marker
                ? {
                    label: t('toast.undo'),
                    onClick: () =>
                      createMarker({
                        videoId: currentVideo.id,
                        dto: { position: marker.position, note: marker.note ?? undefined },
                      }),
                  }
                : undefined,
              HIDE_TOAST_DURATION,
            ),
          onError: () => push(t('common.error'), 'error'),
        },
      )
    },
    [currentVideo, deleteMarkerMutation, markersQuery.data, createMarker, push, t],
  )

  const handleClose = useCallback(() => {
    if (queue.length > 1) {
      setShowCloseConfirm(true)
      return
    }
    if (activeSessionIdRef.current !== null) {
      const sessionId = activeSessionIdRef.current
      const pos = usePlayerStore.getState().getCurrentTime()
      closeWatchSession(
        {
          sessionId,
          position: Math.max(0, Math.floor(pos)),
          watchedDuration: watchedDurationRef.current,
        },
        { onError: () => {} },
      )
      activeSessionIdRef.current = null
    }
    close()
  }, [queue.length, close, closeWatchSession])

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false)
    if (activeSessionIdRef.current !== null) {
      const sessionId = activeSessionIdRef.current
      const pos = usePlayerStore.getState().getCurrentTime()
      closeWatchSession(
        {
          sessionId,
          position: Math.max(0, Math.floor(pos)),
          watchedDuration: watchedDurationRef.current,
        },
        { onError: () => {} },
      )
      activeSessionIdRef.current = null
    }
    close()
  }, [close, closeWatchSession])

  const handleFullscreen = useCallback(
    () => setPlayerState(PLAYER_STATE.FULLSCREEN),
    [setPlayerState],
  )
  const handleMinimize = useCallback(() => minimize(), [minimize])

  const playbackRate = settings?.defaultPlaybackSpeed ?? 1

  const {
    handleWatchLater: handleVideoWatchLater,
    handleSaveToPlaylist,
    playlistSelectorDialog,
  } = useVideoActions()

  const handleWatchLater = useCallback(() => {
    if (!currentVideo) return
    handleVideoWatchLater(currentVideo)
  }, [currentVideo, handleVideoWatchLater])

  const handleLike = useCallback(() => {
    if (!currentVideo) return
    const wasLiked = currentVideo.isLiked
    patchCurrentVideo({ isLiked: !wasLiked })
    if (wasLiked) {
      unlikeVideo(currentVideo.id, {
        onSuccess: () =>
          push(
            t('toast.unliked'),
            'success',
            currentVideo.thumbnailUrl ?? undefined,
            currentVideo.title,
          ),
        onError: (error: Error) => {
          if (
            error instanceof ApiError &&
            (error.status === 404 || error.code === ErrorCode.PLAYLIST_VIDEO_NOT_FOUND)
          ) {
            push(
              t('toast.unliked'),
              'success',
              currentVideo.thumbnailUrl ?? undefined,
              currentVideo.title,
            )
          } else {
            patchCurrentVideo({ isLiked: wasLiked })
            push(t('common.error'), 'error')
          }
        },
      })
    } else {
      likeVideo(currentVideo.id, {
        onSuccess: () =>
          push(
            t('toast.liked'),
            'success',
            currentVideo.thumbnailUrl ?? undefined,
            currentVideo.title,
          ),
        onError: (error: Error) => {
          if (error instanceof ApiError && error.status === 409) {
            push(
              t('toast.liked'),
              'success',
              currentVideo.thumbnailUrl ?? undefined,
              currentVideo.title,
            )
          } else {
            patchCurrentVideo({ isLiked: wasLiked })
            push(t('common.error'), 'error')
          }
        },
      })
    }
  }, [currentVideo, patchCurrentVideo, likeVideo, unlikeVideo, push, t])

  const handleDeleteSuccess = useCallback(() => {
    if (!currentVideo) return
    const isLast = currentPosition === queue.length - 1 && queue.length > 1
    if (isLast) pauseAfterLoadRef.current = true
    removeFromQueue(currentVideo.id)
    setShowDeleteConfirm(false)
  }, [currentVideo, currentPosition, queue.length, removeFromQueue])

  const handleTimecodeClick = useCallback((seconds: number) => {
    usePlayerStore.getState().seekTo(seconds)
  }, [])

  const handleSuggestionPlay = useCallback((video: Video) => {
    usePlayerStore.getState().queueNext(video)
  }, [])

  const handleSuggestionAddToQueue = useCallback(
    (video: Video) => {
      usePlayerStore.getState().addToQueue(video)
      push(t('toast.addedToQueue'), 'success', video.thumbnailUrl ?? undefined, video.title)
    },
    [push, t],
  )
  const handleEditMarker = useCallback((marker: Marker) => {
    if (usePlayerStore.getState().isPlaying) {
      usePlayerStore.getState().togglePlayback()
    }
    setEditingMarker(marker)
  }, [])

  const chapters = useMemo(
    () => extractChapters(currentVideo?.description ?? ''),
    [currentVideo?.description],
  )
  const activeChapterSeconds = useMemo(() => {
    if (!currentVideo || currentPlayback?.videoId !== currentVideo.id) return null

    let activeSeconds: number | null = null
    for (const chapter of chapters) {
      if (chapter.seconds <= currentPlayback.seconds) {
        activeSeconds = chapter.seconds
      }
    }
    return activeSeconds
  }, [chapters, currentPlayback, currentVideo])
  const videoMeta = currentVideo
    ? joinMetadata([
        currentVideo.viewCount != null ? formatViewCount(currentVideo.viewCount, t) : null,
        formatRelativeDate(currentVideo.publishedAt, t),
      ])
    : null

  useEffect(() => {
    setVideoError(false)
  }, [currentVideo?.id])

  useEffect(() => {
    if (!currentVideo) pauseAfterLoadRef.current = false
  }, [currentVideo])

  const [isEntering, setIsEntering] = useState(true)
  useEffect(() => {
    const id = requestAnimationFrame(() => setIsEntering(false))
    return () => cancelAnimationFrame(id)
  }, [])

  const isMini = playerState === PLAYER_STATE.MINI
  const {
    style: dragStyle,
    onPointerDown: dragPointerDown,
    isDragging,
  } = useDraggableCorner(miniCorner, setMiniCorner, isMini)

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

  useEffect(() => {
    if (playerState !== PLAYER_STATE.MINI || queue.length <= 1) {
      setShowMiniQueue(false)
      setIsMiniQueueTransitioning(false)
    }
  }, [playerState, queue.length])

  if (!currentVideo || playerState === PLAYER_STATE.HIDDEN) return null

  const hasMiniQueue = playerState === PLAYER_STATE.MINI && queue.length > 1

  return (
    <div
      ref={containerRef}
      className={`${styles.container}${isEntering ? ` ${styles.entering}` : ''}${isDragging ? ` ${styles.dragging}` : ''}`}
      data-state={playerState}
      data-mini-queue-open={showMiniQueue ? 'true' : undefined}
      role="region"
      aria-label={t('player.regionLabel')}
      tabIndex={-1}
      style={isMini ? dragStyle : undefined}
      onPointerDown={isMini ? dragPointerDown : undefined}
    >
      <div className={`${styles.videoSection}${!isPlaying ? ` ${styles.controlsVisible}` : ''}`}>
        <div
          className={styles.videoWrapper}
          style={isDragging ? { pointerEvents: 'none' } : undefined}
        >
          <YouTubeEmbed
            videoId={currentVideo.youtubeId}
            playbackRate={playbackRate}
            onEnd={handlePlaybackEnd}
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
              <button
                className={styles.deleteVideoButton}
                onClick={() => setShowDeleteConfirm(true)}
              >
                {t('player.deleteVideo')}
              </button>
            </div>
          )}
          {showDeleteConfirm && currentVideo && (
            <DeleteVideoDialog
              videoId={currentVideo.id}
              videoTitle={currentVideo.title}
              videoThumbnailUrl={currentVideo.thumbnailUrl ?? undefined}
              onClose={() => setShowDeleteConfirm(false)}
              onSuccess={handleDeleteSuccess}
            />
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
          <div className={styles.videoTitle} title={currentVideo.title}>
            {currentVideo.title}
          </div>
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
                className={`${styles.iconButton}${currentVideo.isLiked ? ` ${styles.iconButtonActive}` : ''}`}
                label={currentVideo.isLiked ? t('player.unlike') : t('player.like')}
                onClick={handleLike}
                disabled={isLikePending || isUnlikePending}
                icon={currentVideo.isLiked ? 'like-filled' : 'like'}
              />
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
                className={styles.iconButton}
                label={t('videoCard.watchLaterTitle')}
                onClick={handleWatchLater}
                icon="watch-later"
              />
              <Button
                variant="transparent"
                className={styles.saveToPlaylistButton}
                onClick={() => handleSaveToPlaylist(currentVideo)}
                icon="save-to-playlist"
              >
                {t('player.saveToPlaylist')}
              </Button>
            </div>
          </div>
          {isMobilePlayer ? (
            <CollapsibleSection title={t('player.description')} defaultExpanded={false}>
              <VideoDescription
                className={videoDescriptionStyles.noTopRadius}
                header={
                  videoMeta ? <div className={styles.descriptionMeta}>{videoMeta}</div> : null
                }
                description={currentVideo.description}
                onTimecodeClick={handleTimecodeClick}
              />
            </CollapsibleSection>
          ) : (
            <VideoDescription
              header={videoMeta ? <div className={styles.descriptionMeta}>{videoMeta}</div> : null}
              description={currentVideo.description}
              onTimecodeClick={handleTimecodeClick}
            />
          )}
        </div>
      </div>

      <div
        className={styles.miniControls}
        data-mini-queue-open={showMiniQueue ? 'true' : undefined}
        data-mini-queue-transition={isMiniQueueTransitioning ? 'true' : undefined}
        onTransitionEnd={(event) => {
          if (event.propertyName === 'height') {
            setIsMiniQueueTransitioning(false)
          }
        }}
      >
        <div className={styles.miniControlsHeader}>
          <div className={styles.miniInfo}>
            <div className={styles.miniTitle} title={currentVideo.title}>
              {currentVideo.title}
            </div>
            {queue.length > 1 && (
              <div className={styles.queueInfo}>
                {queueSourceName || t('player.queue')}
                {' · '}
                {t('player.queuePosition', { current: currentPosition + 1, total: queue.length })}
              </div>
            )}
          </div>
          {hasMiniQueue && (
            <IconButton
              variant="transparent"
              className={styles.controlButton}
              onClick={() => {
                setIsMiniQueueTransitioning(true)
                setShowMiniQueue((isOpen) => !isOpen)
              }}
              label={showMiniQueue ? t('player.hideQueue') : t('player.showQueue')}
              aria-expanded={showMiniQueue}
              icon={showMiniQueue ? 'chevron-down' : 'chevron-up'}
            />
          )}
        </div>

        {hasMiniQueue && showMiniQueue && (
          <div className={styles.miniQueuePanel}>
            <QueuePanel
              onWatchLater={handleVideoWatchLater}
              onSaveToPlaylist={handleSaveToPlaylist}
              bodyOnly
            />
          </div>
        )}
      </div>

      <div className={styles.sideColumn}>
        <PlayerSidePanel
          currentVideoId={currentVideo.id}
          chapters={chapters}
          activeChapterSeconds={activeChapterSeconds}
          markers={markersQuery.data ?? []}
          onChapterClick={handleTimecodeClick}
          onMarkerClick={handleTimecodeClick}
          onEditMarker={handleEditMarker}
          onDeleteMarker={handleDeleteMarker}
          onPlayVideo={handleSuggestionPlay}
          onAddToQueue={handleSuggestionAddToQueue}
          onWatchLater={handleVideoWatchLater}
          onSaveToPlaylist={handleSaveToPlaylist}
          isMobile={isMobilePlayer}
        />
      </div>

      {showAddMarker && currentVideo && (
        <MarkerDialog
          videoId={currentVideo.id}
          thumbnailUrl={currentVideo.thumbnailUrl ?? undefined}
          videoTitle={currentVideo.title}
          onClose={() => setShowAddMarker(false)}
        />
      )}

      {editingMarker && currentVideo && (
        <MarkerDialog
          videoId={currentVideo.id}
          thumbnailUrl={currentVideo.thumbnailUrl ?? undefined}
          marker={editingMarker}
          onClose={() => setEditingMarker(null)}
        />
      )}

      {playlistSelectorDialog}

      {pendingChannel && (
        <SubscribeConfirmDialog
          channelName={pendingChannel.name}
          channelYoutubeId={pendingChannel.youtubeId}
          onClose={clearPendingChannel}
        />
      )}

      {showCloseConfirm && (
        <Dialog
          title={t('player.closeConfirm')}
          onClose={() => setShowCloseConfirm(false)}
          buttons={[
            {
              label: t('common.cancel'),
              onClick: () => setShowCloseConfirm(false),
              variant: 'ghost',
            },
            { label: t('common.confirm'), onClick: handleConfirmClose, variant: 'primary' },
          ]}
        />
      )}
    </div>
  )
}
