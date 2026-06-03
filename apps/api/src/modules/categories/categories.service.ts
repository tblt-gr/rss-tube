import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { ErrorCode } from '@shared/errors'
import type {
  Category,
  CreateCategoryDto,
  ReorderCategoriesDto,
  SetCategoryChannelsDto,
  SetCategoryMuteDto,
  UpdateCategoryDto,
} from '@shared/schemas/category.schema'
import { PrismaService } from '../../database/prisma.service.js'
import { DEFAULT_USER_ID } from '../../common/default-user.js'

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Category[]> {
    const categories = await this.prisma.category.findMany({
      where: { userId: DEFAULT_USER_ID },
      orderBy: { position: 'asc' },
      include: {
        _count: { select: { channels: true } },
        channels: {
          where: { muted: false },
          select: {
            _count: {
              select: {
                videos: {
                  where: { progress: { none: { userId: DEFAULT_USER_ID, isHidden: true } } },
                },
              },
            },
          },
        },
      },
    })
    return categories.map((c) =>
      this.toDto(c, c.channels.reduce((sum, ch) => sum + ch._count.videos, 0)),
    )
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const agg = await this.prisma.category.aggregate({
      where: { userId: DEFAULT_USER_ID },
      _max: { position: true },
    })
    const nextPosition = (agg._max.position ?? -1) + 1
    const category = await this.prisma.category.create({
      data: { userId: DEFAULT_USER_ID, name: dto.name, position: nextPosition },
      include: { _count: { select: { channels: true } } },
    })
    return this.toDto(category)
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<Category> {
    await this.findOneOrThrow(id)
    const updated = await this.prisma.category.update({
      where: { id },
      data: { name: dto.name },
      include: { _count: { select: { channels: true } } },
    })
    return this.toDto(updated)
  }

  async remove(id: number): Promise<void> {
    await this.findOneOrThrow(id)
    await this.prisma.category.delete({ where: { id } })
  }

  async setMuted(id: number, dto: SetCategoryMuteDto): Promise<Category> {
    await this.findOneOrThrow(id)
    const [updated] = await this.prisma.$transaction([
      this.prisma.category.update({
        where: { id },
        data: { muted: dto.muted },
        include: { _count: { select: { channels: true } } },
      }),
      this.prisma.channel.updateMany({
        where: { userId: DEFAULT_USER_ID, categoryId: id },
        data: { muted: dto.muted },
      }),
    ])
    return this.toDto(updated as Parameters<typeof this.toDto>[0])
  }

  async reorder(dto: ReorderCategoriesDto): Promise<void> {
    const existing = await this.prisma.category.findMany({
      where: { userId: DEFAULT_USER_ID },
      select: { id: true },
    })
    const existingIds = new Set(existing.map((c) => c.id))
    if (
      dto.orderedIds.length !== existingIds.size ||
      dto.orderedIds.some((id) => !existingIds.has(id))
    ) {
      throw new BadRequestException({ code: ErrorCode.CATEGORY_REORDER_INVALID })
    }
    await this.prisma.$transaction(
      dto.orderedIds.map((id, i) =>
        this.prisma.category.update({ where: { id }, data: { position: i } }),
      ),
    )
  }

  async setChannels(id: number, dto: SetCategoryChannelsDto): Promise<void> {
    await this.findOneOrThrow(id)
    await this.prisma.$transaction([
      this.prisma.channel.updateMany({
        where: { userId: DEFAULT_USER_ID, categoryId: id },
        data: { categoryId: null },
      }),
      this.prisma.channel.updateMany({
        where: { userId: DEFAULT_USER_ID, id: { in: dto.channelIds } },
        data: { categoryId: id },
      }),
    ])
  }

  private async findOneOrThrow(id: number) {
    const category = await this.prisma.category.findFirst({
      where: { id, userId: DEFAULT_USER_ID },
    })
    if (!category) {
      throw new NotFoundException({ code: ErrorCode.CATEGORY_NOT_FOUND })
    }
    return category
  }

  private toDto(
    category: {
      id: number
      name: string
      position: number
      muted: boolean
      createdAt: Date
      _count: { channels: number }
    },
    videoCount = 0,
  ): Category {
    return {
      id: category.id,
      name: category.name,
      position: category.position,
      muted: category.muted,
      channelCount: category._count.channels,
      videoCount,
      createdAt: category.createdAt.toISOString(),
    }
  }
}
