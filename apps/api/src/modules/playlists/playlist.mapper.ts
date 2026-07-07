import { PlaylistType } from '@prisma/client'
import type { Playlist, PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'
import { videoToDto, type VideoWithChannel } from '@modules/videos/video.mapper'

type PlaylistBase = {
  id: number
  name: string
  slug: string
  type: PlaylistType
  createdAt: Date
  updatedAt: Date
}

export function resolvePlaylistThumbnailUrl(playlist: {
  thumbnailVideo?: { youtubeId: string } | null
  items?: { video?: { youtubeId: string } }[]
}): string | null {
  const youtubeId =
    playlist.thumbnailVideo?.youtubeId ?? playlist.items?.[0]?.video?.youtubeId ?? null
  return youtubeId ? buildYoutubeThumbnailUrl(youtubeId) : null
}

export function playlistToDto(
  playlist: PlaylistBase & {
    thumbnailVideo?: { youtubeId: string } | null
    items: { id: number; video?: { youtubeId: string } }[]
  },
): Playlist {
  return {
    id: playlist.id,
    name: playlist.name,
    slug: playlist.slug,
    type: playlist.type,
    thumbnailUrl: resolvePlaylistThumbnailUrl(playlist),
    createdAt: playlist.createdAt.toISOString(),
    updatedAt: playlist.updatedAt.toISOString(),
    videoCount: playlist.items.length,
  }
}

export function playlistToListDto(
  playlist: PlaylistBase & {
    thumbnailVideoId: number | null
    thumbnailVideo: { youtubeId: string } | null
    _count: { items: number }
    items: { video: { youtubeId: string } }[]
  },
): Playlist {
  return {
    id: playlist.id,
    name: playlist.name,
    slug: playlist.slug,
    type: playlist.type,
    thumbnailUrl: resolvePlaylistThumbnailUrl(playlist),
    createdAt: playlist.createdAt.toISOString(),
    updatedAt: playlist.updatedAt.toISOString(),
    videoCount: playlist._count.items,
  }
}

export function playlistToDetailDto(
  playlist: PlaylistBase & {
    thumbnailVideo?: { youtubeId: string } | null
    items: {
      id: number
      playlistId: number
      videoId: number
      position: number
      addedAt: Date
      video: VideoWithChannel
    }[]
  },
  likedVideoIds = new Set<number>(),
): PlaylistWithVideos {
  return {
    id: playlist.id,
    name: playlist.name,
    slug: playlist.slug,
    type: playlist.type,
    thumbnailUrl: resolvePlaylistThumbnailUrl(playlist),
    createdAt: playlist.createdAt.toISOString(),
    updatedAt: playlist.updatedAt.toISOString(),
    videoCount: playlist.items.length,
    videos: playlist.items.map((item) => ({
      id: item.id,
      playlistId: item.playlistId,
      videoId: item.videoId,
      position: item.position,
      addedAt: item.addedAt.toISOString(),
      video: videoToDto(item.video, likedVideoIds.has(item.videoId)),
    })),
  }
}
