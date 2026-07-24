import type { Video } from '@shared/schemas/video.schema'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'
import type { RawSuggestionRow } from '@modules/videos/suggestions-ranking'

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

export function rawRowToDto(row: RawSuggestionRow, isLiked = false): Video {
  return videoToDto(
    {
      id: row.id,
      youtubeId: row.youtube_id,
      channelId: row.channel_id,
      channelName: row.channel_name,
      channelYoutubeId: row.channel_youtube_id,
      channelAvatarUrl: row.channel_avatar_url,
      title: row.title,
      description: row.description,
      publishedAt: row.published_at,
      duration: row.duration,
      viewCount: row.view_count,
      isHidden: row.is_hidden,
      isShort: row.is_short,
      isLive: row.is_live,
      watchedAt: row.watched_at,
      savedPosition: row.saved_position,
      createdAt: row.created_at,
      channel:
        row.channel_youtube_id != null && row.channel_youtube_id !== ''
          ? {
              name: row.channel_name,
              youtubeId: row.channel_youtube_id,
              avatarUrl: row.channel_avatar_url,
            }
          : null,
    },
    isLiked,
  )
}
