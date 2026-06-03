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
import { DEFAULT_USER_ID } from '../../common/default-user.js'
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

    const existing = await this.prisma.channel.findFirst({
      where: { userId: DEFAULT_USER_ID, youtubeId },
    })
    if (existing && !existing.muted) {
      throw new ConflictException({ code: ErrorCode.CHANNEL_ALREADY_EXISTS })
    }

    const entries = await this.rss.fetchChannelVideos(rssUrl)
    const channelName = entries[0]?.authorName ?? 'Unknown Channel'
    const channelMeta = await this.youtubeMetadata.resolveChannelMeta(
      `https://www.youtube.com/channel/${youtubeId}`,
    )
    const avatarUrl = channelMeta.avatarUrl ?? existing?.avatarUrl ?? null

    const channel = existing
      ? await this.prisma.channel.update({
          where: { id: existing.id },
          data: {
            name: channelName,
            userId: DEFAULT_USER_ID,
            youtubeId,
            avatarUrl,
            categoryId: dto.categoryId ?? null,
            muted: false,
            lastFetchedAt: new Date(),
          },
        })
      : await this.prisma.channel.create({
          data: {
            userId: DEFAULT_USER_ID,
            name: channelName,
            youtubeId,
            avatarUrl,
            categoryId: dto.categoryId ?? null,
            lastFetchedAt: new Date(),
          },
        })

    const settings = await this.settingsService.findOne()
    const periodDate = new Date()
    periodDate.setDate(periodDate.getDate() - settings.feedPeriodDays)

    const periodFiltered = entries.filter((e) => e.publishedAt >= periodDate)
    const globalFilters = await this.prisma.globalFilter.findMany({
      where: { userId: DEFAULT_USER_ID },
    })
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
    return this.toDto(channel)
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
    if (query.page !== undefined) {
      const [channels, total] = await Promise.all([
        this.prisma.channel.findMany({
          where: { userId: DEFAULT_USER_ID },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: { name: 'asc' },
          include: {
            filters: {
              orderBy: { createdAt: 'asc' },
              take: 3,
            },
          },
        }),
        this.prisma.channel.count({ where: { userId: DEFAULT_USER_ID } }),
      ])
      return {
        channels: channels.map((c) => this.toDto(c)),
        page: query.page,
        totalPages: Math.ceil(total / query.limit),
        total,
      }
    }

    const channels = await this.prisma.channel.findMany({
      where: { userId: DEFAULT_USER_ID },
      orderBy: { name: 'asc' },
      include: {
        filters: {
          orderBy: { createdAt: 'asc' },
          take: 3,
        },
      },
    })
    return channels.map((c) => this.toDto(c))
  }

  async findOne(id: number): Promise<Channel> {
    const channel = await this.prisma.channel.findFirst({ where: { id, userId: DEFAULT_USER_ID } })
    if (!channel) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_NOT_FOUND })
    }
    return this.toDto(channel)
  }

  async update(id: number, dto: UpdateChannelDto): Promise<Channel> {
    await this.findOne(id)
    const updated = await this.prisma.channel.update({
      where: { id },
      data: dto,
    })
    return this.toDto(updated)
  }

  async refreshMetadata(id: number): Promise<Channel> {
    const channel = await this.prisma.channel.findFirst({ where: { id, userId: DEFAULT_USER_ID } })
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

    const updated = await this.prisma.channel.update({
      where: { id },
      data: {
        name,
        avatarUrl,
      },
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
        progress: { select: { id: true }, take: 1 },
      },
    })

    const keepIds = options.keepVideosInFeed
      ? videos.map((video) => video.id)
      : videos
          .filter(
            (video) =>
              video.playlistItems.length > 0 ||
              video.markers.length > 0 ||
              (video.progress?.length ?? 0) > 0,
          )
          .map((video) => video.id)
    const deleteIds = options.keepVideosInFeed
      ? []
      : videos
          .filter(
            (video) =>
              video.playlistItems.length === 0 &&
              video.markers.length === 0 &&
              (video.progress?.length ?? 0) === 0,
          )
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
        ...keepIds.map((videoId) =>
          this.prisma.videoProgress.upsert({
            where: { userId_videoId: { userId: DEFAULT_USER_ID, videoId } },
            create: {
              userId: DEFAULT_USER_ID,
              videoId,
              position: null,
              isHidden: options.keepVideosInFeed ? false : true,
            },
            update: { isHidden: options.keepVideosInFeed ? false : true },
          }),
        ),
        this.prisma.video.updateMany({
          where: { id: { in: keepIds } },
          data: { channelId: null },
        }),
      )
    }
    operations.push(this.prisma.channel.delete({ where: { id } }))

    await this.prisma.$transaction(operations)
  }

  async findByYoutubeId(youtubeChannelId: string): Promise<Channel> {
    const channel = await this.prisma.channel.findFirst({
      where: { userId: DEFAULT_USER_ID, youtubeId: youtubeChannelId },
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
    categoryId: number | null
    muted: boolean
    filterShorts: boolean
    filterLive: boolean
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
      categoryId: channel.categoryId,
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
