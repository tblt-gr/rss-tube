import { Module } from '@nestjs/common'
import { StatsController } from '@modules/stats/stats.controller'
import { StatsService } from '@modules/stats/stats.service'
import { PlaylistsModule } from '@modules/playlists/playlists.module'

@Module({
  imports: [PlaylistsModule],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
