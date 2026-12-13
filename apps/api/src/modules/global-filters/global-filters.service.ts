import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { ErrorCode } from '@shared/errors'
import type {
  GlobalFilter,
  CreateGlobalFilterDto,
  UpdateGlobalFilterDto,
} from '@shared/schemas/global-filter.schema'
import { PrismaService } from '@database/prisma.service'

@Injectable()
export class GlobalFiltersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<GlobalFilter[]> {
    const filters = await this.prisma.globalFilter.findMany({ orderBy: { createdAt: 'asc' } })
    return filters.map((f) => this.toDto(f))
  }

  async create(dto: CreateGlobalFilterDto): Promise<GlobalFilter> {
    const created = await this.prisma.globalFilter.create({
      data: { field: dto.field, expressions: dto.expressions },
    })
    return this.toDto(created)
  }

  async update(id: number, dto: UpdateGlobalFilterDto): Promise<GlobalFilter> {
    try {
      const updated = await this.prisma.globalFilter.update({ where: { id }, data: dto })
      return this.toDto(updated)
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException({ code: ErrorCode.FILTER_NOT_FOUND })
      }
      throw e
    }
  }

  async remove(id: number): Promise<void> {
    try {
      await this.prisma.globalFilter.delete({ where: { id } })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException({ code: ErrorCode.FILTER_NOT_FOUND })
      }
      throw e
    }
  }

  private toDto(filter: {
    id: number
    field: string
    expressions: string[]
    isEnabled: boolean
    createdAt: Date
    updatedAt: Date
  }): GlobalFilter {
    return {
      id: filter.id,
      field: filter.field as GlobalFilter['field'],
      expressions: filter.expressions,
      isEnabled: filter.isEnabled,
      createdAt: filter.createdAt.toISOString(),
      updatedAt: filter.updatedAt.toISOString(),
    }
  }
}
