import type { Video } from '@shared/schemas/video.schema'
import type { PrismaService } from '@database/prisma.service'
import type { PlaylistsService } from '@modules/playlists/playlists.service'
import { videoToDto } from '@modules/videos/video.mapper'
import { CHANNEL_SUMMARY_SELECT } from '@modules/videos/video.select'

export const YOUTUBE_ID_REGEX = /^[\w-]{11}$/

export async function findExistingVideoDto(
  prisma: PrismaService,
  playlists: PlaylistsService,
  youtubeId: string,
): Promise<Video | null> {
  const existing = await prisma.video.findUnique({
    where: { youtubeId },
    include: { channel: { select: CHANNEL_SUMMARY_SELECT } },
  })
  if (!existing) return null
  const liked = await playlists.resolveLikedVideoIds([existing.id])
  return videoToDto(existing, liked.has(existing.id))
}
