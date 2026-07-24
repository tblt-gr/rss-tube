import type { PrismaClient } from '@prisma/client'
import { VideosService } from '@modules/videos/videos.service'
import { SuggestionsService } from '@modules/videos/suggestions.service'

const emptyPlaylists = {
  resolveLikedVideoIds: async () => new Set<number>(),
}

export function buildVideosService(prisma: PrismaClient): VideosService {
  const youtubeMetadata = {}
  const events = {}
  const configService = { get: () => undefined }

  return new VideosService(
    prisma as never,
    emptyPlaylists as never,
    youtubeMetadata as never,
    events as never,
    configService as never,
  )
}

export function buildSuggestionsService(prisma: PrismaClient): SuggestionsService {
  return new SuggestionsService(prisma as never, emptyPlaylists as never)
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE videos, channels, categories, channel_categories, video_progress RESTART IDENTITY CASCADE',
  )
}

type ChannelInput = {
  name: string
  youtubeId?: string
  muted?: boolean
}

export async function createChannel(prisma: PrismaClient, input: ChannelInput) {
  return prisma.channel.create({
    data: {
      name: input.name,
      youtubeId: input.youtubeId ?? null,
      muted: input.muted ?? false,
    },
  })
}

export async function createCategory(
  prisma: PrismaClient,
  input: { name: string; muted?: boolean },
) {
  return prisma.category.create({
    data: { name: input.name, muted: input.muted ?? false },
  })
}

export async function linkChannelCategory(
  prisma: PrismaClient,
  channelId: number,
  categoryId: number,
) {
  await prisma.channelCategory.create({ data: { channelId, categoryId } })
}

type VideoInput = {
  youtubeId: string
  title: string
  description?: string | null
  channelId?: number | null
  channelName?: string
  channelYoutubeId?: string | null
  publishedAt?: Date
  viewCount?: number | null
  duration?: number | null
  isHidden?: boolean
  isShort?: boolean
  isLive?: boolean
  watchedAt?: Date | null
  savedPosition?: number | null
  createdAt?: Date
}

let ytCounter = 0

export async function createVideo(prisma: PrismaClient, input: VideoInput) {
  ytCounter += 1
  return prisma.video.create({
    data: {
      youtubeId: input.youtubeId,
      title: input.title,
      description: input.description ?? null,
      channelId: input.channelId ?? null,
      channelName: input.channelName ?? 'Channel',
      channelYoutubeId: input.channelYoutubeId ?? `UC${String(ytCounter).padStart(9, '0')}`,
      publishedAt: input.publishedAt ?? new Date('2026-01-01T00:00:00Z'),
      viewCount: input.viewCount ?? null,
      duration: input.duration ?? null,
      isHidden: input.isHidden ?? false,
      isShort: input.isShort ?? false,
      isLive: input.isLive ?? false,
      watchedAt: input.watchedAt ?? null,
      savedPosition: input.savedPosition ?? null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
  })
}
