import { Module } from '@nestjs/common'
import { PrismaModule } from '../../database/prisma.module.js'
import { MarkersController } from './markers.controller.js'
import { MarkersService } from './markers.service.js'

@Module({
  imports: [PrismaModule],
  controllers: [MarkersController],
  providers: [MarkersService],
})
export class MarkersModule {}
