import { Module } from '@nestjs/common'
import { HistoryController } from '@modules/history/history.controller'
import { HistoryService } from '@modules/history/history.service'
import { PlaylistsModule } from '@modules/playlists/playlists.module'

@Module({
  imports: [PlaylistsModule],
  controllers: [HistoryController],
  providers: [HistoryService],
})
export class HistoryModule {}
