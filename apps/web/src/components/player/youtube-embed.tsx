import { useEffect, useRef, useCallback } from 'react'
import styles from './youtube-embed.module.css'

declare global {
  interface Window {
    YT: typeof YT
    onYouTubeIframeAPIReady: (() => void) | undefined
  }
}

interface YouTubeEmbedProps {
  videoId: string
  playbackRate?: number
  onReady?: () => void
  onEnd?: () => void
  onStateChange?: (state: number) => void
  onPlayerReady?: (controls: {
    togglePlayPause: () => void
    seekTo: (seconds: number) => void
    getCurrentTime: () => number
  }) => void
}

let apiLoadPromise: Promise<void> | null = null

function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (apiLoadPromise) return apiLoadPromise

  apiLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      apiLoadPromise = null
      reject(new Error('Failed to load YouTube IFrame API'))
    }
    window.onYouTubeIframeAPIReady = () => resolve()
    document.head.appendChild(script)
  })
  return apiLoadPromise
}

export function YouTubeEmbed({
  videoId,
  playbackRate = 1,
  onReady,
  onEnd,
  onStateChange,
  onPlayerReady,
}: YouTubeEmbedProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YT.Player | null>(null)
  const callbacksRef = useRef({ onReady, onEnd, onStateChange, onPlayerReady })
  callbacksRef.current = { onReady, onEnd, onStateChange, onPlayerReady }
  const videoIdRef = useRef(videoId)
  videoIdRef.current = videoId
  const playbackRateRef = useRef(playbackRate)
  playbackRateRef.current = playbackRate

  const initPlayer = useCallback(() => {
    if (!containerRef.current) return
    playerRef.current = new window.YT.Player(containerRef.current, {
      videoId: videoIdRef.current,
      playerVars: {
        autoplay: 1,
        modestbranding: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          playerRef.current?.setPlaybackRate(playbackRateRef.current)
          callbacksRef.current.onReady?.()
          callbacksRef.current.onPlayerReady?.({
            togglePlayPause: () => {
              const player = playerRef.current
              if (!player) return
              if (player.getPlayerState() === window.YT.PlayerState.PLAYING) {
                player.pauseVideo()
              } else {
                player.playVideo()
              }
            },
            seekTo: (seconds: number) => {
              playerRef.current?.seekTo(seconds, true)
            },
            getCurrentTime: () => playerRef.current?.getCurrentTime() ?? 0,
          })
        },
        onStateChange: (e: YT.OnStateChangeEvent) => {
          callbacksRef.current.onStateChange?.(e.data)
          if (e.data === window.YT.PlayerState.ENDED) {
            callbacksRef.current.onEnd?.()
          }
        },
      },
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    loadApi()
      .then(() => {
        if (!cancelled) initPlayer()
      })
      .catch(() => {
        // API failed to load — apiLoadPromise was reset, next call will retry
      })
    return () => {
      cancelled = true
      playerRef.current?.destroy()
      playerRef.current = null
    }
  }, [])

  useEffect(() => {
    const player = playerRef.current
    if (player && typeof player.loadVideoById === 'function') {
      player.loadVideoById(videoId)
      player.setPlaybackRate(playbackRateRef.current)
    }
  }, [videoId])

  useEffect(() => {
    const player = playerRef.current
    if (player && typeof player.setPlaybackRate === 'function') {
      player.setPlaybackRate(playbackRate)
    }
  }, [playbackRate])

  return <div ref={containerRef} className={styles.container} />
}
