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
import { usePlaylists, usePlaylistsContainingVideo } from '@/api/playlists'
import { useLikeVideo, useUnlikeVideo, useUpdateVideoPosition } from '@/api/videos'
import { useCreateMarker, useDeleteMarker, useMarkers } from '@/api/markers'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { ApiError } from '@/lib/api'
import { extractChapters } from '@/lib/description-parser'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count'
import { joinMetadata } from '@/lib/metadata'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { YouTubeEmbed } from '@/features/player/youtube-embed/YouTubeEmbed'
import { VideoDescription } from '@/features/player/video-description/VideoDescription'
import videoDescriptionStyles from './video-description/VideoDescription.module.css'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import { PlayerSidePanel } from '@/features/player/PlayerSidePanel'
import { ChannelActions } from '@/features/player/ChannelActions'
import { ChannelSubscriptionButton } from '@/features/player/ChannelSubscriptionButton'
import { QueuePanel } from '@/features/player/queue/QueuePanel'
import { MarkerDialog } from '@/features/player/markers/MarkerDialog'
import { DeleteVideoDialog } from '@/features/player/DeleteVideoDialog'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { ChannelAvatarLink } from '@/components/ui/channel-avatar-link/ChannelAvatarLink'
import { useVideoActions } from '@/hooks/use-video-actions'
import { useDraggableCorner } from '@/hooks/use-draggable-corner'
import { useWatchSession } from '@/features/player/hooks/use-watch-session'
import { usePlayerKeyboard } from '@/features/player/hooks/use-player-keyboard'
import { useQueuePagination } from '@/hooks/use-queue-pagination'
import styles from './Player.module.css'

export function Player() {
  const { t } = useTranslation()
  useQueuePagination()
  const {
    currentVideo,
    playerState,
    queue,
    currentPosition,
    queueSourceName,
    queueSourceSlug,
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
      queueSourceSlug: s.queueSourceSlug,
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
  const { data: playlists } = usePlaylists()
  const watchLaterSlug = playlists?.find((p) => p.type === 'WATCH_LATER')?.slug
  const { data: containingSlugs } = usePlaylistsContainingVideo(currentVideo?.id ?? 0)
  const isInWatchLater =
    watchLaterSlug != null && (containingSlugs?.includes(watchLaterSlug) ?? false)

  const restoredForVideoRef = useRef<number | null>(null)
  const {
    activeSessionIdRef,
    watchedDurationRef,
    openWatchSession,
    heartbeatSession,
    closeWatchSession,
    closeActiveSession,
  } = useWatchSession()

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
    closeActiveSession()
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
  }, [currentVideo?.id, openWatchSession, closeWatchSession, closeActiveSession])

  const handleStateChange = useCallback(
    (state: number) => {
      setIsPlaying(state === 1)
      if (state !== 1) return

      const restoreStartPosition = () => {
        if (restoredForVideoRef.current === currentVideo?.id) return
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

      if (pauseAfterLoadRef.current) {
        pauseAfterLoadRef.current = false
        usePlayerStore.getState().togglePlayback()
        restoreStartPosition()
        return
      }
      restoreStartPosition()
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

      closeActiveSession({ position, ...(duration != null ? { videoDuration: duration } : {}) })
    }

    if (usePlayerStore.getState().repeatMode === 'one') {
      if (video) {
        watchedDurationRef.current = 0
        void openWatchSession({ videoId: video.id })
          .then((data) => {
            if (usePlayerStore.getState().currentVideo?.id === video.id) {
              activeSessionIdRef.current = data.id
            } else {
              closeWatchSession(
                { sessionId: data.id, position: 0, watchedDuration: 0 },
                { onError: () => {} },
              )
            }
          })
          .catch(() => {})
      }
      usePlayerStore.getState().seekTo(0)
    } else {
      playNext()
    }
  }, [
    playNext,
    savePosition,
    settings?.hideWatchedGlobal,
    updateVideoPosition,
    closeActiveSession,
    openWatchSession,
    closeWatchSession,
  ])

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
    if (queue.length > 1 && !queueSourceSlug) {
      setShowCloseConfirm(true)
      return
    }
    closeActiveSession()
    close()
  }, [queue.length, queueSourceSlug, close, closeActiveSession])

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false)
    closeActiveSession()
    close()
  }, [close, closeActiveSession])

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
      const added = usePlayerStore.getState().addToQueue(video)
      push(
        t(added ? 'toast.addedToQueue' : 'toast.alreadyInQueue'),
        'success',
        video.thumbnailUrl ?? undefined,
        video.title,
      )
    },
    [push, t],
  )
  const handleEditMarker = useCallback((marker: Marker) => {
    if (usePlayerStore.getState().isPlaying) {
      usePlayerStore.getState().togglePlayback()
    }
    setEditingMarker(marker)
  }, [])

  const handleAddMarker = useCallback(() => {
    if (usePlayerStore.getState().isPlaying) {
      usePlayerStore.getState().togglePlayback()
    }
    setShowAddMarker(true)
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

  usePlayerKeyboard({
    playerState,
    showCloseConfirm,
    setShowCloseConfirm,
    handleClose,
    handleMinimize,
    handleFullscreen,
  })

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
              <ChannelAvatarLink
                name={currentVideo.channelName}
                avatarUrl={currentVideo.channelAvatarUrl}
                channelYoutubeId={currentVideo.channelYoutubeId}
                channelYoutubeUrl={currentVideo.channelYoutubeUrl}
                onNavigate={navigateToChannel}
                className={styles.channelAvatarButton}
                avatarClassName={styles.channelAvatar}
                ariaLabel={t('player.goToChannel', { name: currentVideo.channelName })}
              />
              <ChannelNameLink
                channelName={currentVideo.channelName}
                channelYoutubeId={currentVideo.channelYoutubeId}
                channelYoutubeUrl={currentVideo.channelYoutubeUrl}
                onNavigate={navigateToChannel}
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
              onLike={handleLike}
              isInWatchLater={isInWatchLater}
              onWatchLater={handleWatchLater}
              onAddMarker={handleAddMarker}
              onSaveToPlaylist={handleSaveToPlaylist}
            />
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
              variant="primary"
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
          currentSeconds={
            currentPlayback?.videoId === currentVideo.id ? currentPlayback.seconds : 0
          }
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
            { label: t('common.cancel'), onClick: () => setShowCloseConfirm(false) },
            { label: t('common.confirm'), onClick: handleConfirmClose, variant: 'primary' },
          ]}
        />
      )}
    </div>
  )
}
