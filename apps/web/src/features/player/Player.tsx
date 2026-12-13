import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '@/api/settings'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useDraggableCorner } from '@/hooks/use-draggable-corner'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import { extractChapters } from '@/lib/description-parser'
import { formatViewCount } from '@/lib/format-view-count'
import { joinMetadata } from '@/lib/metadata'
import { formatRelativeDate } from '@/lib/relative-date'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { MarkerDialog } from '@/features/player/markers/MarkerDialog'
import { MiniPlayerControls } from '@/features/player/MiniPlayerControls'
import { PlayerSidePanel } from '@/features/player/PlayerSidePanel'
import { PlayerVideoSection } from '@/features/player/PlayerVideoSection'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { useCurrentPlayback } from '@/features/player/hooks/use-current-playback'
import { useDescriptionLinks } from '@/features/player/hooks/use-description-links'
import { usePlayerActions } from '@/features/player/hooks/use-player-actions'
import { usePlaybackRate } from '@/features/player/hooks/use-playback-rate'
import { usePlayerKeyboard } from '@/features/player/hooks/use-player-keyboard'
import { usePlayerMarkers } from '@/features/player/hooks/use-player-markers'
import { usePlayerPlayback } from '@/features/player/hooks/use-player-playback'
import { usePlayerQueue } from '@/features/player/hooks/use-player-queue'
import { usePlayerSuggestions } from '@/features/player/hooks/use-player-suggestions'
import { useResume } from '@/features/player/hooks/use-resume'
import styles from './Player.module.css'

export function Player() {
  const { t } = useTranslation()
  const player = usePlayerQueue()
  const { data: settings } = useSettings()
  const isMobilePlayer = useMediaQuery(BREAKPOINT_QUERY.md)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const [showCloseConfirm, setShowCloseConfirm] = useState(false)
  const [showMiniQueue, setShowMiniQueue] = useState(false)
  const [isMiniQueueTransitioning, setIsMiniQueueTransitioning] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isEntering, setIsEntering] = useState(true)
  const containerRef = useRef<HTMLDivElement>(null)
  const isEphemeral = player.currentVideo?.isEphemeral === true

  const { handleStateChange, pauseAfterNextLoad } = useResume({
    currentVideo: player.currentVideo,
    setIsPlaying: player.setIsPlaying,
    setTogglePlayback: player.setTogglePlayback,
    setSeekTo: player.setSeekTo,
    setGetCurrentTime: player.setGetCurrentTime,
    setGetDuration: player.setGetDuration,
  })
  const { closeActiveSession, handlePlaybackEnd } = usePlayerPlayback({
    currentVideo: player.currentVideo,
    isPlaying: player.isPlaying,
    isEphemeral,
    hideWatchedGlobal: settings?.hideWatchedGlobal === true,
    savePosition: player.savePosition,
    playNext: player.playNext,
  })
  const actions = usePlayerActions({
    currentVideo: player.currentVideo,
    patchCurrentVideo: player.patchCurrentVideo,
  })
  const markers = usePlayerMarkers({
    currentVideo: player.currentVideo,
    materializeVideo: actions.materializeVideo,
  })
  const suggestions = usePlayerSuggestions()
  const { playbackRate, stepRate } = usePlaybackRate()
  const descriptionLinks = useDescriptionLinks({
    onPlayVideo: suggestions.handleSuggestionPlay,
    navigateToChannel,
  })
  const currentPlayback = useCurrentPlayback(player.currentVideo?.id ?? null)

  const handleClose = useCallback(() => {
    if (player.queue.length > 1 && !player.queueSourceSlug) {
      setShowCloseConfirm(true)
      return
    }
    closeActiveSession()
    player.close()
  }, [closeActiveSession, player])

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false)
    closeActiveSession()
    player.close()
  }, [closeActiveSession, player])

  const handleFullscreen = useCallback(
    () => player.setPlayerState(PLAYER_STATE.FULLSCREEN),
    [player],
  )
  const handleMinimize = useCallback(() => player.minimize(), [player])

  const handleDeleteSuccess = useCallback(() => {
    if (!player.currentVideo) return
    const isLast = player.currentPosition === player.queue.length - 1 && player.queue.length > 1
    if (isLast) pauseAfterNextLoad()
    player.removeFromQueue(player.currentVideo.id)
    setShowDeleteConfirm(false)
  }, [pauseAfterNextLoad, player])

  const handleTimecodeClick = useCallback((seconds: number) => {
    usePlayerStore.getState().seekTo(seconds)
  }, [])

  const chapters = useMemo(
    () => extractChapters(player.currentVideo?.description ?? ''),
    [player.currentVideo?.description],
  )
  const activeChapterSeconds = useMemo(() => {
    if (!player.currentVideo || currentPlayback?.videoId !== player.currentVideo.id) return null
    let activeSeconds: number | null = null
    for (const chapter of chapters) {
      if (chapter.seconds <= currentPlayback.seconds) activeSeconds = chapter.seconds
    }
    return activeSeconds
  }, [chapters, currentPlayback, player.currentVideo])
  const videoMeta = player.currentVideo
    ? joinMetadata([
        player.currentVideo.viewCount != null
          ? formatViewCount(player.currentVideo.viewCount, t)
          : null,
        formatRelativeDate(player.currentVideo.publishedAt, t),
      ])
    : null

  useEffect(() => setVideoError(false), [player.currentVideo?.id])
  useEffect(() => {
    const id = requestAnimationFrame(() => setIsEntering(false))
    return () => cancelAnimationFrame(id)
  }, [])

  const isMini = player.playerState === PLAYER_STATE.MINI
  const drag = useDraggableCorner(player.miniCorner, player.setMiniCorner, isMini)

  useEffect(() => {
    if (player.playerState === PLAYER_STATE.FULLSCREEN) containerRef.current?.focus()
  }, [player.playerState])

  useEffect(() => {
    document.body.style.overflow = player.playerState === PLAYER_STATE.FULLSCREEN ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [player.playerState])

  usePlayerKeyboard({
    playerState: player.playerState,
    showCloseConfirm,
    setShowCloseConfirm,
    handleClose,
    handleMinimize,
    handleFullscreen,
    stepRate,
  })

  useEffect(() => {
    if (player.playerState !== PLAYER_STATE.MINI || player.queue.length <= 1) {
      setShowMiniQueue(false)
      setIsMiniQueueTransitioning(false)
    }
  }, [player.playerState, player.queue.length])

  if (!player.currentVideo || player.playerState === PLAYER_STATE.HIDDEN) return null
  const currentVideo = player.currentVideo
  const hasMiniQueue = player.playerState === PLAYER_STATE.MINI && player.queue.length > 1

  return (
    <div
      ref={containerRef}
      className={`${styles.container}${isEntering ? ` ${styles.entering}` : ''}${drag.isDragging ? ` ${styles.dragging}` : ''}`}
      data-state={player.playerState}
      data-no-swipe
      data-mini-queue-open={showMiniQueue ? 'true' : undefined}
      role="region"
      aria-label={t('player.regionLabel')}
      tabIndex={-1}
      style={isMini ? drag.style : undefined}
      onPointerDown={isMini ? drag.onPointerDown : undefined}
    >
      <PlayerVideoSection
        currentVideo={currentVideo}
        playbackRate={playbackRate}
        currentPosition={player.currentPosition}
        queueLength={player.queue.length}
        isPlaying={player.isPlaying}
        isDragging={drag.isDragging}
        videoError={videoError}
        showDeleteConfirm={showDeleteConfirm}
        videoMeta={videoMeta}
        isLikePending={actions.isLikePending}
        isUnlikePending={actions.isUnlikePending}
        isInWatchLater={actions.isInWatchLater}
        isMobilePlayer={isMobilePlayer}
        onPlaybackEnd={handlePlaybackEnd}
        onStateChange={handleStateChange}
        onPlayerReady={({
          togglePlayPause,
          seekTo,
          getCurrentTime,
          getDuration,
          setPlaybackRate,
        }) => {
          player.setSetPlaybackRate(setPlaybackRate)
          player.setTogglePlayback(togglePlayPause)
          player.setSeekTo(seekTo)
          player.setGetCurrentTime(getCurrentTime)
          player.setGetDuration(getDuration)
        }}
        onPlayNext={player.playNext}
        onPlayPrev={player.playPrev}
        onFullscreen={handleFullscreen}
        onMinimize={handleMinimize}
        onClose={handleClose}
        onDeleteSuccess={handleDeleteSuccess}
        onLike={actions.handleLike}
        onWatchLater={actions.handleWatchLater}
        onAddMarker={markers.handleAddMarker}
        onSaveToPlaylist={actions.handleMaterializedSaveToPlaylist}
        onTimecodeClick={handleTimecodeClick}
        onYoutubeLinkClick={descriptionLinks.handleYoutubeLinkClick}
        onNavigateToChannel={navigateToChannel}
        setVideoError={setVideoError}
        setShowDeleteConfirm={setShowDeleteConfirm}
      />

      <MiniPlayerControls
        currentVideo={currentVideo}
        queueLength={player.queue.length}
        queueSourceName={player.queueSourceName}
        currentPosition={player.currentPosition}
        hasMiniQueue={hasMiniQueue}
        showMiniQueue={showMiniQueue}
        isTransitioning={isMiniQueueTransitioning}
        onWatchLater={actions.handleMaterializedWatchLater}
        onSaveToPlaylist={actions.handleMaterializedSaveToPlaylist}
        setShowMiniQueue={setShowMiniQueue}
        setIsTransitioning={setIsMiniQueueTransitioning}
      />

      <div className={styles.sideColumn}>
        <PlayerSidePanel
          currentVideoId={currentVideo.id}
          chapters={chapters}
          activeChapterSeconds={activeChapterSeconds}
          markers={markers.markers}
          currentSeconds={
            currentPlayback?.videoId === currentVideo.id ? currentPlayback.seconds : 0
          }
          onChapterClick={handleTimecodeClick}
          onMarkerClick={handleTimecodeClick}
          onEditMarker={markers.handleEditMarker}
          onDeleteMarker={markers.handleDeleteMarker}
          onPlayVideo={suggestions.handleSuggestionPlay}
          onAddToQueue={suggestions.handleSuggestionAddToQueue}
          onWatchLater={actions.handleMaterializedWatchLater}
          onSaveToPlaylist={actions.handleMaterializedSaveToPlaylist}
          isMobile={isMobilePlayer}
        />
      </div>

      {markers.showAddMarker && (
        <MarkerDialog
          videoId={currentVideo.id}
          thumbnailUrl={currentVideo.thumbnailUrl ?? undefined}
          videoTitle={currentVideo.title}
          onClose={() => markers.setShowAddMarker(false)}
        />
      )}
      {markers.editingMarker && (
        <MarkerDialog
          videoId={currentVideo.id}
          thumbnailUrl={currentVideo.thumbnailUrl ?? undefined}
          marker={markers.editingMarker}
          onClose={() => markers.setEditingMarker(null)}
        />
      )}
      {actions.playlistSelectorDialog}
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
