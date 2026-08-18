import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { CreateGlobalFilterDto, UpdateGlobalFilterDto } from '@common/openapi/openapi.dto'
import {
  CreateGlobalFilterSchema,
  UpdateGlobalFilterSchema,
  type GlobalFilter,
} from '@shared/schemas/global-filter.schema'
import { GlobalFiltersService } from '@modules/global-filters/global-filters.service'

@Controller('global-filters')
export class GlobalFiltersController {
  constructor(private readonly globalFiltersService: GlobalFiltersService) {}

  @Get()
  async getFilters(): Promise<GlobalFilter[]> {
    return this.globalFiltersService.findAll()
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createFilter(
    @Body(new ZodValidationPipe(CreateGlobalFilterSchema)) body: CreateGlobalFilterDto,
  ): Promise<GlobalFilter> {
    return this.globalFiltersService.create(body)
  }

  @Patch(':id')
  async updateFilter(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateGlobalFilterSchema)) body: UpdateGlobalFilterDto,
  ): Promise<GlobalFilter> {
    return this.globalFiltersService.update(id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteFilter(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.globalFiltersService.remove(id)
  }
}
