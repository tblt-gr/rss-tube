import { BadRequestException, Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  AppDumpSchema,
  ImportOptionsSchema,
  type AppDump,
  type ImportSummary,
} from '@shared/schemas/data.schema'
import { UpdateSettingsSchema, type Settings, type UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { z } from 'zod'
import { DataService } from './data.service.js'

const ImportAllBodySchema = z
  .object({
    importOptions: ImportOptionsSchema,
  })
  .passthrough()

@Controller('data')
@UseGuards(AuthGuard)
export class DataController {
  constructor(private readonly dataService: DataService) {}

  @Get('export-settings')
  async exportSettings(): Promise<Settings> {
    return this.dataService.exportSettings()
  }

  @Post('import-settings')
  @HttpCode(200)
  async importSettings(
    @Body(new ZodValidationPipe(UpdateSettingsSchema)) dto: UpdateSettingsDto,
  ): Promise<Settings> {
    return this.dataService.importSettings(dto)
  }

  @Get('export-all')
  async exportAll(): Promise<AppDump> {
    return this.dataService.exportAll()
  }

  @Post('reset-all')
  @HttpCode(204)
  async resetAll(): Promise<void> {
    return this.dataService.resetAll()
  }

  @Post('import-all')
  @HttpCode(200)
  async importAll(@Body() rawBody: unknown): Promise<ImportSummary> {
    const bodyParsed = ImportAllBodySchema.safeParse(rawBody)
    if (!bodyParsed.success) {
      throw new BadRequestException(bodyParsed.error.message)
    }
    const { importOptions, ...dumpRaw } = bodyParsed.data
    const dumpParsed = AppDumpSchema.safeParse(dumpRaw)
    if (!dumpParsed.success) {
      throw new BadRequestException(dumpParsed.error.message)
    }
    return this.dataService.importAll(dumpParsed.data, importOptions)
  }
}
