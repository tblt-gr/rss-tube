import { Injectable, NotFoundException } from '@nestjs/common'
import type {
  GlobalFilter,
  CreateGlobalFilterDto,
  UpdateGlobalFilterDto,
} from '@shared/schemas/global-filter.schema'
import { PrismaService } from '../../database/prisma.service.js'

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
    const filter = await this.prisma.globalFilter.findFirst({ where: { id } })
    if (!filter) {
      throw new NotFoundException(`Global filter with id ${id} not found`)
    }
    const updated = await this.prisma.globalFilter.update({ where: { id }, data: dto })
    return this.toDto(updated)
  }

  async remove(id: number): Promise<void> {
    const filter = await this.prisma.globalFilter.findFirst({ where: { id } })
    if (!filter) {
      throw new NotFoundException(`Global filter with id ${id} not found`)
    }
    await this.prisma.globalFilter.delete({ where: { id } })
  }

  private toDto(filter: {
    id: number
    field: string
    expressions: string[]
    createdAt: Date
    updatedAt: Date
  }): GlobalFilter {
    return {
      id: filter.id,
      field: filter.field as GlobalFilter['field'],
      expressions: filter.expressions,
      createdAt: filter.createdAt.toISOString(),
      updatedAt: filter.updatedAt.toISOString(),
    }
  }
}
