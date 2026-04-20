import { Module } from '@nestjs/common'
import { GlobalFiltersController } from './global-filters.controller.js'
import { GlobalFiltersService } from './global-filters.service.js'

@Module({
  controllers: [GlobalFiltersController],
  providers: [GlobalFiltersService],
})
export class GlobalFiltersModule {}
