import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import type { Channel, CreateChannelDto, UpdateChannelDto } from '@shared/schemas/channel.schema.js'
import { PrismaService } from '../../database/prisma.service.js'
import { RssService } from '../feed/rss.service.js'
import { DEFAULT_FEED_PERIOD_DAYS } from '../../config/defaults.js'

@Injectable()
export class ChannelsService {
  private readonly logger = new Logger(ChannelsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly rss: RssService,
  ) {}

  async create(dto: CreateChannelDto): Promise<Channel> {
    const existing = await this.prisma.channel.findUnique({
      where: { rssUrl: dto.rssUrl },
    })
    if (existing && !existing.muted) {
      throw new ConflictException('Channel with this RSS URL already exists')
    }

    // Fetch RSS to get channel name
    const entries = await this.rss.fetchChannelVideos(dto.rssUrl)
    const channelName = entries[0]?.authorName ?? 'Unknown Channel'

    const channel = existing
      ? await this.prisma.channel.update({
          where: { id: existing.id },
          data: {
            name: channelName,
            categoryId: dto.categoryId ?? null,
            muted: false,
            lastFetchedAt: new Date(),
          },
        })
      : await this.prisma.channel.create({
          data: {
            name: channelName,
            rssUrl: dto.rssUrl,
            categoryId: dto.categoryId ?? null,
            lastFetchedAt: new Date(),
          },
        })

    // Import videos from the RSS entries we already fetched
    const periodDays = DEFAULT_FEED_PERIOD_DAYS
    const periodDate = new Date()
    periodDate.setDate(periodDate.getDate() - periodDays)

    for (const entry of entries) {
      if (entry.publishedAt < periodDate) continue
      await this.prisma.video.upsert({
        where: { youtubeId: entry.youtubeId },
        update: { title: entry.title, description: entry.description },
        create: {
          youtubeId: entry.youtubeId,
          channelId: channel.id,
          channelName: channel.name,
          title: entry.title,
          description: entry.description,
          thumbnailUrl: entry.thumbnailUrl,
          publishedAt: entry.publishedAt,
        },
      })
    }

    this.logger.log(`Channel created: "${channel.name}" (${channel.rssUrl}) with ${entries.length} videos`)
    return this.toDto(channel)
  }

  async findAll(): Promise<Channel[]> {
    const channels = await this.prisma.channel.findMany({
      orderBy: { name: 'asc' },
    })
    return channels.map((c) => this.toDto(c))
  }

  async findOne(id: number): Promise<Channel> {
    const channel = await this.prisma.channel.findUnique({ where: { id } })
    if (!channel) {
      throw new NotFoundException(`Channel with id ${id} not found`)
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

  async remove(id: number): Promise<void> {
    await this.findOne(id)
    await this.prisma.$transaction([
      this.prisma.video.updateMany({
        where: { channelId: id },
        data: { isHidden: true, channelId: null },
      }),
      this.prisma.channel.delete({ where: { id } }),
    ])
  }

  private toDto(channel: {
    id: number
    name: string
    rssUrl: string
    avatarUrl: string | null
    categoryId: number | null
    muted: boolean
    filterShorts: boolean
    filterLive: boolean
    createdAt: Date
    updatedAt: Date
  }): Channel {
    return {
      id: channel.id,
      name: channel.name,
      rssUrl: channel.rssUrl,
      avatarUrl: channel.avatarUrl,
      categoryId: channel.categoryId,
      muted: channel.muted,
      filterShorts: channel.filterShorts,
      filterLive: channel.filterLive,
      createdAt: channel.createdAt.toISOString(),
      updatedAt: channel.updatedAt.toISOString(),
    }
  }
}
