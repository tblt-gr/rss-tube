import { Module } from '@nestjs/common'
import { YoutubeMetadataService } from './youtube-metadata.service.js'

@Module({
  providers: [YoutubeMetadataService],
  exports: [YoutubeMetadataService],
})
export class YoutubeModule {}
