import { Module } from '@nestjs/common'
import { PlaylistsModule } from '@modules/playlists/playlists.module'
import { YoutubeModule } from '@modules/youtube/youtube.module'
import { WebsocketModule } from '@websocket/websocket.module'
import { VideosController } from '@modules/videos/videos.controller'
import { VideosService } from '@modules/videos/videos.service'

@Module({
  imports: [PlaylistsModule, YoutubeModule, WebsocketModule],
  controllers: [VideosController],
  providers: [VideosService],
  exports: [VideosService],
})
export class VideosModule {}
