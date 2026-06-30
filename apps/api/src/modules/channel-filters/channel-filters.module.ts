import { Module } from '@nestjs/common'
import { ChannelFiltersController } from '@modules/channel-filters/channel-filters.controller'
import { ChannelFiltersService } from '@modules/channel-filters/channel-filters.service'

@Module({
  controllers: [ChannelFiltersController],
  providers: [ChannelFiltersService],
})
export class ChannelFiltersModule {}
