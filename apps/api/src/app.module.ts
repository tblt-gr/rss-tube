import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ScheduleModule } from '@nestjs/schedule'
import { LoggerModule } from 'nestjs-pino'
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard'
import { type Env, validateEnv } from '@config/env.schema'
import { createPinoHttpOptions } from '@config/logger.config'
import { PrismaModule } from '@database/prisma.module'
import { HealthController } from './health.controller'
import { AuthModule } from '@modules/auth/auth.module'
import { CategoriesModule } from '@modules/categories/categories.module'
import { ChannelFiltersModule } from '@modules/channel-filters/channel-filters.module'
import { ChannelsModule } from '@modules/channels/channels.module'
import { GlobalFiltersModule } from '@modules/global-filters/global-filters.module'
import { FeedModule } from '@modules/feed/feed.module'
import { MarkersModule } from '@modules/markers/markers.module'
import { PlaylistsModule } from '@modules/playlists/playlists.module'
import { SettingsModule } from '@modules/settings/settings.module'
import { VideosModule } from '@modules/videos/videos.module'
import { CleanupModule } from '@modules/cleanup/cleanup.module'
import { DataModule } from '@modules/data/data.module'
import { HistoryModule } from '@modules/history/history.module'
import { StatsModule } from '@modules/stats/stats.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env', '../../.env.dev', '../../.env'],
    }),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<Env>) => ({
        pinoHttp: createPinoHttpOptions(
          configService.get('NODE_ENV'),
          configService.get('LOG_LEVEL'),
        ),
      }),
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
