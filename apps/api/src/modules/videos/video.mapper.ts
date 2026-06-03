import type { Video } from '@shared/schemas/video.schema'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'
import { DEFAULT_USER_ID } from '../../common/default-user.js'

type VideoUserState = {
  userId: number
  position: number | null
  isHidden: boolean
  watchedAt: Date | null
}

export type VideoWithChannel = {
  id: number
  youtubeId: string
  channelId: number | null
  channelName: string
  channelYoutubeId: string | null
  channelAvatarUrl: string | null
  title: string
  description: string | null
  publishedAt: Date
  duration: number | null
  viewCount: number | null
  isShort: boolean
  isLive: boolean
  isHidden?: boolean
  watchedAt?: Date | null
  savedPosition?: number | null
  createdAt: Date
  channel: { name: string; youtubeId: string | null; avatarUrl: string | null } | null
  progress?: VideoUserState[]
}

export function videoToDto(video: VideoWithChannel, isLiked = false): Video {
  const channelYoutubeId = video.channel?.youtubeId?.trim() || video.channelYoutubeId || null
  const state = video.progress?.find((progress) => progress?.userId === DEFAULT_USER_ID)
  const watchedAt = state?.watchedAt ?? video.watchedAt ?? null
  return {
    id: video.id,
    youtubeId: video.youtubeId,
    channelId: video.channelId,
    channelName: video.channel?.name ?? video.channelName,
    channelYoutubeId,
    channelYoutubeUrl: channelYoutubeId
      ? `https://www.youtube.com/channel/${channelYoutubeId}`
      : null,
    channelAvatarUrl: video.channel?.avatarUrl ?? video.channelAvatarUrl,
    title: video.title,
    description: video.description,
    thumbnailUrl: buildYoutubeThumbnailUrl(video.youtubeId),
    publishedAt: video.publishedAt.toISOString(),
    duration: video.duration,
    viewCount: video.viewCount,
    isHidden: state?.isHidden ?? video.isHidden ?? false,
    isShort: video.isShort,
    isLive: video.isLive,
    watchedAt: watchedAt?.toISOString() ?? null,
    savedPosition: state?.position ?? video.savedPosition ?? null,
    createdAt: video.createdAt.toISOString(),
    isLiked,
  }
}
