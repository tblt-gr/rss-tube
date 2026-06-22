import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import type {
  Channel,
  ChannelListQuery,
  ChannelListResponse,
  CreateChannelDto,
  DeleteChannelDto,
  UpdateChannelDto,
} from '@shared/schemas/channel.schema'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '../../database/prisma.service.js'
import { RssService } from '../feed/rss.service.js'
import { SettingsService } from '../settings/settings.service.js'
import { YoutubeMetadataService } from '../youtube/youtube-metadata.service.js'
import { toRssUrl } from '../../lib/youtube-utils.js'
import { applyGlobalFilters } from '../feed/filter-entries.js'

@Injectable()
export class ChannelsService {
  private readonly logger = new Logger(ChannelsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly rss: RssService,
    private readonly settingsService: SettingsService,
    private readonly youtubeMetadata: YoutubeMetadataService,
  ) {}

  async create(dto: CreateChannelDto): Promise<Channel> {
    const youtubeId = await this.resolveYoutubeId(dto.input)
    if (!youtubeId) {
      throw new BadRequestException({ code: ErrorCode.INVALID_CHANNEL_URL })
    }
    const rssUrl = toRssUrl(youtubeId)

    const existing = await this.prisma.channel.findUnique({ where: { youtubeId } })
    if (existing && !existing.muted) {
      throw new ConflictException({ code: ErrorCode.CHANNEL_ALREADY_EXISTS })
    }

    const entries = await this.rss.fetchChannelVideos(rssUrl)
    const channelName = entries[0]?.authorName ?? 'Unknown Channel'
    const channelMeta = await this.youtubeMetadata.resolveChannelMeta(
      `https://www.youtube.com/channel/${youtubeId}`,
    )
    const avatarUrl = channelMeta.avatarUrl ?? existing?.avatarUrl ?? null
    const bannerUrl = channelMeta.bannerUrl ?? existing?.bannerUrl ?? null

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
            name: channelName,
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
            name: channelName,
            youtubeId,
            avatarUrl,
            bannerUrl,
            lastFetchedAt: new Date(),
          },
          include: { categories: true, filters: true },
        })

    // When re-subscribing (existing muted channel) with no categoryIds, existing categories are intentionally preserved.
    if (categoryIds.length > 0) {
      if (existing) {
        await this.prisma.$transaction([
          this.prisma.channelCategory.deleteMany({ where: { channelId: channel.id } }),
          this.prisma.channelCategory.createMany({
            data: categoryIds.map((cid) => ({ channelId: channel.id, categoryId: cid })),
            skipDuplicates: true,
          }),
        ])
      } else {
        await this.prisma.channelCategory.createMany({
          data: categoryIds.map((cid) => ({ channelId: channel.id, categoryId: cid })),
          skipDuplicates: true,
        })
      }
    }

    const settings = await this.settingsService.findOne()
    const periodDate = new Date()
    periodDate.setDate(periodDate.getDate() - settings.feedPeriodDays)

    const periodFiltered = entries.filter((e) => e.publishedAt >= periodDate)
    const globalFilters = await this.prisma.globalFilter.findMany()
    const filtered = applyGlobalFilters(
      periodFiltered,
      globalFilters as { field: 'TITLE' | 'DESCRIPTION'; expressions: string[] }[],
      settings.hideNoDescriptionGlobal ?? false,
    )

    if (filtered.length > 0) {
      const youtubeIds = filtered.map((e) => e.youtubeId)

      const existingVideos = await this.prisma.video.findMany({
        where: { youtubeId: { in: youtubeIds } },
        select: { youtubeId: true },
      })
      const existingIds = new Set(existingVideos.map((v) => v.youtubeId))

      const newEntries = filtered.filter(
        (e) => !existingIds.has(e.youtubeId) && (!settings.skipShortsOnImport || !e.isShort),
      )
      const existingEntries = filtered.filter((e) => existingIds.has(e.youtubeId))

      if (newEntries.length > 0) {
        await this.prisma.video.createMany({
          data: newEntries.map((e) => ({
            youtubeId: e.youtubeId,
            channelId: channel.id,
            channelName: channel.name,
            channelYoutubeId: youtubeId,
            channelAvatarUrl: avatarUrl,
            title: e.title,
            description: e.description,
            publishedAt: e.publishedAt,
            viewCount: e.viewCount,
            isShort: e.isShort,
          })),
          skipDuplicates: true,
        })
      }

      if (existingEntries.length > 0) {
        await this.prisma.$transaction(
          existingEntries.map((e) =>
            this.prisma.video.update({
              where: { youtubeId: e.youtubeId },
              data: {
                channelId: channel.id,
                channelName: channel.name,
                channelYoutubeId: youtubeId,
                channelAvatarUrl: avatarUrl,
                title: e.title,
                description: e.description,
                publishedAt: e.publishedAt,
                viewCount: e.viewCount,
                isShort: e.isShort,
              },
            }),
          ),
        )
      }
    }

    this.logger.log(
      `Channel created: "${channel.name}" (${toRssUrl(channel.youtubeId)}) with ${entries.length} videos`,
    )

    const channelWithCategories = await this.prisma.channel.findUnique({
      where: { id: channel.id },
      include: { categories: true, filters: { orderBy: { createdAt: 'asc' }, take: 3 } },
    })
    return this.toDto(channelWithCategories!)
  }

  private async resolveYoutubeId(input: string): Promise<string | null> {
    const trimmed = input.trim()

    if (/^UC[\w-]+$/.test(trimmed)) {
      return trimmed
    }

    if (/^@[\w.-]+$/.test(trimmed)) {
      const channelMeta = await this.youtubeMetadata.resolveChannelMeta(
        `https://www.youtube.com/${trimmed}`,
      )
      return channelMeta.channelId
    }

    try {
      const parsed = new URL(trimmed)
      const rssChannelId = parsed.searchParams.get('channel_id')
      if (rssChannelId && /^UC[\w-]+$/.test(rssChannelId)) {
        return rssChannelId
      }

      const channelMatch = parsed.pathname.match(/^\/channel\/(UC[\w-]+)\/?$/)
      if (channelMatch) {
        return channelMatch[1]
      }

      if (parsed.hostname === 'youtube.com' || parsed.hostname === 'www.youtube.com') {
        const handleMatch = parsed.pathname.match(/^\/@[\w.-]+\/?$/)
        if (handleMatch) {
          parsed.hostname = 'www.youtube.com'
          const channelMeta = await this.youtubeMetadata.resolveChannelMeta(parsed.href)
          return channelMeta.channelId
        }
      }
    } catch {
      return null
    }

    return null
  }

  async findAll(
    query: ChannelListQuery = { limit: DEFAULT_PAGE_LIMIT },
  ): Promise<Channel[] | ChannelListResponse> {
    const nameFilter =
      query.search && query.search.length > 0
        ? { name: { contains: query.search, mode: 'insensitive' as const } }
        : undefined

    if (query.page !== undefined) {
      const [channels, total] = await Promise.all([
        this.prisma.channel.findMany({
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: { name: 'asc' },
          where: nameFilter,
          include: {
            categories: true,
            filters: {
              orderBy: { createdAt: 'asc' },
              take: 3,
            },
          },
        }),
        this.prisma.channel.count({ where: nameFilter }),
      ])
      return {
        channels: channels.map((c) => this.toDto(c)),
        page: query.page,
        totalPages: Math.ceil(total / query.limit),
        total,
      }
    }

    const channels = await this.prisma.channel.findMany({
      orderBy: { name: 'asc' },
      where: nameFilter,
      include: {
        categories: true,
        filters: {
          orderBy: { createdAt: 'asc' },
          take: 3,
        },
      },
    })
    return channels.map((c) => this.toDto(c))
  }

  async findOne(id: number): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({
      where: { id },
      include: { categories: true, filters: true },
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
        include: { categories: true, filters: { orderBy: { createdAt: 'asc' }, take: 3 } },
      })
    })
    return this.toDto(channelWithCategories!)
  }

  async refreshMetadata(id: number): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({
      where: { id },
      include: { categories: true, filters: true },
    })
    if (!channel) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_NOT_FOUND })
    }
    if (!channel.youtubeId) {
      throw new BadRequestException({ code: ErrorCode.INVALID_CHANNEL_URL })
    }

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
      where: { id },
      data: {
        name,
        avatarUrl,
        bannerUrl,
      },
      include: { categories: true, filters: true },
    })
    return this.toDto(updated)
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
          data: { isHidden: options.keepVideosInFeed ? false : true, channelId: null },
        }),
      )
    }
    operations.push(this.prisma.channel.delete({ where: { id } }))

    await this.prisma.$transaction(operations)
  }

  async findByYoutubeId(youtubeChannelId: string): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({
      where: { youtubeId: youtubeChannelId },
      include: { categories: true, filters: true },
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
        createdAt: filter.createdAt.toISOString(),
        updatedAt: filter.updatedAt.toISOString(),
      })),
      createdAt: channel.createdAt.toISOString(),
      updatedAt: channel.updatedAt.toISOString(),
      youtubeChannelId: channel.youtubeId,
    }
  }
}
