import { Module } from '@nestjs/common'
import { MarkersController } from './markers.controller.js'
import { MarkersListController } from './markers-list.controller.js'
import { MarkersService } from './markers.service.js'

@Module({
  controllers: [MarkersController, MarkersListController],
  providers: [MarkersService],
})
export class MarkersModule {}
