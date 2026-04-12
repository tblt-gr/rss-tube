import { Module } from '@nestjs/common'
import { FeedModule } from '../feed/feed.module.js'
import { PlaylistsController } from './playlists.controller.js'
import { PlaylistsService } from './playlists.service.js'
import { YoutubeMetadataService } from './youtube-metadata.service.js'

@Module({
  imports: [FeedModule],
  controllers: [PlaylistsController],
  providers: [PlaylistsService, YoutubeMetadataService],
  exports: [PlaylistsService],
})
export class PlaylistsModule {}
