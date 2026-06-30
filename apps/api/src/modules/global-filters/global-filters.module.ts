import { Module } from '@nestjs/common'
import { GlobalFiltersController } from '@modules/global-filters/global-filters.controller'
import { GlobalFiltersService } from '@modules/global-filters/global-filters.service'

@Module({
  controllers: [GlobalFiltersController],
  providers: [GlobalFiltersService],
})
export class GlobalFiltersModule {}
