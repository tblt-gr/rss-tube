import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  UpdateSettingsSchema,
  type Settings,
  type UpdateSettingsDto,
} from '@shared/schemas/settings.schema'
import { SettingsService } from './settings.service.js'

@Controller('settings')
@UseGuards(JwtAuthGuard)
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
