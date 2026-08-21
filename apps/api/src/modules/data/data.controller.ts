import { Body, Controller, Get, HttpCode, HttpStatus, Post, Res } from '@nestjs/common'
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import type { FastifyReply } from 'fastify'
import { createZodDto } from 'nestjs-zod'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  AppDumpResponseDto,
  SettingsExportResponseDto,
  SettingsResponseDto,
  UpdateSettingsDto,
} from '@common/openapi/openapi.dto'
import { ApiErrorResponseDto } from '@config/openapi'
import { ErrorCode } from '@shared/errors'
import {
  type AppDump,
  AppDumpSchema,
  type ImportOptions,
  ImportOptionsSchema,
} from '@shared/schemas/data.schema'
import {
  type Settings,
  type SettingsExport,
  UpdateSettingsSchema,
} from '@shared/schemas/settings.schema'
import { z } from 'zod'
import { DataService } from '@modules/data/data.service'

const ImportAllBodySchema = z
  .object({
    importOptions: ImportOptionsSchema,
  })
  .passthrough()

class ImportAllBodyDto extends createZodDto(
  AppDumpSchema.extend({ importOptions: ImportOptionsSchema }),
) {}

@Controller('data')
@ApiBearerAuth()
@ApiTags('data')
export class DataController {
  constructor(private readonly dataService: DataService) {}

  @Get('export-settings')
  @ApiOkResponse({ type: SettingsExportResponseDto })
  async exportSettings(): Promise<SettingsExport> {
    return this.dataService.exportSettings()
  }

  @Post('import-settings')
  @HttpCode(200)
  @ApiOkResponse({ type: SettingsResponseDto })
  async importSettings(
    @Body(new ZodValidationPipe(UpdateSettingsSchema)) dto: UpdateSettingsDto,
  ): Promise<Settings> {
    return this.dataService.importSettings(dto)
  }

  @Get('export-all')
  @ApiOkResponse({ type: AppDumpResponseDto })
  async exportAll(): Promise<AppDump> {
    return this.dataService.exportAll()
  }

  @Post('reset-all')
  @HttpCode(204)
  @ApiNoContentResponse()
  async resetAll(): Promise<void> {
    return this.dataService.resetAll()
  }

  private parseImportBody(
    rawBody: unknown,
  ): { ok: true; dump: AppDump; importOptions: ImportOptions } | { ok: false } {
    const bodyParsed = ImportAllBodySchema.safeParse(rawBody)
    if (!bodyParsed.success) {
      return { ok: false }
    }
    const { importOptions, ...dumpRaw } = bodyParsed.data
    const dumpParsed = AppDumpSchema.safeParse(dumpRaw)
    if (!dumpParsed.success) {
      return { ok: false }
    }
    return { ok: true, dump: dumpParsed.data, importOptions }
  }

  @Post('import-all-stream')
  @HttpCode(HttpStatus.OK)
  @ApiBody({ type: ImportAllBodyDto })
  @ApiOkResponse({
    description: 'Server-sent progress, completion, or error events',
    content: { 'text/event-stream': { schema: { type: 'string' } } },
  })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  async importAllStream(@Body() rawBody: unknown, @Res() res: FastifyReply): Promise<void> {
    const parsed = this.parseImportBody(rawBody)
    if (!parsed.ok) {
      await res.status(HttpStatus.BAD_REQUEST).send({
        statusCode: HttpStatus.BAD_REQUEST,
        message: { code: ErrorCode.INVALID_IMPORT_DATA },
      })
      return
    }
    const { dump, importOptions } = parsed

    res.hijack()
    res.raw.setHeader('Content-Type', 'text/event-stream')
    res.raw.setHeader('Cache-Control', 'no-cache')
    res.raw.setHeader('Connection', 'keep-alive')
    res.raw.setHeader('X-Accel-Buffering', 'no')
    res.raw.setHeader(
      'Access-Control-Allow-Origin',
      process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    )
    res.raw.setHeader('Access-Control-Allow-Credentials', 'true')
    res.raw.setHeader('Vary', 'Origin')
    res.raw.flushHeaders()

    const sendEvent = (event: string, data: unknown) => {
      res.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    }

    const keepalive = setInterval(() => {
      if (!res.raw.writableEnded) {
        res.raw.write(': keepalive\n\n')
      }
    }, 15000)

    try {
      const summary = await this.dataService.importAll(dump, importOptions, (type, data) =>
        sendEvent('progress', { type, ...data }),
      )
      sendEvent('complete', summary)
    } catch (error) {
      sendEvent('error', { message: error instanceof Error ? error.message : 'Import failed' })
    } finally {
      clearInterval(keepalive)
      res.raw.end()
    }
  }
}
