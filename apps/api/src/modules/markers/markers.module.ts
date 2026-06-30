import { Module } from '@nestjs/common'
import { MarkersController } from '@modules/markers/markers.controller'
import { MarkersListController } from '@modules/markers/markers-list.controller'
import { MarkersService } from '@modules/markers/markers.service'

@Module({
  controllers: [MarkersController, MarkersListController],
  providers: [MarkersService],
})
export class MarkersModule {}
