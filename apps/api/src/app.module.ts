import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ScheduleModule } from '@nestjs/schedule'
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js'
import { validateEnv } from './config/env.schema.js'
import { PrismaModule } from './database/prisma.module.js'
import { HealthController } from './health.controller.js'
import { AuthModule } from './modules/auth/auth.module.js'
import { CategoriesModule } from './modules/categories/categories.module.js'
import { ChannelFiltersModule } from './modules/channel-filters/channel-filters.module.js'
import { ChannelsModule } from './modules/channels/channels.module.js'
import { GlobalFiltersModule } from './modules/global-filters/global-filters.module.js'
import { FeedModule } from './modules/feed/feed.module.js'
import { MarkersModule } from './modules/markers/markers.module.js'
import { PlaylistsModule } from './modules/playlists/playlists.module.js'
import { SettingsModule } from './modules/settings/settings.module.js'
import { VideosModule } from './modules/videos/videos.module.js'
import { CleanupModule } from './modules/cleanup/cleanup.module.js'
import { DataModule } from './modules/data/data.module.js'
import { HistoryModule } from './modules/history/history.module.js'
import { StatsModule } from './modules/stats/stats.module.js'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env', '../../.env.dev', '../../.env'],
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    CategoriesModule,
    ChannelFiltersModule,
    ChannelsModule,
    GlobalFiltersModule,
    FeedModule,
    MarkersModule,
    PlaylistsModule,
    SettingsModule,
    VideosModule,
    CleanupModule,
    DataModule,
    HistoryModule,
    StatsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
