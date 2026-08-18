import { Body, Controller, Get, Patch } from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { UpdateSettingsDto } from '@common/openapi/openapi.dto'
import { UpdateSettingsSchema, type Settings } from '@shared/schemas/settings.schema'
import { SettingsService } from '@modules/settings/settings.service'

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  async findOne(): Promise<Settings> {
    return this.settingsService.findOne()
  }

  @Patch()
  async update(
    @Body(new ZodValidationPipe(UpdateSettingsSchema)) body: UpdateSettingsDto,
  ): Promise<Settings> {
    return this.settingsService.update(body)
  }
}
