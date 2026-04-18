import { Module } from '@nestjs/common'
import { ChannelFiltersController } from './channel-filters.controller.js'
import { ChannelFiltersService } from './channel-filters.service.js'

@Module({
  controllers: [ChannelFiltersController],
  providers: [ChannelFiltersService],
})
export class ChannelFiltersModule {}
