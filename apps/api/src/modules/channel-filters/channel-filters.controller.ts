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
  ChannelFilterResponseDto,
  CreateChannelFilterDto,
  UpdateChannelFilterDto,
} from '@common/openapi/openapi.dto'
import {
  type ChannelFilter,
  CreateChannelFilterSchema,
  UpdateChannelFilterSchema,
} from '@shared/schemas/channel-filter.schema'
import { ChannelFiltersService } from '@modules/channel-filters/channel-filters.service'

@Controller('channels/:channelId/filters')
@ApiBearerAuth()
@ApiTags('channel filters')
export class ChannelFiltersController {
  constructor(private readonly channelFiltersService: ChannelFiltersService) {}

  @Get()
  @ApiOkResponse({ type: [ChannelFilterResponseDto] })
  async getFilters(@Param('channelId', ParseIntPipe) channelId: number): Promise<ChannelFilter[]> {
    return this.channelFiltersService.findAll(channelId)
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: ChannelFilterResponseDto })
  async createFilter(
    @Param('channelId', ParseIntPipe) channelId: number,
    @Body(new ZodValidationPipe(CreateChannelFilterSchema)) body: CreateChannelFilterDto,
  ): Promise<ChannelFilter> {
    return this.channelFiltersService.create(channelId, body)
  }

  @Patch(':filterId')
  @ApiOkResponse({ type: ChannelFilterResponseDto })
  async updateFilter(
    @Param('channelId', ParseIntPipe) channelId: number,
    @Param('filterId', ParseIntPipe) filterId: number,
    @Body(new ZodValidationPipe(UpdateChannelFilterSchema)) body: UpdateChannelFilterDto,
  ): Promise<ChannelFilter> {
    return this.channelFiltersService.update(channelId, filterId, body)
  }

  @Delete(':filterId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async deleteFilter(
    @Param('channelId', ParseIntPipe) channelId: number,
    @Param('filterId', ParseIntPipe) filterId: number,
  ): Promise<void> {
    return this.channelFiltersService.remove(channelId, filterId)
  }
}
