import { Module } from '@nestjs/common'
import { HistoryController } from '@modules/history/history.controller'
import { HistoryService } from '@modules/history/history.service'

@Module({
  controllers: [HistoryController],
  providers: [HistoryService],
})
export class HistoryModule {}
