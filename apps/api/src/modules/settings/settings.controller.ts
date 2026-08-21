import { Body, Controller, Get, Patch } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { SettingsResponseDto, UpdateSettingsDto } from '@common/openapi/openapi.dto'
import { type Settings, UpdateSettingsSchema } from '@shared/schemas/settings.schema'
import { SettingsService } from '@modules/settings/settings.service'

@Controller('settings')
@ApiBearerAuth()
@ApiTags('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @ApiOkResponse({ type: SettingsResponseDto })
  async findOne(): Promise<Settings> {
    return this.settingsService.findOne()
  }

  @Patch()
  @ApiOkResponse({ type: SettingsResponseDto })
  async update(
    @Body(new ZodValidationPipe(UpdateSettingsSchema)) body: UpdateSettingsDto,
  ): Promise<Settings> {
    return this.settingsService.update(body)
  }
}
