import { BadRequestException, Injectable } from '@nestjs/common'
import type { AppDump } from '@shared/schemas/data.schema'
import type { UpdateSettingsDto } from '@shared/schemas/settings.schema'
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
    const [categories, channels, globalFilters, playlists, settings] = await Promise.all([
      this.prisma.category.findMany({ orderBy: { position: 'asc' } }),
      this.prisma.channel.findMany({
        include: { filters: true },
      }),
      this.prisma.globalFilter.findMany(),
      this.prisma.playlist.findMany({ where: { type: 'DEFAULT' } }),
      this.settingsService.findOne(),
    ])

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]))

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
        rssUrl: ch.rssUrl,
        name: ch.name,
        avatarUrl: ch.avatarUrl,
        categoryName: ch.categoryId !== null ? (categoryMap.get(ch.categoryId) ?? null) : null,
        muted: ch.muted,
        filterShorts: ch.filterShorts,
        filterLive: ch.filterLive,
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
      await tx.channelFilter.deleteMany()
      await tx.channel.deleteMany()
      await tx.category.deleteMany()
      await tx.globalFilter.deleteMany()

      const categoryNameToId = new Map<string, number>()
      for (const cat of dump.categories) {
        const created = await tx.category.create({
          data: { name: cat.name, position: cat.position, muted: cat.muted },
        })
        categoryNameToId.set(cat.name, created.id)
      }

      for (const ch of dump.channels) {
        let categoryId: number | null = null
        if (ch.categoryName !== null) {
          const resolved = categoryNameToId.get(ch.categoryName)
          if (resolved === undefined) {
            throw new BadRequestException(`Unknown category: ${ch.categoryName}`)
          }
          categoryId = resolved
        }
        const created = await tx.channel.create({
          data: {
            rssUrl: ch.rssUrl,
            name: ch.name,
            avatarUrl: ch.avatarUrl,
            categoryId,
            muted: ch.muted,
            filterShorts: ch.filterShorts,
            filterLive: ch.filterLive,
          },
        })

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

      for (const pl of dump.playlists) {
        await tx.playlist.create({
          data: { name: pl.name, slug: pl.slug, type: 'DEFAULT' },
        })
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
}
