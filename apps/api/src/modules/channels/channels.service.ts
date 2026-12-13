import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { runBoundedBatch } from '@common/batch/run-bounded-batch'
import type {
  Channel,
  ChannelListQuery,
  ChannelListResponse,
  CreateChannelDto,
  DeleteChannelDto,
  ResolveChannelResponse,
  UpdateChannelDto,
} from '@shared/schemas/channel.schema'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '@database/prisma.service'
import { RssService, type RssVideoEntry } from '@modules/feed/rss.service'
import { FeedService } from '@modules/feed/feed.service'
import { SettingsService } from '@modules/settings/settings.service'
import { YoutubeMetadataService } from '@modules/youtube/youtube-metadata.service'
import { EventsGateway } from '@websocket/events.gateway'
import { toRssUrl } from '@lib/youtube-utils'
import { compareTextInsensitive } from '@lib/text-sort'
import { applyGlobalFilters } from '@modules/feed/filter-entries'
import { describeHttpError } from '@lib/error-redaction'
import { isYoutubeHandle } from '@shared/youtube-id'

type ResolvedChannelInput = {
  youtubeId: string
  pageName?: string | null
}

type ChannelMetadataInput = {
  id: number
  youtubeId: string
  name: string
  avatarUrl: string | null
  bannerUrl: string | null
}

const ENABLED_FILTERS = { where: { isEnabled: true } }
const ENABLED_FILTER_PREVIEWS = {
  ...ENABLED_FILTERS,
  orderBy: { createdAt: 'asc' as const },
  take: 3,
}

@Injectable()
export class ChannelsService {
  private readonly logger = new Logger(ChannelsService.name)
  private metadataRefreshInProgress = false
  private metadataRefreshCancelRequested = false

  constructor(
    private readonly prisma: PrismaService,
    private readonly rss: RssService,
    private readonly feedService: FeedService,
    private readonly settingsService: SettingsService,
    private readonly youtubeMetadata: YoutubeMetadataService,
    private readonly events: EventsGateway,
    private readonly configService: ConfigService,
  ) {}

  async create(dto: CreateChannelDto): Promise<Channel> {
    const youtubeId = (await this.resolveYoutubeId(dto.input))?.youtubeId
    if (!youtubeId) {
      throw new BadRequestException({ code: ErrorCode.INVALID_CHANNEL_URL })
    }

    const existing = await this.prisma.channel.findUnique({ where: { youtubeId } })
    if (existing && !existing.muted) {
      throw new ConflictException({ code: ErrorCode.CHANNEL_ALREADY_EXISTS })
    }

    const { name, avatarUrl, bannerUrl, entries } = await this.resolveChannelMetadata(
      youtubeId,
      existing?.avatarUrl ?? null,
      existing?.bannerUrl ?? null,
    )

    const categoryIds = dto.categoryIds ?? []
    if (categoryIds.length > 0) {
      const foundCategories = await this.prisma.category.findMany({
        where: { id: { in: categoryIds } },
        select: { id: true },
      })
      if (foundCategories.length !== categoryIds.length) {
        throw new BadRequestException({ code: ErrorCode.CATEGORY_NOT_FOUND })
      }
    }

    const channel = existing
      ? await this.prisma.channel.update({
          where: { id: existing.id },
          data: {
            name,
            youtubeId,
            avatarUrl,
            bannerUrl,
            muted: false,
            lastFetchedAt: new Date(),
          },
          include: { categories: true, filters: true },
        })
      : await this.prisma.channel.create({
          data: {
            name,
            youtubeId,
            avatarUrl,
            bannerUrl,
            lastFetchedAt: new Date(),
          },
          include: { categories: true, filters: true },
        })

    // When re-subscribing (existing muted channel) with no categoryIds, existing categories are intentionally preserved.
    await this.syncChannelCategories(channel.id, categoryIds, !!existing)

    const settings = await this.settingsService.findOne()
    const periodDate = new Date()
    periodDate.setDate(periodDate.getDate() - settings.feedPeriodDays)

    const periodFiltered = entries.filter((e) => e.publishedAt >= periodDate)
    const globalFilters = await this.prisma.globalFilter.findMany({
      where: { isEnabled: true },
    })
    const filtered = applyGlobalFilters(
      periodFiltered,
      globalFilters as { field: 'TITLE' | 'DESCRIPTION'; expressions: string[] }[],
      settings.hideNoDescriptionGlobal ?? false,
    )

    if (filtered.length > 0) {
      await this.feedService.upsertChannelVideos(
        { id: channel.id, name: channel.name, youtubeId, avatarUrl },
        filtered,
        { skipShortsOnImport: settings.skipShortsOnImport ?? true },
      )
    }

    this.logger.log(
      `Channel created: "${channel.name}" (${toRssUrl(channel.youtubeId)}) with ${entries.length} videos`,
    )

    const channelWithCategories = await this.prisma.channel.findUnique({
      where: { id: channel.id },
      include: { categories: true, filters: ENABLED_FILTER_PREVIEWS },
    })
    return this.toDto(channelWithCategories!)
  }

  private async resolveChannelMetadata(
    youtubeId: string,
    fallbackAvatarUrl: string | null,
    fallbackBannerUrl: string | null,
  ): Promise<{
    name: string
    avatarUrl: string | null
    bannerUrl: string | null
    entries: RssVideoEntry[]
  }> {
    const rssUrl = toRssUrl(youtubeId)
    const entries = await this.rss.fetchChannelVideos(rssUrl)
    const name = entries[0]?.authorName ?? 'Unknown Channel'
    const channelMeta = await this.youtubeMetadata.resolveChannelMeta(
      `https://www.youtube.com/channel/${youtubeId}`,
    )
    const avatarUrl = channelMeta.avatarUrl ?? fallbackAvatarUrl
    const bannerUrl = channelMeta.bannerUrl ?? fallbackBannerUrl
    return { name, avatarUrl, bannerUrl, entries }
  }

  private async syncChannelCategories(
    channelId: number,
    categoryIds: number[],
    isUpdate: boolean,
  ): Promise<void> {
    if (categoryIds.length === 0) return

    if (isUpdate) {
      await this.prisma.$transaction([
        this.prisma.channelCategory.deleteMany({ where: { channelId } }),
        this.prisma.channelCategory.createMany({
          data: categoryIds.map((cid) => ({ channelId, categoryId: cid })),
          skipDuplicates: true,
        }),
      ])
    } else {
      await this.prisma.channelCategory.createMany({
        data: categoryIds.map((cid) => ({ channelId, categoryId: cid })),
        skipDuplicates: true,
      })
    }
  }

  async resolve(input: string): Promise<ResolveChannelResponse> {
    const resolved = await this.resolveYoutubeId(input)
    if (!resolved) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_UNRESOLVABLE })
    }

    const { youtubeId, pageName } = resolved
    const stored = await this.prisma.channel.findUnique({
      where: { youtubeId },
      select: { name: true },
    })
    if (stored) return { youtubeChannelId: youtubeId, name: stored.name }

    const name =
      pageName !== undefined
        ? pageName
        : (
            await this.youtubeMetadata.resolveChannelMeta(
              `https://www.youtube.com/channel/${youtubeId}`,
            )
          ).name
    return { youtubeChannelId: youtubeId, name }
  }

  private async resolveYoutubeId(input: string): Promise<ResolvedChannelInput | null> {
    const trimmed = input.trim()

    if (/^UC[\w-]+$/.test(trimmed)) {
      return { youtubeId: trimmed }
    }

    if (trimmed.startsWith('@') && !trimmed.includes('/') && isYoutubeHandle(trimmed)) {
      return this.resolveFromChannelPage(`https://www.youtube.com/${trimmed}`)
    }

    try {
      const parsed = new URL(trimmed)
      const rssChannelId = parsed.searchParams.get('channel_id')
      if (rssChannelId && /^UC[\w-]+$/.test(rssChannelId)) {
        return { youtubeId: rssChannelId }
      }

      const channelMatch = parsed.pathname.match(/^\/channel\/(UC[\w-]+)\/?$/)
      if (channelMatch) {
        return { youtubeId: channelMatch[1] }
      }

      if (parsed.hostname === 'youtube.com' || parsed.hostname === 'www.youtube.com') {
        const handle = /^\/(@[^/]+)\/?$/.exec(parsed.pathname)?.[1]
        const isNamedPath = /^\/(?:c|user)\/[^/]+\/?$/.test(parsed.pathname)
        if (isNamedPath || (handle !== undefined && isYoutubeHandle(handle))) {
          parsed.hostname = 'www.youtube.com'
          return await this.resolveFromChannelPage(parsed.href)
        }
      }
    } catch {
      return null
    }

    return null
  }

  private async resolveFromChannelPage(pageUrl: string): Promise<ResolvedChannelInput | null> {
    const { channelId, name } = await this.youtubeMetadata.resolveChannelMeta(pageUrl)
    return channelId ? { youtubeId: channelId, pageName: name } : null
  }

  async findAll(
    query: ChannelListQuery = { limit: DEFAULT_PAGE_LIMIT },
  ): Promise<Channel[] | ChannelListResponse> {
    const nameFilter =
      query.search && query.search.length > 0
        ? { name: { contains: query.search, mode: 'insensitive' as const } }
        : undefined

    if (query.page !== undefined) {
      const [total, channels] = await this.prisma.$transaction([
        this.prisma.channel.count({ where: nameFilter }),
        this.prisma.channel.findMany({
          where: nameFilter,
          orderBy: [{ nameSort: 'asc' }, { id: 'asc' }],
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            categories: true,
            filters: ENABLED_FILTER_PREVIEWS,
          },
        }),
      ])
      return {
        channels: channels.map((c) => this.toDto(c)),
        page: query.page,
        totalPages: Math.ceil(total / query.limit),
        total,
      }
    }

    const channels = await this.prisma.channel.findMany({
      where: nameFilter,
      orderBy: [{ nameSort: 'asc' }, { id: 'asc' }],
      include: {
        categories: true,
        filters: ENABLED_FILTER_PREVIEWS,
      },
    })
    return channels.map((c) => this.toDto(c))
  }

  async findOne(id: number): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({
      where: { id },
      include: { categories: true, filters: ENABLED_FILTERS },
    })
    if (!channel) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_NOT_FOUND })
    }
    return this.toDto(channel)
  }

  async update(id: number, dto: UpdateChannelDto): Promise<Channel> {
    await this.findOne(id)
    const { categoryIds, ...prismaData } = dto

    if (categoryIds !== undefined && categoryIds.length > 0) {
      const foundCategories = await this.prisma.category.findMany({
        where: { id: { in: categoryIds } },
        select: { id: true },
      })
      if (foundCategories.length !== categoryIds.length) {
        throw new BadRequestException({ code: ErrorCode.CATEGORY_NOT_FOUND })
      }
    }

    const channelWithCategories = await this.prisma.$transaction(async (tx) => {
      await tx.channel.update({ where: { id }, data: prismaData })
      if (categoryIds !== undefined) {
        await tx.channelCategory.deleteMany({ where: { channelId: id } })
        if (categoryIds.length > 0) {
          await tx.channelCategory.createMany({
            data: categoryIds.map((cid) => ({ channelId: id, categoryId: cid })),
            skipDuplicates: true,
          })
        }
      }
      return tx.channel.findUnique({
        where: { id },
        include: { categories: true, filters: ENABLED_FILTER_PREVIEWS },
      })
    })
    return this.toDto(channelWithCategories!)
  }

  async refreshMetadata(id: number): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({
      where: { id },
      include: { categories: true, filters: ENABLED_FILTERS },
    })
    if (!channel) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_NOT_FOUND })
    }
    if (!channel.youtubeId) {
      throw new BadRequestException({ code: ErrorCode.INVALID_CHANNEL_URL })
    }

    const updated = await this.applyChannelMetadata(channel as ChannelMetadataInput)
    return this.toDto(updated)
  }

  private async applyChannelMetadata(channel: ChannelMetadataInput) {
    const rssUrl = toRssUrl(channel.youtubeId)
    const [entries, channelMeta] = await Promise.all([
      this.rss.fetchChannelVideos(rssUrl),
      this.youtubeMetadata.resolveChannelMeta(
        `https://www.youtube.com/channel/${channel.youtubeId}`,
      ),
    ])
    const name = entries[0]?.authorName ?? channel.name
    const avatarUrl = channelMeta.avatarUrl ?? channel.avatarUrl
    const bannerUrl = channelMeta.bannerUrl ?? channel.bannerUrl

    const updated = await this.prisma.channel.update({
      where: { id: channel.id },
      data: {
        name,
        avatarUrl,
        bannerUrl,
      },
      include: { categories: true, filters: ENABLED_FILTERS },
    })

    await this.prisma.video.updateMany({
      where: {
        OR: [{ channelId: channel.id }, { channelId: null, channelYoutubeId: channel.youtubeId }],
      },
      data: { channelName: name, channelAvatarUrl: avatarUrl },
    })

    return updated
  }

  async refreshAllMetadata(): Promise<void> {
    if (this.metadataRefreshInProgress) {
      this.logger.warn('Channel metadata refresh already in progress, skipping')
      return
    }
    this.metadataRefreshInProgress = true
    this.metadataRefreshCancelRequested = false
    let updated = 0
    let failed = 0

    try {
      const channels = await this.prisma.channel.findMany({
        where: { muted: false, youtubeId: { not: null } },
      })
      channels.sort((a, b) => compareTextInsensitive(a.name, b.name))

      const total = channels.length
      this.logger.log(`Starting channel metadata refresh for ${total} channels`)

      const concurrency = this.configService.get<number>('CHANNEL_METADATA_CONCURRENCY') ?? 1
      const delayMs = this.configService.get<number>('CHANNEL_METADATA_DELAY_MS') ?? 1000

      await runBoundedBatch(channels, {
        concurrency,
        delayMs,
        isCancelled: () => this.metadataRefreshCancelRequested,
        onItem: async (channel) => {
          try {
            await this.applyChannelMetadata(channel as ChannelMetadataInput)
            updated++
          } catch (error) {
            failed++
            this.logger.warn(
              `Metadata refresh failed for "${channel.name}": ${describeHttpError(error)}`,
            )
          }
        },
        onProgress: (processed, progressTotal, channel) => {
          this.events.emitChannelsMetadataProgress(processed, progressTotal, channel.name)
        },
      })

      this.logger.log(`Channel metadata refresh complete: ${updated} updated, ${failed} failed`)
    } catch (error) {
      this.logger.error(`Channel metadata refresh aborted: ${describeHttpError(error)}`)
    } finally {
      const cancelled = this.metadataRefreshCancelRequested
      this.metadataRefreshInProgress = false
      this.metadataRefreshCancelRequested = false
      this.events.emitChannelsMetadataComplete(updated, failed, cancelled)
    }
  }

  cancelRefreshAllMetadata(): void {
    if (this.metadataRefreshInProgress) {
      this.metadataRefreshCancelRequested = true
    }
  }

  async remove(id: number, options: DeleteChannelDto = { keepVideosInFeed: false }): Promise<void> {
    const channel = await this.findOne(id)
    const videoWhere = channel.youtubeChannelId
      ? {
          OR: [{ channelId: id }, { channelId: null, channelYoutubeId: channel.youtubeChannelId }],
        }
      : { channelId: id }
    const videos = await this.prisma.video.findMany({
      where: videoWhere,
      select: {
        id: true,
        playlistItems: { select: { id: true }, take: 1 },
        markers: { select: { id: true }, take: 1 },
      },
    })

    const keepIds = options.keepVideosInFeed
      ? videos.map((video) => video.id)
      : videos
          .filter((video) => video.playlistItems.length > 0 || video.markers.length > 0)
          .map((video) => video.id)
    const deleteIds = options.keepVideosInFeed
      ? []
      : videos
          .filter((video) => video.playlistItems.length === 0 && video.markers.length === 0)
          .map((video) => video.id)

    const operations = []
    if (deleteIds.length > 0) {
      operations.push(
        this.prisma.video.deleteMany({
          where: { id: { in: deleteIds } },
        }),
      )
    }
    if (keepIds.length > 0) {
      operations.push(
        this.prisma.video.updateMany({
          where: { id: { in: keepIds } },
          data: { isHidden: !options.keepVideosInFeed, channelId: null },
        }),
      )
    }
    operations.push(this.prisma.channel.delete({ where: { id } }))

    await this.prisma.$transaction(operations)
  }

  async findByYoutubeId(youtubeChannelId: string): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({
      where: { youtubeId: youtubeChannelId },
      include: { categories: true, filters: ENABLED_FILTERS },
    })
    if (!channel) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_NOT_FOUND })
    }
    return this.toDto(channel)
  }

  private toDto(channel: {
    id: number
    name: string
    youtubeId: string | null
    avatarUrl: string | null
    bannerUrl: string | null
    muted: boolean
    filterShorts: boolean
    filterLive: boolean
    categories?: { categoryId: number }[]
    filters?: {
      id: number
      channelId: number
      field: 'TITLE' | 'DESCRIPTION'
      mode: 'WHITELIST' | 'BLACKLIST'
      expressions: string[]
      isEnabled: boolean
      createdAt: Date
      updatedAt: Date
    }[]
    createdAt: Date
    updatedAt: Date
  }): Channel {
    return {
      id: channel.id,
      name: channel.name,
      avatarUrl: channel.avatarUrl,
      bannerUrl: channel.bannerUrl,
      categoryIds: channel.categories?.map((c) => c.categoryId) ?? [],
      muted: channel.muted,
      filterShorts: channel.filterShorts,
      filterLive: channel.filterLive,
      filterPreviews: channel.filters?.map((filter) => ({
        id: filter.id,
        channelId: filter.channelId,
        field: filter.field,
        mode: filter.mode,
        expressions: filter.expressions,
        isEnabled: filter.isEnabled,
        createdAt: filter.createdAt.toISOString(),
        updatedAt: filter.updatedAt.toISOString(),
      })),
      createdAt: channel.createdAt.toISOString(),
      updatedAt: channel.updatedAt.toISOString(),
      youtubeChannelId: channel.youtubeId,
    }
  }
}
