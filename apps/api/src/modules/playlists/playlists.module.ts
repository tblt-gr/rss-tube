import { Module } from '@nestjs/common'
import { YoutubeModule } from '@modules/youtube/youtube.module'
import { PlaylistsController } from '@modules/playlists/playlists.controller'
import { PlaylistsService } from '@modules/playlists/playlists.service'

@Module({
  imports: [YoutubeModule],
  controllers: [PlaylistsController],
  providers: [PlaylistsService],
  exports: [PlaylistsService],
})
export class PlaylistsModule {}
