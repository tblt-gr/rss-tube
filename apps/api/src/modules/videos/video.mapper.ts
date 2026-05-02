import type { Video } from '@shared/schemas/video.schema'

export type VideoWithChannel = {
  id: number
  youtubeId: string
  channelId: number | null
  channelName: string
  channelAvatarUrl: string | null
  channelYoutubeUrl: string | null
  title: string
  description: string | null
  thumbnailUrl: string | null
  publishedAt: Date
  duration: number | null
  viewCount: number | null
  isHidden: boolean
  isShort: boolean
  isLive: boolean
  watchedAt: Date | null
  savedPosition: number | null
  createdAt: Date
  channel: { name: string; rssUrl: string; avatarUrl: string | null } | null
}

export function extractChannelUrl(rssUrl: string): string | null {
  try {
    const url = new URL(rssUrl)
    const channelId = url.searchParams.get('channel_id')
    return channelId ? `https://www.youtube.com/channel/${channelId}` : null
  } catch {
    return null
  }
}

export function extractChannelId(rssUrl: string): string | null {
  try {
    return new URL(rssUrl).searchParams.get('channel_id')
  } catch {
    return null
  }
}

function extractChannelIdFromUrl(url: string): string | null {
  try {
    const match = url.match(/\/channel\/(UC[^/?]+)/)
    return match?.[1] ?? null
  } catch {
    return null
  }
}

export function videoToDto(video: VideoWithChannel, isLiked = false): Video {
  return {
    id: video.id,
    youtubeId: video.youtubeId,
    channelId: video.channelId,
    channelName: video.channel?.name ?? video.channelName,
    channelYoutubeUrl: extractChannelUrl(video.channel?.rssUrl ?? '') ?? video.channelYoutubeUrl,
    channelYoutubeId:
      extractChannelId(video.channel?.rssUrl ?? '') ??
      extractChannelIdFromUrl(video.channelYoutubeUrl ?? '') ??
      null,
    channelAvatarUrl: video.channel?.avatarUrl ?? video.channelAvatarUrl,
    title: video.title,
    description: video.description,
    thumbnailUrl: video.thumbnailUrl,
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
