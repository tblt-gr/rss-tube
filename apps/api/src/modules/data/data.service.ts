import { BadRequestException, Injectable } from '@nestjs/common'
import type { AppDump } from '@shared/schemas/data.schema'
import type { UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { extractYoutubeIdFromThumbnailUrl } from '@shared/youtube-thumbnails'
import { PrismaService } from '../../database/prisma.service.js'
import { SettingsService } from '../settings/settings.service.js'

@Injectable()
export class DataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async exportSettings() {
    return this.settingsService.findOne()
  }

  async importSettings(dto: UpdateSettingsDto) {
    return this.settingsService.update(dto)
  }

  async exportAll(): Promise<AppDump> {
    const [categories, channels, globalFilters, playlists, videos, settings] = await Promise.all([
      this.prisma.category.findMany({ orderBy: { position: 'asc' } }),
      this.prisma.channel.findMany({ include: { filters: true } }),
      this.prisma.globalFilter.findMany(),
      this.prisma.playlist.findMany({
        include: {
          thumbnailVideo: { select: { youtubeId: true } },
          items: {
            include: { video: { select: { youtubeId: true } } },
            orderBy: { position: 'asc' },
          },
        },
      }),
      this.prisma.video.findMany({ include: { markers: { orderBy: { position: 'asc' } } } }),
      this.settingsService.findOne(),
    ])

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]))
    const channelYoutubeIdMap = new Map(channels.map((ch) => [ch.id, ch.youtubeId]))

    return {
      version: '1',
      exportedAt: new Date().toISOString(),
      settings,
      categories: categories.map((c) => ({
        name: c.name,
        position: c.position,
        muted: c.muted,
      })),
      channels: channels.map((ch) => ({
        name: ch.name,
        youtubeId: ch.youtubeId ?? '',
        avatarUrl: ch.avatarUrl,
        categoryName: ch.categoryId !== null ? (categoryMap.get(ch.categoryId) ?? null) : null,
        muted: ch.muted,
        filterShorts: ch.filterShorts,
        filterLive: ch.filterLive,
        lastFetchedAt: ch.lastFetchedAt ? ch.lastFetchedAt.toISOString() : null,
        filters: ch.filters.map((f) => ({
          field: f.field,
          mode: f.mode,
          expressions: f.expressions,
        })),
      })),
      globalFilters: globalFilters.map((f) => ({
        field: f.field,
        expressions: f.expressions,
      })),
      playlists: playlists.map((p) => ({
        name: p.name,
        slug: p.slug,
        type: p.type,
        thumbnailVideoYoutubeId: p.thumbnailVideo?.youtubeId ?? null,
        items: p.items.map((item) => ({
          videoYoutubeId: item.video.youtubeId,
          position: item.position,
        })),
      })),
      videos: videos.map((v) => ({
        youtubeId: v.youtubeId,
        channelYoutubeId:
          v.channelId !== null ? (channelYoutubeIdMap.get(v.channelId) ?? null) : null,
        channelName: v.channelName,
        channelAvatarUrl: v.channelAvatarUrl,
        title: v.title,
        description: v.description ?? null,
        publishedAt: v.publishedAt.toISOString(),
        duration: v.duration ?? null,
        viewCount: v.viewCount ?? null,
        isHidden: v.isHidden,
        isShort: v.isShort,
        isLive: v.isLive,
        watchedAt: v.watchedAt ? v.watchedAt.toISOString() : null,
        savedPosition: v.savedPosition ?? null,
      })),
      markers: videos.flatMap((v) =>
        v.markers.map((m) => ({
          videoYoutubeId: v.youtubeId,
          position: m.position,
          note: m.note ?? null,
        })),
      ),
    }
  }

  async resetAll(): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const defaultPlaylists = await tx.playlist.findMany({
        where: { type: 'DEFAULT' },
        select: { id: true },
      })
      const defaultPlaylistIds = defaultPlaylists.map((p) => p.id)

      if (defaultPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: defaultPlaylistIds } } })
      }
      await tx.playlist.deleteMany({ where: { type: 'DEFAULT' } })

      const systemPlaylists = await tx.playlist.findMany({
        where: { type: { in: ['WATCH_LATER', 'LIKES'] } },
        select: { id: true },
      })
      const systemPlaylistIds = systemPlaylists.map((p) => p.id)

      if (systemPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: systemPlaylistIds } } })
      }

      await tx.marker.deleteMany()
      await tx.video.deleteMany()
      await tx.channelFilter.deleteMany()
      await tx.channel.deleteMany()
      await tx.category.deleteMany()
      await tx.globalFilter.deleteMany()
    })
  }

  async importAll(dump: AppDump): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const defaultPlaylists = await tx.playlist.findMany({
        where: { type: 'DEFAULT' },
        select: { id: true },
      })
      const defaultPlaylistIds = defaultPlaylists.map((p) => p.id)

      if (defaultPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: defaultPlaylistIds } } })
      }
      await tx.playlist.deleteMany({ where: { type: 'DEFAULT' } })

      const systemPlaylists = await tx.playlist.findMany({
        where: { type: { in: ['WATCH_LATER', 'LIKES'] } },
        select: { id: true },
      })
      const systemPlaylistIds = systemPlaylists.map((p) => p.id)

      if (systemPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: systemPlaylistIds } } })
      }

      await tx.channelFilter.deleteMany()
      await tx.channel.deleteMany()
      await tx.category.deleteMany()
      await tx.globalFilter.deleteMany()
      await tx.marker.deleteMany()
      await tx.video.deleteMany()

      const categoryNameToId = new Map<string, number>()
      for (const cat of dump.categories) {
        const created = await tx.category.create({
          data: { name: cat.name, position: cat.position, muted: cat.muted },
        })
        categoryNameToId.set(cat.name, created.id)
      }

      const channelYoutubeIdToId = new Map<string, number>()
      for (const ch of dump.channels) {
        let categoryId: number | null = null
        if (ch.categoryName !== null) {
          const resolved = categoryNameToId.get(ch.categoryName)
          if (resolved === undefined) {
            throw new BadRequestException(`Unknown category: ${ch.categoryName}`)
          }
          categoryId = resolved
        }
        const youtubeId = ch.youtubeId.trim()
        if (!youtubeId) {
          throw new BadRequestException('Invalid YouTube channel id')
        }
        const created = await tx.channel.create({
          data: {
            name: ch.name,
            youtubeId,
            avatarUrl: ch.avatarUrl,
            categoryId,
            muted: ch.muted,
            filterShorts: ch.filterShorts,
            filterLive: ch.filterLive,
            lastFetchedAt: ch.lastFetchedAt ? new Date(ch.lastFetchedAt) : null,
          },
        })
        channelYoutubeIdToId.set(youtubeId, created.id)

        for (const filter of ch.filters) {
          await tx.channelFilter.create({
            data: {
              channelId: created.id,
              field: filter.field,
              mode: filter.mode,
              expressions: filter.expressions,
            },
          })
        }
      }

      for (const gf of dump.globalFilters) {
        await tx.globalFilter.create({
          data: { field: gf.field, expressions: gf.expressions },
        })
      }

      const defaultPlaylistDumps = dump.playlists.filter((p) => !p.type || p.type === 'DEFAULT')
      const createdDefaultPlaylists = new Map<string, number>()
      for (const pl of defaultPlaylistDumps) {
        const created = await tx.playlist.create({
          data: {
            name: pl.name,
            slug: pl.slug,
            type: 'DEFAULT',
          },
        })
        createdDefaultPlaylists.set(pl.slug, created.id)
      }

      const youtubeIdToVideoId = new Map<string, number>()
      for (const v of dump.videos ?? []) {
        const channelId =
          v.channelYoutubeId !== null
            ? (channelYoutubeIdToId.get(v.channelYoutubeId) ?? null)
            : null
        const created = await tx.video.create({
          data: {
            youtubeId: v.youtubeId,
            channelId,
            channelName: v.channelName,
            channelAvatarUrl: v.channelAvatarUrl,
            title: v.title,
            description: v.description,
            publishedAt: new Date(v.publishedAt),
            duration: v.duration,
            viewCount: v.viewCount,
            isHidden: v.isHidden,
            isShort: v.isShort,
            isLive: v.isLive,
            watchedAt: v.watchedAt ? new Date(v.watchedAt) : null,
            savedPosition: v.savedPosition,
          },
        })
        youtubeIdToVideoId.set(v.youtubeId, created.id)
      }

      for (const m of dump.markers ?? []) {
        const videoId = youtubeIdToVideoId.get(m.videoYoutubeId)
        if (videoId === undefined) continue
        await tx.marker.create({
          data: { videoId, position: m.position, note: m.note },
        })
      }

      for (const pl of defaultPlaylistDumps) {
        const playlistId = createdDefaultPlaylists.get(pl.slug)
        if (playlistId === undefined) continue
        for (const item of pl.items ?? []) {
          const videoId = youtubeIdToVideoId.get(item.videoYoutubeId)
          if (videoId === undefined) continue
          await tx.playlistItem.create({
            data: { playlistId, videoId, position: item.position },
          })
        }
        const thumbnailVideoId = this.resolveDumpThumbnailVideoId(pl, youtubeIdToVideoId)
        if (thumbnailVideoId !== null) {
          await tx.playlist.update({
            where: { id: playlistId },
            data: { thumbnailVideoId },
          })
        }
      }

      const watchLaterPlaylist = await tx.playlist.findFirst({ where: { type: 'WATCH_LATER' } })
      if (watchLaterPlaylist) {
        const watchLaterDump = dump.playlists.find((p) => p.type === 'WATCH_LATER')
        for (const item of watchLaterDump?.items ?? []) {
          const videoId = youtubeIdToVideoId.get(item.videoYoutubeId)
          if (videoId === undefined) continue
          await tx.playlistItem.create({
            data: { playlistId: watchLaterPlaylist.id, videoId, position: item.position },
          })
        }
        const thumbnailVideoId = this.resolveDumpThumbnailVideoId(
          watchLaterDump,
          youtubeIdToVideoId,
        )
        if (thumbnailVideoId !== null) {
          await tx.playlist.update({
            where: { id: watchLaterPlaylist.id },
            data: { thumbnailVideoId },
          })
        }
      }

      const likesPlaylist = await tx.playlist.findFirst({ where: { type: 'LIKES' } })
      if (likesPlaylist) {
        const likesDump = dump.playlists.find((p) => p.type === 'LIKES')
        for (const item of likesDump?.items ?? []) {
          const videoId = youtubeIdToVideoId.get(item.videoYoutubeId)
          if (videoId === undefined) continue
          await tx.playlistItem.create({
            data: { playlistId: likesPlaylist.id, videoId, position: item.position },
          })
        }
        const thumbnailVideoId = this.resolveDumpThumbnailVideoId(likesDump, youtubeIdToVideoId)
        if (thumbnailVideoId !== null) {
          await tx.playlist.update({
            where: { id: likesPlaylist.id },
            data: { thumbnailVideoId },
          })
        }
      }

      await tx.settings.upsert({
        where: { id: 1 },
        create: { id: 1, ...dump.settings },
        update: { ...dump.settings },
      })
    })

    if (Object.keys(dump.settings).length > 0) {
      await this.settingsService.update(dump.settings)
    }
  }

  private resolveDumpThumbnailVideoId(
    playlist: AppDump['playlists'][number] | undefined,
    youtubeIdToVideoId: Map<string, number>,
  ): number | null {
    if (!playlist) return null
    const youtubeId =
      playlist.thumbnailVideoYoutubeId ?? extractYoutubeIdFromThumbnailUrl(playlist.thumbnailUrl)
    if (!youtubeId) return null
    if (!playlist.items?.some((item) => item.videoYoutubeId === youtubeId)) return null
    return youtubeIdToVideoId.get(youtubeId) ?? null
  }
}
