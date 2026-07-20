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
  Query,
} from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  type Channel,
  ChannelListQuerySchema,
  type ChannelListQuery,
  type ChannelListResponse,
  type CreateChannelDto,
  CreateChannelSchema,
  type DeleteChannelDto,
  DeleteChannelSchema,
  type UpdateChannelDto,
  UpdateChannelSchema,
} from '@shared/schemas/channel.schema'
import { ChannelsService } from '@modules/channels/channels.service'

@Controller('channels')
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  @Post()
  async create(
    @Body(new ZodValidationPipe(CreateChannelSchema)) body: CreateChannelDto,
  ): Promise<Channel> {
    return this.channelsService.create(body)
  }

  @Get()
  async findAll(
    @Query(new ZodValidationPipe(ChannelListQuerySchema)) query: ChannelListQuery,
  ): Promise<Channel[] | ChannelListResponse> {
    return this.channelsService.findAll(query)
  }

  @Get('by-youtube-id/:youtubeId')
  async findByYoutubeId(@Param('youtubeId') youtubeId: string): Promise<Channel> {
    return this.channelsService.findByYoutubeId(youtubeId)
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Channel> {
    return this.channelsService.findOne(id)
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateChannelSchema)) body: UpdateChannelDto,
  ): Promise<Channel> {
    return this.channelsService.update(id, body)
  }

  @Post('refresh-all-metadata')
  @HttpCode(HttpStatus.ACCEPTED)
  refreshAllMetadata(): void {
    void this.channelsService.refreshAllMetadata()
  }

  @Post('refresh-all-metadata/cancel')
  @HttpCode(HttpStatus.ACCEPTED)
  cancelRefreshAllMetadata(): void {
    this.channelsService.cancelRefreshAllMetadata()
  }

  @Post(':id/refresh-metadata')
  async refreshMetadata(@Param('id', ParseIntPipe) id: number): Promise<Channel> {
    return this.channelsService.refreshMetadata(id)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(DeleteChannelSchema)) body: DeleteChannelDto,
  ): Promise<void> {
    return this.channelsService.remove(id, body)
  }
}
