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
  UseGuards,
} from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  CloseSessionSchema,
  HeartbeatSessionSchema,
  HistoryListQuerySchema,
  OpenSessionSchema,
  type CloseSessionDto,
  type HeartbeatSessionDto,
  type HistoryListQuery,
  type HistoryListResponse,
  type OpenSessionDto,
  type OpenSessionResponse,
} from '@shared/schemas/watch-session.schema'
import { HistoryService } from './history.service.js'

@Controller('history')
@UseGuards(JwtAuthGuard)
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Post('sessions')
  @HttpCode(HttpStatus.CREATED)
  async openSession(
    @Body(new ZodValidationPipe(OpenSessionSchema)) body: OpenSessionDto,
  ): Promise<OpenSessionResponse> {
    return this.historyService.openSession(body)
  }

  @Patch('sessions/:sessionId/heartbeat')
  @HttpCode(HttpStatus.NO_CONTENT)
  async heartbeat(
    @Param('sessionId', ParseIntPipe) sessionId: number,
    @Body(new ZodValidationPipe(HeartbeatSessionSchema)) body: HeartbeatSessionDto,
  ): Promise<void> {
    return this.historyService.heartbeat(sessionId, body)
  }

  @Patch('sessions/:sessionId/close')
  @HttpCode(HttpStatus.NO_CONTENT)
  async closeSession(
    @Param('sessionId', ParseIntPipe) sessionId: number,
    @Body(new ZodValidationPipe(CloseSessionSchema)) body: CloseSessionDto,
  ): Promise<void> {
    return this.historyService.closeSession(sessionId, body)
  }

  @Get()
  async getHistory(
    @Query(new ZodValidationPipe(HistoryListQuerySchema)) query: HistoryListQuery,
  ): Promise<HistoryListResponse> {
    return this.historyService.findHistory(query)
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeSession(@Param('sessionId', ParseIntPipe) sessionId: number): Promise<void> {
    return this.historyService.removeSession(sessionId)
  }

  @Delete('videos/:videoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeVideoHistory(@Param('videoId', ParseIntPipe) videoId: number): Promise<void> {
    return this.historyService.removeVideoHistory(videoId)
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async clearHistory(): Promise<void> {
    return this.historyService.clearHistory()
  }
}
