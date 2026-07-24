import { Module } from '@nestjs/common'
import { PlaylistsModule } from '@modules/playlists/playlists.module'
import { YoutubeModule } from '@modules/youtube/youtube.module'
import { WebsocketModule } from '@websocket/websocket.module'
import { VideosController } from '@modules/videos/videos.controller'
import { VideosService } from '@modules/videos/videos.service'
import { VideoActionsService } from '@modules/videos/video-actions.service'
import { SuggestionsService } from '@modules/videos/suggestions.service'

@Module({
  imports: [PlaylistsModule, YoutubeModule, WebsocketModule],
  controllers: [VideosController],
  providers: [VideosService, VideoActionsService, SuggestionsService],
  exports: [VideosService],
})
export class VideosModule {}
