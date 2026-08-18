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
import { CreateChannelFilterDto, UpdateChannelFilterDto } from '@common/openapi/openapi.dto'
import {
  CreateChannelFilterSchema,
  UpdateChannelFilterSchema,
  type ChannelFilter,
} from '@shared/schemas/channel-filter.schema'
import { ChannelFiltersService } from '@modules/channel-filters/channel-filters.service'

@Controller('channels/:channelId/filters')
export class ChannelFiltersController {
  constructor(private readonly channelFiltersService: ChannelFiltersService) {}

  @Get()
  async getFilters(@Param('channelId', ParseIntPipe) channelId: number): Promise<ChannelFilter[]> {
    return this.channelFiltersService.findAll(channelId)
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createFilter(
    @Param('channelId', ParseIntPipe) channelId: number,
    @Body(new ZodValidationPipe(CreateChannelFilterSchema)) body: CreateChannelFilterDto,
  ): Promise<ChannelFilter> {
    return this.channelFiltersService.create(channelId, body)
  }

  @Patch(':filterId')
  async updateFilter(
    @Param('channelId', ParseIntPipe) channelId: number,
    @Param('filterId', ParseIntPipe) filterId: number,
    @Body(new ZodValidationPipe(UpdateChannelFilterSchema)) body: UpdateChannelFilterDto,
  ): Promise<ChannelFilter> {
    return this.channelFiltersService.update(channelId, filterId, body)
  }

  @Delete(':filterId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteFilter(
    @Param('channelId', ParseIntPipe) channelId: number,
    @Param('filterId', ParseIntPipe) filterId: number,
  ): Promise<void> {
    return this.channelFiltersService.remove(channelId, filterId)
  }
}
