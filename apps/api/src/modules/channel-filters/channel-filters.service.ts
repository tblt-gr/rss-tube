import { Injectable, NotFoundException } from '@nestjs/common'
import { ErrorCode } from '@shared/errors'
import type {
  ChannelFilter,
  CreateChannelFilterDto,
  UpdateChannelFilterDto,
} from '@shared/schemas/channel-filter.schema'
import { PrismaService } from '../../database/prisma.service.js'
import { DEFAULT_USER_ID } from '../../common/default-user.js'

@Injectable()
export class ChannelFiltersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(channelId: number): Promise<ChannelFilter[]> {
    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, userId: DEFAULT_USER_ID },
      select: { id: true },
    })
    if (!channel) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_NOT_FOUND })
    }
    const filters = await this.prisma.channelFilter.findMany({
      where: { channelId },
      orderBy: { createdAt: 'asc' },
    })
    return filters.map((f) => this.filterToDto(f))
  }

  async create(channelId: number, dto: CreateChannelFilterDto): Promise<ChannelFilter> {
    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, userId: DEFAULT_USER_ID },
      select: { id: true },
    })
    if (!channel) {
      throw new NotFoundException({ code: ErrorCode.CHANNEL_NOT_FOUND })
    }
    const created = await this.prisma.channelFilter.create({
      data: { channelId, field: dto.field, mode: dto.mode, expressions: dto.expressions },
    })
    return this.filterToDto(created)
  }

  async update(
    channelId: number,
    filterId: number,
    dto: UpdateChannelFilterDto,
  ): Promise<ChannelFilter> {
    const filter = await this.prisma.channelFilter.findFirst({
      where: { id: filterId, channelId, channel: { userId: DEFAULT_USER_ID } },
    })
    if (!filter) {
      throw new NotFoundException({ code: ErrorCode.FILTER_NOT_FOUND })
    }
    const updated = await this.prisma.channelFilter.update({
      where: { id: filterId },
      data: dto,
    })
    return this.filterToDto(updated)
  }

  async remove(channelId: number, filterId: number): Promise<void> {
    const filter = await this.prisma.channelFilter.findFirst({
      where: { id: filterId, channelId, channel: { userId: DEFAULT_USER_ID } },
    })
    if (!filter) {
      throw new NotFoundException({ code: ErrorCode.FILTER_NOT_FOUND })
    }
    await this.prisma.channelFilter.delete({ where: { id: filterId } })
  }

  private filterToDto(filter: {
    id: number
    channelId: number
    field: string
    mode: string
    expressions: string[]
    createdAt: Date
    updatedAt: Date
  }): ChannelFilter {
    return {
      id: filter.id,
      channelId: filter.channelId,
      field: filter.field as ChannelFilter['field'],
      mode: filter.mode as ChannelFilter['mode'],
      expressions: filter.expressions,
      createdAt: filter.createdAt.toISOString(),
      updatedAt: filter.updatedAt.toISOString(),
    }
  }
}
