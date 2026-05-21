import type { Video } from '@shared/schemas/video.schema'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'

export type VideoWithChannel = {
  id: number
  youtubeId: string
  channelId: number | null
  channelName: string
  channelYoutubeId: string | null
  channelAvatarUrl: string | null
  title: string
  description: string | null
  thumbnailUrl?: string | null
  publishedAt: Date
  duration: number | null
  viewCount: number | null
  isHidden: boolean
  isShort: boolean
  isLive: boolean
  watchedAt: Date | null
  savedPosition: number | null
  createdAt: Date
  channel: { name: string; youtubeId: string | null; avatarUrl: string | null } | null
}

export function videoToDto(video: VideoWithChannel, isLiked = false): Video {
  const channelYoutubeId = video.channel?.youtubeId?.trim() || video.channelYoutubeId || null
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
    isHidden: video.isHidden,
    isShort: video.isShort,
    isLive: video.isLive,
    watchedAt: video.watchedAt?.toISOString() ?? null,
    savedPosition: video.savedPosition,
    createdAt: video.createdAt.toISOString(),
    isLiked,
  }
}
