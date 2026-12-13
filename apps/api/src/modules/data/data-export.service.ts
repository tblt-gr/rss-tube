import { Injectable } from '@nestjs/common'
import type { AppDump } from '@shared/schemas/data.schema'
import { PrismaService } from '@database/prisma.service'
import { SettingsService } from '@modules/settings/settings.service'

@Injectable()
export class DataExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async exportSettings() {
    const { googleApiKeyConfigured: _googleApiKeyConfigured, ...exportableSettings } =
      await this.settingsService.findOne()
    return exportableSettings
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
          orderBy: { createdAt: 'asc' },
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

    const { googleApiKeyConfigured: _googleApiKeyConfigured, ...exportableSettings } = settings

    return {
      version: '1',
      exportedAt: new Date().toISOString(),
      settings: exportableSettings,
      categories: categories.map((c) => ({
        name: c.name,
        position: c.position,
        muted: c.muted,
      })),
      channels: channels.map((ch) => ({
        name: ch.name,
        youtubeId: ch.youtubeId ?? '',
        avatarUrl: ch.avatarUrl,
        bannerUrl: ch.bannerUrl,
        categoryNames: ch.categories.map((cc) => cc.category.name),
        muted: ch.muted,
        filterShorts: ch.filterShorts,
        filterLive: ch.filterLive,
        lastFetchedAt: ch.lastFetchedAt ? ch.lastFetchedAt.toISOString() : null,
        filters: ch.filters.map((f) => ({
          field: f.field,
          mode: f.mode,
          expressions: f.expressions,
          isEnabled: f.isEnabled,
        })),
      })),
      globalFilters: globalFilters.map((f) => ({
        field: f.field,
        expressions: f.expressions,
        isEnabled: f.isEnabled,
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
}
