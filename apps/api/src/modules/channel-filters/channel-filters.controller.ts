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
  UseGuards,
} from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  CreateChannelFilterSchema,
  UpdateChannelFilterSchema,
  type ChannelFilter,
  type CreateChannelFilterDto,
  type UpdateChannelFilterDto,
} from '@shared/schemas/channel-filter.schema'
import { ChannelFiltersService } from './channel-filters.service.js'

@Controller('channels/:channelId/filters')
@UseGuards(JwtAuthGuard)
export class ChannelFiltersController {
  constructor(private readonly channelFiltersService: ChannelFiltersService) {}

  @Get()
  async getFilters(
    @Param('channelId', ParseIntPipe) channelId: number,
  ): Promise<ChannelFilter[]> {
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
