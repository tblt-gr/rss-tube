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
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  ChannelListQueryDto,
  ChannelListResponseDto,
  ChannelResponseDto,
  CreateChannelDto,
  DeleteChannelDto,
  ResolveChannelQueryDto,
  ResolveChannelResponseDto,
  UpdateChannelDto,
} from '@common/openapi/openapi.dto'
import {
  type Channel,
  ChannelListQuerySchema,
  type ChannelListResponse,
  CreateChannelSchema,
  DeleteChannelSchema,
  ResolveChannelQuerySchema,
  type ResolveChannelResponse,
  UpdateChannelSchema,
} from '@shared/schemas/channel.schema'
import { ChannelsService } from '@modules/channels/channels.service'

@Controller('channels')
@ApiBearerAuth()
@ApiTags('channels')
@ApiExtraModels(ChannelResponseDto, ChannelListResponseDto)
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  @Post()
  @ApiCreatedResponse({ type: ChannelResponseDto })
  async create(
    @Body(new ZodValidationPipe(CreateChannelSchema)) body: CreateChannelDto,
  ): Promise<Channel> {
    return this.channelsService.create(body)
  }

  @Get()
  @ApiOkResponse({
    schema: {
      oneOf: [
        { type: 'array', items: { $ref: getSchemaPath(ChannelResponseDto) } },
        { $ref: getSchemaPath(ChannelListResponseDto) },
      ],
    },
  })
  async findAll(
    @Query(new ZodValidationPipe(ChannelListQuerySchema)) query: ChannelListQueryDto,
  ): Promise<Channel[] | ChannelListResponse> {
    return this.channelsService.findAll(query)
  }

  @Get('by-youtube-id/:youtubeId')
  @ApiOkResponse({ type: ChannelResponseDto })
  async findByYoutubeId(@Param('youtubeId') youtubeId: string): Promise<Channel> {
    return this.channelsService.findByYoutubeId(youtubeId)
  }

  @Get('resolve')
  @ApiOkResponse({ type: ResolveChannelResponseDto })
  async resolve(
    @Query(new ZodValidationPipe(ResolveChannelQuerySchema)) query: ResolveChannelQueryDto,
  ): Promise<ResolveChannelResponse> {
    return this.channelsService.resolve(query.input)
  }

  @Get(':id')
  @ApiOkResponse({ type: ChannelResponseDto })
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Channel> {
    return this.channelsService.findOne(id)
  }

  @Patch(':id')
  @ApiOkResponse({ type: ChannelResponseDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateChannelSchema)) body: UpdateChannelDto,
  ): Promise<Channel> {
    return this.channelsService.update(id, body)
  }

  @Post('refresh-all-metadata')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse()
  refreshAllMetadata(): void {
    void this.channelsService.refreshAllMetadata()
  }

  @Post('refresh-all-metadata/cancel')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse()
  cancelRefreshAllMetadata(): void {
    this.channelsService.cancelRefreshAllMetadata()
  }

  @Post(':id/refresh-metadata')
  @ApiCreatedResponse({ type: ChannelResponseDto })
  async refreshMetadata(@Param('id', ParseIntPipe) id: number): Promise<Channel> {
    return this.channelsService.refreshMetadata(id)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(DeleteChannelSchema)) body: DeleteChannelDto,
  ): Promise<void> {
    return this.channelsService.remove(id, body)
  }
}
