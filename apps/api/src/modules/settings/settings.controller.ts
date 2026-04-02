import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  UpdateSettingsSchema,
  type Settings,
  type UpdateSettingsDto,
} from '../../../../../packages/shared/src/schemas/settings.schema.js'
import { SettingsService } from './settings.service.js'

@Controller('settings')
@UseGuards(AuthGuard)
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
