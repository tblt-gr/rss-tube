import { Module } from '@nestjs/common'
import { PlaylistsModule } from '@modules/playlists/playlists.module'
import { VideosController } from '@modules/videos/videos.controller'
import { VideosService } from '@modules/videos/videos.service'

@Module({
  imports: [PlaylistsModule],
  controllers: [VideosController],
  providers: [VideosService],
  exports: [VideosService],
})
export class VideosModule {}
