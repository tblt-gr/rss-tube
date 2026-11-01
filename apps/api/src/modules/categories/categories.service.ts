import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { ErrorCode } from '@shared/errors'
import type {
  Category,
  CategoryListQuery,
  CreateCategoryDto,
  ReorderCategoriesDto,
  SetCategoryChannelsDto,
  SetCategoryMuteDto,
  UpdateCategoryDto,
} from '@shared/schemas/category.schema'
import { buildPrefixTsQuery } from '@common/search/ts-query'
import { PrismaService } from '@database/prisma.service'

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: CategoryListQuery = {}): Promise<Category[]> {
    const visibleVideos: Prisma.VideoWhereInput = {
      isHidden: false,
      ...(query.hideWatched ? { watchedAt: null } : {}),
    }
    const categories = await this.prisma.category.findMany({
      orderBy: { position: 'asc' },
      include: {
        _count: { select: { channelCategories: true } },
        channelCategories: {
          where: { channel: { muted: false } },
          select: {
            channel: {
              select: {
                _count: { select: { videos: { where: visibleVideos } } },
              },
            },
          },
        },
      },
    })

    const searchCounts = query.q
      ? await this.searchVideoCounts(query.q, query.hideWatched ?? false)
      : null

    return categories.map((c) =>
      this.toDto(
        { ...c, _count: { channels: c._count.channelCategories } },
        searchCounts
          ? (searchCounts.get(c.id) ?? 0)
          : c.channelCategories.reduce((sum, cc) => sum + cc.channel._count.videos, 0),
      ),
    )
  }

  private async searchVideoCounts(q: string, hideWatched: boolean): Promise<Map<number, number>> {
    const tsQuery = buildPrefixTsQuery(q)
    if (tsQuery === '') return new Map()

    const rows = await this.prisma.$queryRaw<{ category_id: number; count: bigint }[]>(
      Prisma.sql`
        SELECT cc.category_id AS category_id, count(*) AS count
        FROM videos v
        JOIN channels c ON c.id = v.channel_id
        JOIN channel_categories cc ON cc.channel_id = c.id
        WHERE v.is_hidden = false
          AND c.muted = false
          AND (${hideWatched}::boolean IS FALSE OR v.watched_at IS NULL)
          AND v.search_vector @@ to_tsquery('simple', ${tsQuery})
        GROUP BY cc.category_id
      `,
    )

    return new Map(rows.map((r) => [r.category_id, Number(r.count)]))
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const agg = await this.prisma.category.aggregate({ _max: { position: true } })
    const nextPosition = (agg._max.position ?? -1) + 1
    const category = await this.prisma.category.create({
      data: { name: dto.name, position: nextPosition },
      include: { _count: { select: { channelCategories: true } } },
    })
    return this.toDto({ ...category, _count: { channels: category._count.channelCategories } })
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<Category> {
    await this.findOneOrThrow(id)
    const updated = await this.prisma.category.update({
      where: { id },
      data: { name: dto.name },
      include: { _count: { select: { channelCategories: true } } },
    })
    return this.toDto({ ...updated, _count: { channels: updated._count.channelCategories } })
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
        include: { _count: { select: { channelCategories: true } } },
      }),
      this.prisma.channel.updateMany({
        where: { categories: { some: { categoryId: id } } },
        data: { muted: dto.muted },
      }),
    ])
    return this.toDto({
      ...(updated as typeof updated),
      _count: { channels: (updated as typeof updated)._count.channelCategories },
    })
  }

  async reorder(dto: ReorderCategoriesDto): Promise<void> {
    const existing = await this.prisma.category.findMany({ select: { id: true } })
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
    if (dto.channelIds.length > 0) {
      const foundChannels = await this.prisma.channel.findMany({
        where: { id: { in: dto.channelIds } },
        select: { id: true },
      })
      if (foundChannels.length !== dto.channelIds.length) {
        throw new BadRequestException({ code: ErrorCode.CHANNEL_NOT_FOUND })
      }
    }
    await this.prisma.$transaction([
      this.prisma.channelCategory.deleteMany({ where: { categoryId: id } }),
      this.prisma.channelCategory.createMany({
        data: dto.channelIds.map((channelId) => ({ channelId, categoryId: id })),
        skipDuplicates: true,
      }),
    ])
  }

  private async findOneOrThrow(id: number) {
    const category = await this.prisma.category.findUnique({ where: { id } })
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
