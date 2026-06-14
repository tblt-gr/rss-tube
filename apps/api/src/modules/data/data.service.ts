import { BadRequestException, Injectable, Logger } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  AppDump,
  ImportOptions,
  ImportSummary,
} from '@shared/schemas/data.schema'
import type { UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { extractYoutubeIdFromThumbnailUrl } from '@shared/youtube-thumbnails'
import { PrismaService } from '../../database/prisma.service.js'
import { SettingsService } from '../settings/settings.service.js'

type ImportTx = Prisma.TransactionClient
type ImportType = ImportOptions['types'][number]
type ProgressCallback = (type: string, data: Partial<ImportSummary>) => void
type SystemPlaylistType = 'WATCH_LATER' | 'LIKES'

interface ImportContext {
  tx: ImportTx
  isReplace: boolean
  types: Set<ImportType>
  summary: ImportSummary
  setContext: (step: string, item?: Record<string, unknown>) => void
  categoryNameToId: Map<string, number>
  channelYoutubeIdToId: Map<string, number>
  youtubeIdToVideoId: Map<string, number>
}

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
    const effectiveOptions: ImportOptions = options ?? {
      mode: 'replace',
      types: [
        'categoriesAndChannels',
        'globalFilters',
        'playlists',
        'videos',
        'markers',
        'watchSessionsAndProgress',
        'settings',
      ],
    }

    const summary: ImportSummary = {
      categories: { created: 0, skipped: 0 },
      channels: { created: 0, skipped: 0 },
      globalFilters: { created: 0, skipped: 0 },
      playlists: { created: 0, skipped: 0, renamed: 0 },
      videos: { created: 0, skipped: 0 },
      markers: { created: 0, skipped: 0 },
      watchSessions: { created: 0 },
      videoProgress: { upserted: 0 },
      settings: { applied: false },
    }

    let importStep = 'starting'
    let importItem: Record<string, unknown> = {}
    const setContext = (step: string, item: Record<string, unknown> = {}) => {
      importStep = step
      importItem = item
    }

    this.logger.log(
      `Starting import: mode=${effectiveOptions.mode}, types=${effectiveOptions.types.join(',')}, categories=${dump.categories.length}, channels=${dump.channels.length}`,
    )

    try {
      await this.prisma.$transaction(
        async (tx) => {
          const ctx: ImportContext = {
            tx,
            isReplace: effectiveOptions.mode === 'replace',
            types: new Set(effectiveOptions.types),
            summary,
            setContext,
            categoryNameToId: new Map(),
            channelYoutubeIdToId: new Map(),
            youtubeIdToVideoId: new Map(),
          }

          if (ctx.isReplace) {
            await this.cleanup(ctx)
          }

          await this.importCategoriesAndChannels(ctx, dump)
          onProgress?.('categoriesAndChannels', {
            categories: summary.categories,
            channels: summary.channels,
          })

          await this.importGlobalFilters(ctx, dump)
          onProgress?.('globalFilters', { globalFilters: summary.globalFilters })

          await this.importVideos(ctx, dump)
          onProgress?.('videos', { videos: summary.videos, videoProgress: summary.videoProgress })

          await this.importMarkers(ctx, dump)
          onProgress?.('markers', { markers: summary.markers })

          await this.importWatchSessions(ctx, dump)
          onProgress?.('watchSessionsAndProgress', { watchSessions: summary.watchSessions })

          await this.importPlaylists(ctx, dump)
          onProgress?.('playlists', { playlists: summary.playlists })

          if (ctx.types.has('settings')) {
            await this.importSettingsInTx(ctx, dump)
            onProgress?.('settings', { settings: summary.settings })
          }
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

    if (effectiveOptions.types.includes('settings') && Object.keys(dump.settings).length > 0) {
      await this.settingsService.update(dump.settings)
    }
    this.logger.log('Full import completed')

    return summary
  }

  private async cleanup(ctx: ImportContext): Promise<void> {
    const { tx, types } = ctx
    ctx.setContext('cleanup')

    if (types.has('playlists')) {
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
    }

    if (types.has('watchSessionsAndProgress')) {
      await tx.watchSession.deleteMany()
    }

    if (types.has('categoriesAndChannels')) {
      await tx.channelFilter.deleteMany()
      await tx.channel.deleteMany()
      await tx.category.deleteMany()
    }

    if (types.has('globalFilters')) {
      await tx.globalFilter.deleteMany()
    }

    if (types.has('markers')) {
      await tx.marker.deleteMany()
    }

    if (types.has('videos')) {
      await tx.video.deleteMany()
    }

    this.logger.log('Import cleanup completed')
  }

  private async importCategoriesAndChannels(ctx: ImportContext, dump: AppDump): Promise<void> {
    if (ctx.types.has('categoriesAndChannels')) {
      await this.importCategories(ctx, dump)
      await this.importChannels(ctx, dump)
    } else {
      await this.loadExistingChannelMap(ctx)
    }

    this.logger.log(
      `Categories: ${ctx.summary.categories.created} created, ${ctx.summary.categories.skipped} skipped`,
    )
    this.logger.log(
      `Channels: ${ctx.summary.channels.created} created, ${ctx.summary.channels.skipped} skipped`,
    )
  }

  private async importCategories(ctx: ImportContext, dump: AppDump): Promise<void> {
    const { tx, summary, categoryNameToId } = ctx

    if (ctx.isReplace) {
      for (const [index, cat] of dump.categories.entries()) {
        ctx.setContext('category', { index, name: cat.name })
        const created = await tx.category.create({
          data: { name: cat.name, position: cat.position, muted: cat.muted },
        })
        categoryNameToId.set(cat.name, created.id)
        summary.categories.created++
      }
      return
    }

    const existingCategories = await tx.category.findMany({ select: { id: true, name: true } })
    const existingCatNames = new Set(existingCategories.map((c) => c.name))
    for (const c of existingCategories) {
      categoryNameToId.set(c.name, c.id)
    }

    for (const cat of dump.categories) {
      if (existingCatNames.has(cat.name)) {
        summary.categories.skipped++
      } else {
        const created = await tx.category.create({
          data: { name: cat.name, position: cat.position, muted: cat.muted },
        })
        categoryNameToId.set(cat.name, created.id)
        summary.categories.created++
      }
    }
  }

  private async importChannels(ctx: ImportContext, dump: AppDump): Promise<void> {
    const { tx, summary, channelYoutubeIdToId } = ctx

    if (ctx.isReplace) {
      for (const [index, ch] of dump.channels.entries()) {
        ctx.setContext('channel', { index, name: ch.name, youtubeId: ch.youtubeId })
        const youtubeId = ch.youtubeId.trim()
        if (!youtubeId) {
          throw new BadRequestException('Invalid YouTube channel id')
        }
        this.assertChannelCategoriesKnown(ctx, ch)
        await this.createChannelWithRelations(ctx, ch, youtubeId, index)
      }
      return
    }

    const existingChannels = await tx.channel.findMany({ select: { id: true, youtubeId: true } })
    const existingChannelYoutubeIds = new Set(existingChannels.map((c) => c.youtubeId))
    for (const c of existingChannels) {
      if (c.youtubeId) channelYoutubeIdToId.set(c.youtubeId, c.id)
    }

    for (const [index, ch] of dump.channels.entries()) {
      const youtubeId = ch.youtubeId.trim()
      if (!youtubeId) continue
      if (existingChannelYoutubeIds.has(youtubeId)) {
        summary.channels.skipped++
        continue
      }
      ctx.setContext('channel', { index, name: ch.name, youtubeId })
      await this.createChannelWithRelations(ctx, ch, youtubeId, index)
    }
  }

  private async createChannelWithRelations(
    ctx: ImportContext,
    ch: AppDump['channels'][number],
    youtubeId: string,
    index: number,
  ): Promise<void> {
    const { tx, summary, categoryNameToId, channelYoutubeIdToId } = ctx

    const created = await tx.channel.create({
      data: {
        name: ch.name,
        youtubeId,
        avatarUrl: ch.avatarUrl,
        muted: ch.muted,
        filterShorts: ch.filterShorts,
        filterLive: ch.filterLive,
        lastFetchedAt: ch.lastFetchedAt ? new Date(ch.lastFetchedAt) : null,
      },
    })
    channelYoutubeIdToId.set(youtubeId, created.id)
    summary.channels.created++

    for (const catName of this.channelCategoryNames(ch)) {
      const categoryId = categoryNameToId.get(catName)
      if (categoryId === undefined) {
        throw new BadRequestException(`Unknown category: ${catName}`)
      }
      await tx.channelCategory.create({
        data: { channelId: created.id, categoryId },
      })
    }

    for (const [filterIndex, filter] of ch.filters.entries()) {
      ctx.setContext('channelFilter', {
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

  private channelCategoryNames(ch: AppDump['channels'][number]): string[] {
    if (ch.categoryNames && ch.categoryNames.length > 0) return ch.categoryNames
    if (ch.categoryName) return [ch.categoryName]
    return []
  }

  private assertChannelCategoriesKnown(
    ctx: ImportContext,
    ch: AppDump['channels'][number],
  ): void {
    for (const catName of this.channelCategoryNames(ch)) {
      if (!ctx.categoryNameToId.has(catName)) {
        throw new BadRequestException(`Unknown category: ${catName}`)
      }
    }
  }

  private async loadExistingChannelMap(ctx: ImportContext): Promise<void> {
    const existingChannels = await ctx.tx.channel.findMany({
      select: { id: true, youtubeId: true },
    })
    for (const c of existingChannels) {
      if (c.youtubeId) ctx.channelYoutubeIdToId.set(c.youtubeId, c.id)
    }
  }

  private async importGlobalFilters(ctx: ImportContext, dump: AppDump): Promise<void> {
    if (!ctx.types.has('globalFilters')) return
    const { tx, summary } = ctx

    if (ctx.isReplace) {
      for (const [index, gf] of dump.globalFilters.entries()) {
        ctx.setContext('globalFilter', {
          index,
          field: gf.field,
          expressionCount: gf.expressions.length,
        })
        await tx.globalFilter.create({
          data: { field: gf.field, expressions: gf.expressions },
        })
        summary.globalFilters.created++
      }
      return
    }

    const existingGF = await tx.globalFilter.findMany({
      select: { field: true, expressions: true },
    })
    for (const gf of dump.globalFilters) {
      const isDuplicate = existingGF.some(
        (e) =>
          e.field === gf.field &&
          e.expressions.length === gf.expressions.length &&
          e.expressions.every((expr, i) => expr === gf.expressions[i]),
      )
      if (isDuplicate) {
        summary.globalFilters.skipped++
      } else {
        await tx.globalFilter.create({
          data: { field: gf.field, expressions: gf.expressions },
        })
        summary.globalFilters.created++
      }
    }
  }

  private async importVideos(ctx: ImportContext, dump: AppDump): Promise<void> {
    if (ctx.types.has('videos')) {
      if (ctx.isReplace) {
        for (const [index, v] of (dump.videos ?? []).entries()) {
          await this.createVideo(ctx, v, index)
        }
      } else {
        await this.importVideosMerge(ctx, dump)
      }
    } else if (ctx.types.has('markers') || ctx.types.has('watchSessionsAndProgress')) {
      await this.loadExistingVideoMap(ctx)
    }

    this.logger.log(
      `Videos: ${ctx.summary.videos.created} created, ${ctx.summary.videos.skipped} skipped`,
    )
  }

  private async importVideosMerge(ctx: ImportContext, dump: AppDump): Promise<void> {
    const { tx, summary, youtubeIdToVideoId } = ctx

    const existingVideos = await tx.video.findMany({
      select: { id: true, youtubeId: true, watchedAt: true, savedPosition: true },
    })
    const existingVideoMap = new Map(
      existingVideos.map((ev) => [
        ev.youtubeId,
        { id: ev.id, watchedAt: ev.watchedAt, savedPosition: ev.savedPosition },
      ]),
    )
    for (const [youtubeId, ev] of existingVideoMap) {
      youtubeIdToVideoId.set(youtubeId, ev.id)
    }

    for (const [index, v] of (dump.videos ?? []).entries()) {
      if (youtubeIdToVideoId.has(v.youtubeId)) {
        const existingVideo = existingVideoMap.get(v.youtubeId)
        if (
          v.watchedAt &&
          (!existingVideo?.watchedAt || new Date(v.watchedAt) > existingVideo.watchedAt)
        ) {
          await tx.video.update({
            where: { youtubeId: v.youtubeId },
            data: { watchedAt: new Date(v.watchedAt), savedPosition: v.savedPosition },
          })
          summary.videoProgress.upserted++
        }
        summary.videos.skipped++
      } else {
        await this.createVideo(ctx, v, index)
      }
    }
  }

  private async createVideo(
    ctx: ImportContext,
    v: NonNullable<AppDump['videos']>[number],
    index: number,
  ): Promise<void> {
    ctx.setContext('video', {
      index,
      youtubeId: v.youtubeId,
      title: v.title,
      channelYoutubeId: v.channelYoutubeId,
    })
    const channelId =
      v.channelYoutubeId !== null
        ? (ctx.channelYoutubeIdToId.get(v.channelYoutubeId) ?? null)
        : null
    const created = await ctx.tx.video.create({
      data: {
        youtubeId: v.youtubeId,
        channelId,
        channelYoutubeId: v.channelYoutubeId,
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
    ctx.youtubeIdToVideoId.set(v.youtubeId, created.id)
    ctx.summary.videos.created++
  }

  private async loadExistingVideoMap(ctx: ImportContext): Promise<void> {
    const existingVideos = await ctx.tx.video.findMany({ select: { id: true, youtubeId: true } })
    for (const ev of existingVideos) {
      ctx.youtubeIdToVideoId.set(ev.youtubeId, ev.id)
    }
  }

  private async importMarkers(ctx: ImportContext, dump: AppDump): Promise<void> {
    if (ctx.types.has('markers')) {
      const { tx, summary, youtubeIdToVideoId } = ctx

      if (ctx.isReplace) {
        for (const [index, m] of (dump.markers ?? []).entries()) {
          ctx.setContext('marker', { index, videoYoutubeId: m.videoYoutubeId, position: m.position })
          const videoId = youtubeIdToVideoId.get(m.videoYoutubeId)
          if (videoId === undefined) continue
          await tx.marker.create({ data: { videoId, position: m.position, note: m.note } })
          summary.markers.created++
        }
      } else {
        const existingMarkers = await tx.marker.findMany({
          select: { videoId: true, position: true },
        })
        const existingMarkerKeys = new Set(existingMarkers.map((m) => `${m.videoId}:${m.position}`))

        for (const [index, m] of (dump.markers ?? []).entries()) {
          ctx.setContext('marker', { index, videoYoutubeId: m.videoYoutubeId, position: m.position })
          const videoId = youtubeIdToVideoId.get(m.videoYoutubeId)
          if (videoId === undefined) continue
          const key = `${videoId}:${m.position}`
          if (existingMarkerKeys.has(key)) {
            summary.markers.skipped++
          } else {
            await tx.marker.create({ data: { videoId, position: m.position, note: m.note } })
            summary.markers.created++
          }
        }
      }
    }

    this.logger.log(
      `Markers: ${ctx.summary.markers.created} created, ${ctx.summary.markers.skipped} skipped`,
    )
  }

  private async importWatchSessions(ctx: ImportContext, dump: AppDump): Promise<void> {
    if (ctx.types.has('watchSessionsAndProgress')) {
      const watchSessionsData = (dump.watchSessions ?? [])
        .map((ws) => {
          const videoId = ctx.youtubeIdToVideoId.get(ws.videoYoutubeId)
          if (videoId === undefined) return null
          return {
            videoId,
            startedAt: new Date(ws.startedAt),
            endedAt: ws.endedAt ? new Date(ws.endedAt) : null,
            watchedDuration: ws.watchedDuration,
            maxPosition: ws.maxPosition,
            completionState: ws.completionState,
          }
        })
        .filter((ws): ws is NonNullable<typeof ws> => ws !== null)
      if (watchSessionsData.length > 0) {
        await ctx.tx.watchSession.createMany({ data: watchSessionsData })
      }
      ctx.summary.watchSessions.created = watchSessionsData.length
    }

    this.logger.log(`Watch sessions: ${ctx.summary.watchSessions.created} created`)
  }

  private async importPlaylists(ctx: ImportContext, dump: AppDump): Promise<void> {
    if (!ctx.types.has('playlists')) return

    const defaultPlaylistDumps = dump.playlists.filter((p) => !p.type || p.type === 'DEFAULT')
    const createdDefaultPlaylists = await this.createDefaultPlaylists(ctx, defaultPlaylistDumps)
    await this.populateDefaultPlaylistItems(ctx, defaultPlaylistDumps, createdDefaultPlaylists)

    await this.importSystemPlaylistItems(ctx, dump, 'WATCH_LATER', 'watchLaterItem')
    await this.importSystemPlaylistItems(ctx, dump, 'LIKES', 'likesItem')
  }

  private async createDefaultPlaylists(
    ctx: ImportContext,
    defaultPlaylistDumps: AppDump['playlists'],
  ): Promise<Map<string, number>> {
    const { tx, summary } = ctx
    const createdDefaultPlaylists = new Map<string, number>()

    if (ctx.isReplace) {
      for (const [index, pl] of defaultPlaylistDumps.entries()) {
        ctx.setContext('playlist', { index, name: pl.name, slug: pl.slug, type: pl.type })
        const created = await tx.playlist.create({
          data: { name: pl.name, slug: pl.slug, type: 'DEFAULT' },
        })
        createdDefaultPlaylists.set(pl.slug, created.id)
        summary.playlists.created++
      }
      return createdDefaultPlaylists
    }

    const existingPlaylists = await tx.playlist.findMany({
      where: { type: 'DEFAULT' },
      select: { id: true, name: true, slug: true },
    })
    const existingPlNames = new Set(existingPlaylists.map((p) => p.name))
    const existingPlSlugs = new Set(existingPlaylists.map((p) => p.slug))

    for (const [index, pl] of defaultPlaylistDumps.entries()) {
      ctx.setContext('playlist', { index, name: pl.name, slug: pl.slug, type: pl.type })

      let finalName = pl.name
      let counter = 2
      while (existingPlNames.has(finalName)) {
        finalName = `${pl.name} (${counter})`
        counter++
      }

      let finalSlug = pl.slug
      let slugCounter = 2
      while (existingPlSlugs.has(finalSlug)) {
        finalSlug = `${pl.slug}-${slugCounter}`
        slugCounter++
      }

      const wasRenamed = finalName !== pl.name
      const created = await tx.playlist.create({
        data: { name: finalName, slug: finalSlug, type: 'DEFAULT' },
      })
      createdDefaultPlaylists.set(pl.slug, created.id)
      existingPlNames.add(finalName)
      existingPlSlugs.add(finalSlug)
      summary.playlists.created++
      if (wasRenamed) summary.playlists.renamed++
    }

    return createdDefaultPlaylists
  }

  private async populateDefaultPlaylistItems(
    ctx: ImportContext,
    defaultPlaylistDumps: AppDump['playlists'],
    createdDefaultPlaylists: Map<string, number>,
  ): Promise<void> {
    const { tx, youtubeIdToVideoId } = ctx

    for (const [playlistIndex, pl] of defaultPlaylistDumps.entries()) {
      ctx.setContext('playlistItems', {
        playlistIndex,
        name: pl.name,
        slug: pl.slug,
        itemCount: pl.items?.length ?? 0,
      })
      const playlistId = createdDefaultPlaylists.get(pl.slug)
      if (playlistId === undefined) continue
      const seenVideoIds = new Set<number>()
      for (const [itemIndex, item] of (pl.items ?? []).entries()) {
        ctx.setContext('playlistItem', {
          playlistIndex,
          itemIndex,
          playlistName: pl.name,
          videoYoutubeId: item.videoYoutubeId,
        })
        const videoId = youtubeIdToVideoId.get(item.videoYoutubeId)
        if (videoId === undefined) continue
        if (seenVideoIds.has(videoId)) continue
        seenVideoIds.add(videoId)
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
  }

  private async importSystemPlaylistItems(
    ctx: ImportContext,
    dump: AppDump,
    type: SystemPlaylistType,
    step: string,
  ): Promise<void> {
    const { tx, youtubeIdToVideoId } = ctx

    const playlist = await tx.playlist.findFirst({ where: { type } })
    if (!playlist) return

    const playlistDump = dump.playlists.find((p) => p.type === type)
    const seenVideoIds = ctx.isReplace
      ? new Set<number>()
      : new Set(
          (
            await tx.playlistItem.findMany({
              where: { playlistId: playlist.id },
              select: { videoId: true },
            })
          ).map((it) => it.videoId),
        )

    for (const [itemIndex, item] of (playlistDump?.items ?? []).entries()) {
      ctx.setContext(step, { itemIndex, videoYoutubeId: item.videoYoutubeId })
      const videoId = youtubeIdToVideoId.get(item.videoYoutubeId)
      if (videoId === undefined) continue
      if (seenVideoIds.has(videoId)) continue
      seenVideoIds.add(videoId)
      await tx.playlistItem.create({
        data: { playlistId: playlist.id, videoId, position: item.position },
      })
    }

    const thumbnailVideoId = this.resolveDumpThumbnailVideoId(playlistDump, youtubeIdToVideoId)
    if (thumbnailVideoId !== null) {
      await tx.playlist.update({
        where: { id: playlist.id },
        data: { thumbnailVideoId },
      })
    }
  }

  private async importSettingsInTx(ctx: ImportContext, dump: AppDump): Promise<void> {
    ctx.setContext('settings')
    await ctx.tx.settings.upsert({
      where: { id: 1 },
      create: { id: 1, ...dump.settings },
      update: { ...dump.settings },
    })
    ctx.summary.settings.applied = true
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
