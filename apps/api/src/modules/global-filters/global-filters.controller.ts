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
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  CreateGlobalFilterDto,
  GlobalFilterResponseDto,
  UpdateGlobalFilterDto,
} from '@common/openapi/openapi.dto'
import {
  CreateGlobalFilterSchema,
  type GlobalFilter,
  UpdateGlobalFilterSchema,
} from '@shared/schemas/global-filter.schema'
import { GlobalFiltersService } from '@modules/global-filters/global-filters.service'

@Controller('global-filters')
@ApiBearerAuth()
@ApiTags('global filters')
export class GlobalFiltersController {
  constructor(private readonly globalFiltersService: GlobalFiltersService) {}

  @Get()
  @ApiOkResponse({ type: [GlobalFilterResponseDto] })
  async getFilters(): Promise<GlobalFilter[]> {
    return this.globalFiltersService.findAll()
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: GlobalFilterResponseDto })
  async createFilter(
    @Body(new ZodValidationPipe(CreateGlobalFilterSchema)) body: CreateGlobalFilterDto,
  ): Promise<GlobalFilter> {
    return this.globalFiltersService.create(body)
  }

  @Patch(':id')
  @ApiOkResponse({ type: GlobalFilterResponseDto })
  async updateFilter(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateGlobalFilterSchema)) body: UpdateGlobalFilterDto,
  ): Promise<GlobalFilter> {
    return this.globalFiltersService.update(id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async deleteFilter(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.globalFiltersService.remove(id)
  }
}
