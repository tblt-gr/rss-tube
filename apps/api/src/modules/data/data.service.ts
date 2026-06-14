import { Injectable } from '@nestjs/common'
import type { AppDump, ImportOptions, ImportSummary } from '@shared/schemas/data.schema'
import type { UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { PrismaService } from '../../database/prisma.service.js'
import { SettingsService } from '../settings/settings.service.js'
import { DataImportService } from './data-import.service.js'

type ProgressCallback = (type: string, data: Partial<ImportSummary>) => void

@Injectable()
export class DataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly importService: DataImportService,
  ) {}

  async exportSettings() {
    return this.settingsService.findOne()
  }

  async importSettings(dto: UpdateSettingsDto) {
    return this.settingsService.update(dto)
  }

  async exportAll(): Promise<AppDump> {
    const [categories, channels, globalFilters, playlists, videos, watchSessions, settings] =
      await Promise.all([
        this.prisma.category.findMany({ orderBy: { position: 'asc' } }),
        this.prisma.channel.findMany({
          include: {
            filters: true,
            categories: { include: { category: { select: { name: true } } } },
          },
        }),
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
        this.prisma.video.findMany({
          include: {
            channel: { select: { youtubeId: true } },
            markers: { orderBy: { position: 'asc' } },
          },
        }),
        this.prisma.watchSession.findMany({
          include: { video: { select: { youtubeId: true } } },
          orderBy: { startedAt: 'asc' },
        }),
        this.settingsService.findOne(),
      ])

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
        categoryNames: ch.categories.map((cc) => cc.category.name),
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
        channelYoutubeId: v.channelYoutubeId ?? v.channel?.youtubeId ?? null,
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
      watchSessions: watchSessions.map((ws) => ({
        videoYoutubeId: ws.video.youtubeId,
        startedAt: ws.startedAt.toISOString(),
        endedAt: ws.endedAt ? ws.endedAt.toISOString() : null,
        watchedDuration: ws.watchedDuration,
        maxPosition: ws.maxPosition,
        completionState: ws.completionState,
      })),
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

      await tx.watchSession.deleteMany()
      await tx.marker.deleteMany()
      await tx.video.deleteMany()
      await tx.channelFilter.deleteMany()
      await tx.channel.deleteMany()
      await tx.category.deleteMany()
      await tx.globalFilter.deleteMany()
    })
  }

  async importAll(
    dump: AppDump,
    options?: ImportOptions,
    onProgress?: ProgressCallback,
  ): Promise<ImportSummary> {
    return this.importService.importAll(dump, options, onProgress)
  }
}
