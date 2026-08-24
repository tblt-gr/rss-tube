import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { Public } from '@common/decorators/public.decorator'
import { HealthResponseDto } from '@common/openapi/openapi.dto'

@Controller('health')
@ApiTags('health')
export class HealthController {
  @Get()
  @Public()
  @ApiOkResponse({ type: HealthResponseDto })
  check() {
    return { status: 'ok' }
  }
}
