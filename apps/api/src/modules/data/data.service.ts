import { BadRequestException, Injectable, Logger } from '@nestjs/common'
import type { AppDump } from '@shared/schemas/data.schema'
import type { UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { extractYoutubeIdFromThumbnailUrl } from '@shared/youtube-thumbnails'
import { PrismaService } from '../../database/prisma.service.js'
import { DEFAULT_USER_ID } from '../../common/default-user.js'
import { SettingsService } from '../settings/settings.service.js'

@Injectable()
export class DataService {
  private readonly logger = new Logger(DataService.name)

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
      this.prisma.category.findMany({
        where: { userId: DEFAULT_USER_ID },
        orderBy: { position: 'asc' },
      }),
      this.prisma.channel.findMany({
        where: { userId: DEFAULT_USER_ID },
        include: { filters: true },
      }),
      this.prisma.globalFilter.findMany({ where: { userId: DEFAULT_USER_ID } }),
      this.prisma.playlist.findMany({
        where: { userId: DEFAULT_USER_ID },
        include: {
          thumbnailVideo: { select: { youtubeId: true } },
          items: {
            include: { video: { select: { youtubeId: true } } },
            orderBy: { position: 'asc' },
          },
        },
      }),
      this.prisma.video.findMany({
        where: {
          OR: [
            { channel: { userId: DEFAULT_USER_ID } },
            { playlistItems: { some: { playlist: { userId: DEFAULT_USER_ID } } } },
            { markers: { some: { userId: DEFAULT_USER_ID } } },
            { progress: { some: { userId: DEFAULT_USER_ID } } },
          ],
        },
        include: {
          channel: { select: { youtubeId: true } },
          markers: { where: { userId: DEFAULT_USER_ID }, orderBy: { position: 'asc' } },
          progress: {
            where: { userId: DEFAULT_USER_ID },
            select: { position: true, isHidden: true, watchedAt: true },
          },
        },
      }),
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
      videos: videos.map((v) => {
        const state = v.progress?.[0]
        return {
          youtubeId: v.youtubeId,
          channelYoutubeId: v.channelYoutubeId ?? v.channel?.youtubeId ?? null,
          channelName: v.channelName,
          channelAvatarUrl: v.channelAvatarUrl,
          title: v.title,
          description: v.description ?? null,
          publishedAt: v.publishedAt.toISOString(),
          duration: v.duration ?? null,
          viewCount: v.viewCount ?? null,
          isHidden: state?.isHidden ?? false,
          isShort: v.isShort,
          isLive: v.isLive,
          watchedAt: state?.watchedAt ? state.watchedAt.toISOString() : null,
          savedPosition: state?.position ?? null,
        }
      }),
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
        where: { userId: DEFAULT_USER_ID, type: 'DEFAULT' },
        select: { id: true },
      })
      const defaultPlaylistIds = defaultPlaylists.map((p) => p.id)

      if (defaultPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: defaultPlaylistIds } } })
      }
      await tx.playlist.deleteMany({ where: { userId: DEFAULT_USER_ID, type: 'DEFAULT' } })

      const systemPlaylists = await tx.playlist.findMany({
        where: { userId: DEFAULT_USER_ID, type: { in: ['WATCH_LATER', 'LIKES'] } },
        select: { id: true },
      })
      const systemPlaylistIds = systemPlaylists.map((p) => p.id)

      if (systemPlaylistIds.length > 0) {
        await tx.playlistItem.deleteMany({ where: { playlistId: { in: systemPlaylistIds } } })
      }

      await tx.marker.deleteMany({ where: { userId: DEFAULT_USER_ID } })
      await tx.videoProgress.deleteMany({ where: { userId: DEFAULT_USER_ID } })
      await tx.channelFilter.deleteMany({ where: { channel: { userId: DEFAULT_USER_ID } } })
      await tx.channel.deleteMany({ where: { userId: DEFAULT_USER_ID } })
      await tx.category.deleteMany({ where: { userId: DEFAULT_USER_ID } })
      await tx.globalFilter.deleteMany({ where: { userId: DEFAULT_USER_ID } })
      await tx.video.deleteMany({
        where: {
          playlistItems: { none: {} },
          markers: { none: {} },
          progress: { none: {} },
        },
      })
    })
  }

  async importAll(dump: AppDump): Promise<void> {
    let importStep = 'starting'
    let importItem: Record<string, unknown> = {}
    const setImportContext = (step: string, item: Record<string, unknown> = {}) => {
      importStep = step
      importItem = item
    }

    this.logger.log(
      `Starting full import: categories=${dump.categories.length}, channels=${dump.channels.length}, globalFilters=${dump.globalFilters.length}, playlists=${dump.playlists.length}, videos=${dump.videos?.length ?? 0}, markers=${dump.markers?.length ?? 0}`,
    )

    try {
      await this.prisma.$transaction(
        async (tx) => {
          setImportContext('cleanup')
          const defaultPlaylists = await tx.playlist.findMany({
            where: { userId: DEFAULT_USER_ID, type: 'DEFAULT' },
            select: { id: true },
          })
          const defaultPlaylistIds = defaultPlaylists.map((p) => p.id)

          if (defaultPlaylistIds.length > 0) {
            await tx.playlistItem.deleteMany({ where: { playlistId: { in: defaultPlaylistIds } } })
          }
          await tx.playlist.deleteMany({ where: { userId: DEFAULT_USER_ID, type: 'DEFAULT' } })

          const systemPlaylists = await tx.playlist.findMany({
            where: { userId: DEFAULT_USER_ID, type: { in: ['WATCH_LATER', 'LIKES'] } },
            select: { id: true },
          })
          const systemPlaylistIds = systemPlaylists.map((p) => p.id)

          if (systemPlaylistIds.length > 0) {
            await tx.playlistItem.deleteMany({ where: { playlistId: { in: systemPlaylistIds } } })
          }

          await tx.channelFilter.deleteMany({ where: { channel: { userId: DEFAULT_USER_ID } } })
          await tx.channel.deleteMany({ where: { userId: DEFAULT_USER_ID } })
          await tx.category.deleteMany({ where: { userId: DEFAULT_USER_ID } })
          await tx.globalFilter.deleteMany({ where: { userId: DEFAULT_USER_ID } })
          await tx.marker.deleteMany({ where: { userId: DEFAULT_USER_ID } })
          await tx.videoProgress.deleteMany({ where: { userId: DEFAULT_USER_ID } })
          await tx.video.deleteMany({
            where: {
              playlistItems: { none: {} },
              markers: { none: {} },
              progress: { none: {} },
            },
          })
          this.logger.log('Import cleanup completed')

          const categoryNameToId = new Map<string, number>()
          for (const [index, cat] of dump.categories.entries()) {
            setImportContext('category', { index, name: cat.name })
            const created = await tx.category.create({
              data: {
                userId: DEFAULT_USER_ID,
                name: cat.name,
                position: cat.position,
                muted: cat.muted,
              },
            })
            categoryNameToId.set(cat.name, created.id)
          }
          this.logger.log(`Imported categories: ${dump.categories.length}`)

          const channelYoutubeIdToId = new Map<string, number>()
          for (const [index, ch] of dump.channels.entries()) {
            setImportContext('channel', {
              index,
              name: ch.name,
              youtubeId: ch.youtubeId,
              categoryName: ch.categoryName,
            })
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
                userId: DEFAULT_USER_ID,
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

            for (const [filterIndex, filter] of ch.filters.entries()) {
              setImportContext('channelFilter', {
                channelIndex: index,
                filterIndex,
                youtubeId,
                field: filter.field,
                mode: filter.mode,
                expressionCount: filter.expressions.length,
              })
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
          this.logger.log(`Imported channels: ${dump.channels.length}`)

          for (const [index, gf] of dump.globalFilters.entries()) {
            setImportContext('globalFilter', {
              index,
              field: gf.field,
              expressionCount: gf.expressions.length,
            })
            await tx.globalFilter.create({
              data: { userId: DEFAULT_USER_ID, field: gf.field, expressions: gf.expressions },
            })
          }
          this.logger.log(`Imported global filters: ${dump.globalFilters.length}`)

          const defaultPlaylistDumps = dump.playlists.filter((p) => !p.type || p.type === 'DEFAULT')
          const createdDefaultPlaylists = new Map<string, number>()
          for (const [index, pl] of defaultPlaylistDumps.entries()) {
            setImportContext('playlist', { index, name: pl.name, slug: pl.slug, type: pl.type })
            const created = await tx.playlist.create({
              data: {
                userId: DEFAULT_USER_ID,
                name: pl.name,
                slug: pl.slug,
                type: 'DEFAULT',
              },
            })
            createdDefaultPlaylists.set(pl.slug, created.id)
          }
          this.logger.log(`Imported default playlists: ${defaultPlaylistDumps.length}`)

          const youtubeIdToVideoId = new Map<string, number>()
          for (const [index, v] of (dump.videos ?? []).entries()) {
            setImportContext('video', {
              index,
              youtubeId: v.youtubeId,
              title: v.title,
              channelYoutubeId: v.channelYoutubeId,
            })
            const channelId =
              v.channelYoutubeId !== null
                ? (channelYoutubeIdToId.get(v.channelYoutubeId) ?? null)
                : null
            const videoData = {
              channelId,
              channelYoutubeId: v.channelYoutubeId,
              channelName: v.channelName,
              channelAvatarUrl: v.channelAvatarUrl,
              title: v.title,
              description: v.description,
              publishedAt: new Date(v.publishedAt),
              duration: v.duration,
              viewCount: v.viewCount,
              isShort: v.isShort,
              isLive: v.isLive,
            }
            const created = await tx.video.upsert({
              where: { youtubeId: v.youtubeId },
              create: {
                youtubeId: v.youtubeId,
                ...videoData,
              },
              update: videoData,
            })
            youtubeIdToVideoId.set(v.youtubeId, created.id)
            if (v.isHidden || v.watchedAt || v.savedPosition !== null) {
              await tx.videoProgress.upsert({
                where: { userId_videoId: { userId: DEFAULT_USER_ID, videoId: created.id } },
                create: {
                  userId: DEFAULT_USER_ID,
                  videoId: created.id,
                  position: v.savedPosition,
                  duration: v.duration,
                  isHidden: v.isHidden,
                  watchedAt: v.watchedAt ? new Date(v.watchedAt) : null,
                },
                update: {
                  position: v.savedPosition,
                  duration: v.duration,
                  isHidden: v.isHidden,
                  watchedAt: v.watchedAt ? new Date(v.watchedAt) : null,
                },
              })
            }
          }
          this.logger.log(`Imported videos: ${dump.videos?.length ?? 0}`)

          for (const [index, m] of (dump.markers ?? []).entries()) {
            setImportContext('marker', {
              index,
              videoYoutubeId: m.videoYoutubeId,
              position: m.position,
            })
            const videoId = youtubeIdToVideoId.get(m.videoYoutubeId)
            if (videoId === undefined) continue
            await tx.marker.create({
              data: { userId: DEFAULT_USER_ID, videoId, position: m.position, note: m.note },
            })
          }
          this.logger.log(`Imported markers: ${dump.markers?.length ?? 0}`)

          for (const [playlistIndex, pl] of defaultPlaylistDumps.entries()) {
            setImportContext('playlistItems', {
              playlistIndex,
              name: pl.name,
              slug: pl.slug,
              itemCount: pl.items?.length ?? 0,
            })
            const playlistId = createdDefaultPlaylists.get(pl.slug)
            if (playlistId === undefined) continue
            for (const [itemIndex, item] of (pl.items ?? []).entries()) {
              setImportContext('playlistItem', {
                playlistIndex,
                itemIndex,
                playlistName: pl.name,
                videoYoutubeId: item.videoYoutubeId,
              })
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
          this.logger.log('Imported default playlist items')

          const watchLaterPlaylist = await tx.playlist.findFirst({
            where: { userId: DEFAULT_USER_ID, type: 'WATCH_LATER' },
          })
          if (watchLaterPlaylist) {
            const watchLaterDump = dump.playlists.find((p) => p.type === 'WATCH_LATER')
            for (const [itemIndex, item] of (watchLaterDump?.items ?? []).entries()) {
              setImportContext('watchLaterItem', { itemIndex, videoYoutubeId: item.videoYoutubeId })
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

          const likesPlaylist = await tx.playlist.findFirst({
            where: { userId: DEFAULT_USER_ID, type: 'LIKES' },
          })
          if (likesPlaylist) {
            const likesDump = dump.playlists.find((p) => p.type === 'LIKES')
            for (const [itemIndex, item] of (likesDump?.items ?? []).entries()) {
              setImportContext('likesItem', { itemIndex, videoYoutubeId: item.videoYoutubeId })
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

          setImportContext('settings')
          await tx.settings.upsert({
            where: { userId: DEFAULT_USER_ID },
            create: { id: 1, userId: DEFAULT_USER_ID, ...dump.settings },
            update: { ...dump.settings },
          })
        },
        { maxWait: 10000, timeout: 120000 },
      )
    } catch (error) {
      this.logger.error(
        `Full import failed at step=${importStep} item=${JSON.stringify(importItem)}`,
        error instanceof Error ? error.stack : undefined,
      )
      throw error
    }

    if (Object.keys(dump.settings).length > 0) {
      await this.settingsService.update(dump.settings)
    }
    this.logger.log('Full import completed')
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
