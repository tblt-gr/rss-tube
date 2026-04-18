import { Injectable, NotFoundException } from '@nestjs/common'
import type {
  ChannelFilter,
  CreateChannelFilterDto,
  UpdateChannelFilterDto,
} from '@shared/schemas/channel-filter.schema'
import { PrismaService } from '../../database/prisma.service.js'

@Injectable()
export class ChannelFiltersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(channelId: number): Promise<ChannelFilter[]> {
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      select: { id: true },
    })
    if (!channel) {
      throw new NotFoundException(`Channel with id ${channelId} not found`)
    }
    const filters = await this.prisma.channelFilter.findMany({
      where: { channelId },
      orderBy: { createdAt: 'asc' },
    })
    return filters.map((f) => this.filterToDto(f))
  }

  async create(channelId: number, dto: CreateChannelFilterDto): Promise<ChannelFilter> {
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      select: { id: true },
    })
    if (!channel) {
      throw new NotFoundException(`Channel with id ${channelId} not found`)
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
      where: { id: filterId, channelId },
    })
    if (!filter) {
      throw new NotFoundException(`Filter with id ${filterId} not found for channel ${channelId}`)
    }
    const updated = await this.prisma.channelFilter.update({
      where: { id: filterId },
      data: dto,
    })
    return this.filterToDto(updated)
  }

  async remove(channelId: number, filterId: number): Promise<void> {
    const filter = await this.prisma.channelFilter.findFirst({
      where: { id: filterId, channelId },
    })
    if (!filter) {
      throw new NotFoundException(`Filter with id ${filterId} not found for channel ${channelId}`)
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
