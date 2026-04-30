import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { AppDumpSchema, type AppDump } from '@shared/schemas/data.schema'
import { UpdateSettingsSchema, type Settings, type UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { DataService } from './data.service.js'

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
  async importAll(
    @Body(new ZodValidationPipe(AppDumpSchema)) dump: AppDump,
  ): Promise<void> {
    return this.dataService.importAll(dump)
  }
}
