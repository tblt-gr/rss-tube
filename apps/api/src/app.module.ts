import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { ScheduleModule } from '@nestjs/schedule'
import { validateEnv } from './config/env.schema.js'
import { PrismaModule } from './database/prisma.module.js'
import { HealthController } from './health.controller.js'
import { FeedModule } from './modules/feed/feed.module.js'
import { VideosModule } from './modules/videos/videos.module.js'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    FeedModule,
    VideosModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
