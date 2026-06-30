import { Body, Controller, Get, Patch } from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  UpdateSettingsSchema,
  type Settings,
  type UpdateSettingsDto,
} from '@shared/schemas/settings.schema'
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
