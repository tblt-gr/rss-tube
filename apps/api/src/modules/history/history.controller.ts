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
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  CloseSessionDto,
  HeartbeatSessionDto,
  HistoryListQueryDto,
  HistoryListResponseDto,
  OpenSessionDto,
  OpenSessionResponseDto,
} from '@common/openapi/openapi.dto'
import {
  CloseSessionSchema,
  HeartbeatSessionSchema,
  HistoryListQuerySchema,
  type HistoryListResponse,
  type OpenSessionResponse,
  OpenSessionSchema,
} from '@shared/schemas/watch-session.schema'
import { HistoryService } from '@modules/history/history.service'

@Controller('history')
@ApiBearerAuth()
@ApiTags('history')
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Post('sessions')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: OpenSessionResponseDto })
  async openSession(
    @Body(new ZodValidationPipe(OpenSessionSchema)) body: OpenSessionDto,
  ): Promise<OpenSessionResponse> {
    return this.historyService.openSession(body)
  }

  @Patch('sessions/:sessionId/heartbeat')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async heartbeat(
    @Param('sessionId', ParseIntPipe) sessionId: number,
    @Body(new ZodValidationPipe(HeartbeatSessionSchema)) body: HeartbeatSessionDto,
  ): Promise<void> {
    return this.historyService.heartbeat(sessionId, body)
  }

  @Patch('sessions/:sessionId/close')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async closeSession(
    @Param('sessionId', ParseIntPipe) sessionId: number,
    @Body(new ZodValidationPipe(CloseSessionSchema)) body: CloseSessionDto,
  ): Promise<void> {
    return this.historyService.closeSession(sessionId, body)
  }

  @Get()
  @ApiOkResponse({ type: HistoryListResponseDto })
  async getHistory(
    @Query(new ZodValidationPipe(HistoryListQuerySchema)) query: HistoryListQueryDto,
  ): Promise<HistoryListResponse> {
    return this.historyService.findHistory(query)
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async removeSession(@Param('sessionId', ParseIntPipe) sessionId: number): Promise<void> {
    return this.historyService.removeSession(sessionId)
  }

  @Delete('videos/:videoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async removeVideoHistory(@Param('videoId', ParseIntPipe) videoId: number): Promise<void> {
    return this.historyService.removeVideoHistory(videoId)
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async clearHistory(): Promise<void> {
    return this.historyService.clearHistory()
  }
}
