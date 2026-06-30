import { Module } from '@nestjs/common'
import { PlaylistsModule } from '@modules/playlists/playlists.module'
import { VideosController } from './videos.controller.js'
import { VideosService } from './videos.service.js'

@Module({
  imports: [PlaylistsModule],
  controllers: [VideosController],
  providers: [VideosService],
  exports: [VideosService],
})
export class VideosModule {}
