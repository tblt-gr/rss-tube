import { useCallback, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useChannels, useResolveChannel } from '@/api/channels'
import { useMaterializeExternalVideo } from '@/api/videos'
import type { YoutubeLink } from '@/lib/youtube'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'

type VideoLink = Extract<YoutubeLink, { kind: 'video' }>
type ChannelLink = Exclude<YoutubeLink, VideoLink>

interface UseDescriptionLinksOptions {
  onPlayVideo: (video: Video, startPosition?: number) => void
  navigateToChannel: (youtubeId: string, channelName: string) => void
}

function seekIfCurrent({ youtubeId, startSeconds }: VideoLink): boolean {
  const { currentVideo, seekTo } = usePlayerStore.getState()
  if (currentVideo?.youtubeId !== youtubeId) return false
  if (startSeconds !== null) seekTo(startSeconds)
  return true
}

function watchUserMovingOn() {
  const { currentVideo } = usePlayerStore.getState()
  const path = window.location.pathname
  let changed = false
  const stop = usePlayerStore.subscribe((state) => {
    changed ||=
      state.playerState === PLAYER_STATE.HIDDEN || state.currentVideo?.id !== currentVideo?.id
  })
  return { hasMovedOn: () => changed || window.location.pathname !== path, stop }
}

function lastSegment(link: ChannelLink): string {
  if (link.kind === 'channel') return link.youtubeChannelId
  const segment = link.url.slice(link.url.lastIndexOf('/') + 1)
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function useDescriptionLinks({
  onPlayVideo,
  navigateToChannel,
}: UseDescriptionLinksOptions) {
  const { t } = useTranslation()
  const push = useToastStore((state) => state.push)
  const { data: channels = [] } = useChannels()
  const { mutateAsync: materializeExternalVideo } = useMaterializeExternalVideo()
  const { mutateAsync: resolveChannel } = useResolveChannel()
  const isVideoPendingRef = useRef(false)
  const isChannelPendingRef = useRef(false)
  // The subscription list may still be loading at click time; navigate with the latest one.
  const navigateRef = useRef(navigateToChannel)
  useLayoutEffect(() => {
    navigateRef.current = navigateToChannel
  }, [navigateToChannel])

  const openVideo = useCallback(
    async (link: VideoLink) => {
      if (isVideoPendingRef.current || seekIfCurrent(link)) return
      isVideoPendingRef.current = true
      const user = watchUserMovingOn()
      try {
        const video = await materializeExternalVideo(link.youtubeId)
        if (!seekIfCurrent(link) && !user.hasMovedOn()) {
          onPlayVideo({ ...video, isEphemeral: false }, link.startSeconds ?? undefined)
        }
      } catch {
        if (!user.hasMovedOn()) push(t('toast.descriptionLinkError'), 'error')
      } finally {
        user.stop()
        isVideoPendingRef.current = false
      }
    },
    [materializeExternalVideo, onPlayVideo, push, t],
  )

  const openChannel = useCallback(
    async (link: ChannelLink) => {
      if (isChannelPendingRef.current) return
      if (link.kind === 'channel') {
        const subscribed = channels.find(
          (channel) => channel.youtubeChannelId === link.youtubeChannelId,
        )
        if (subscribed) {
          navigateRef.current(link.youtubeChannelId, subscribed.name)
          return
        }
      }
      isChannelPendingRef.current = true
      const user = watchUserMovingOn()
      try {
        const { youtubeChannelId, name } = await resolveChannel(
          link.kind === 'channel' ? link.youtubeChannelId : link.url,
        )
        if (!user.hasMovedOn()) {
          navigateRef.current(youtubeChannelId, name ?? lastSegment(link))
        }
      } catch {
        if (!user.hasMovedOn()) push(t('toast.descriptionLinkError'), 'error')
      } finally {
        user.stop()
        isChannelPendingRef.current = false
      }
    },
    [channels, push, resolveChannel, t],
  )

  const handleYoutubeLinkClick = useCallback(
    (link: YoutubeLink) => (link.kind === 'video' ? openVideo(link) : openChannel(link)),
    [openChannel, openVideo],
  )

  return { handleYoutubeLinkClick }
}
