import { Module } from '@nestjs/common'
import { YoutubeModule } from '../youtube/youtube.module.js'
import { PlaylistsController } from './playlists.controller.js'
import { PlaylistsService } from './playlists.service.js'

@Module({
  imports: [YoutubeModule],
  controllers: [PlaylistsController],
  providers: [PlaylistsService],
  exports: [PlaylistsService],
})
export class PlaylistsModule {}
