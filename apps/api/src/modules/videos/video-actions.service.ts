import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Prisma } from '@prisma/client'
import pLimit from 'p-limit'
import type { SavePositionDto, Video } from '@shared/schemas/video.schema'
import { LIKES_SLUG } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '@database/prisma.service'
import { PlaylistsService } from '@modules/playlists/playlists.service'
import { YoutubeMetadataService } from '@modules/youtube/youtube-metadata.service'
import { EventsGateway } from '@websocket/events.gateway'
import { videoToDto } from '@modules/videos/video.mapper'
import { CHANNEL_SUMMARY_SELECT } from '@modules/videos/video.select'
import { findExistingVideoDto } from '@modules/videos/video-lookup'
import { describeHttpError } from '@lib/error-redaction'

const YOUTUBE_ID_REGEX = /^[\w-]{11}$/

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

@Injectable()
export class VideoActionsService {
  private readonly logger = new Logger(VideoActionsService.name)
  private metadataBackfillInProgress = false
  private metadataBackfillCancelRequested = false

  constructor(
    private readonly prisma: PrismaService,
    private readonly playlists: PlaylistsService,
    private readonly youtubeMetadata: YoutubeMetadataService,
    private readonly events: EventsGateway,
    private readonly configService: ConfigService,
  ) {}

  async materializeExternalVideo(youtubeId: string): Promise<Video> {
    if (!YOUTUBE_ID_REGEX.test(youtubeId)) {
      throw new BadRequestException({ code: ErrorCode.VIDEO_INVALID_YOUTUBE_ID })
    }

    const existing = await findExistingVideoDto(this.prisma, this.playlists, youtubeId)
    if (existing) return existing

    const metadata = await this.youtubeMetadata.fetchVideoMetadata(youtubeId)
    const channelId = await this.playlists.findExistingChannel({
      name: metadata.authorName,
      youtubeId: metadata.channelYoutubeId,
      avatarUrl: metadata.channelAvatarUrl,
    })

    const created = await this.prisma.video.create({
      data: {
        youtubeId,
        channelId,
        channelName: metadata.authorName,
        channelYoutubeId: metadata.channelYoutubeId || null,
        channelAvatarUrl: metadata.channelAvatarUrl,
        title: metadata.title,
        description: metadata.description,
        publishedAt: metadata.publishedAt,
        isHidden: true,
      },
      include: { channel: { select: CHANNEL_SUMMARY_SELECT } },
    })

    return videoToDto(created, false)
  }

  async backfillExternalMetadata(): Promise<void> {
    if (!this.configService.get<string>('GOOGLE_API_KEY')) {
      this.logger.warn('Video metadata backfill skipped: GOOGLE_API_KEY is not configured')
      this.events.emitVideosMetadataComplete(0, 0)
      return
    }
    if (this.metadataBackfillInProgress) {
      this.logger.warn('Video metadata backfill already in progress, skipping')
      return
    }
    this.metadataBackfillInProgress = true
    this.metadataBackfillCancelRequested = false
    let updated = 0
    let failed = 0

    try {
      const videos = await this.prisma.video.findMany({
        where: {
          isHidden: true,
          OR: [
            { description: null },
            { channelYoutubeId: null },
            { channelAvatarUrl: null },
            { duration: null },
            { viewCount: null },
          ],
        },
        select: { id: true, youtubeId: true, channelId: true, title: true },
      })

      const total = videos.length
      this.logger.log(`Starting external video metadata backfill for ${total} videos`)

      const concurrency = this.configService.get<number>('CHANNEL_METADATA_CONCURRENCY') ?? 1
      const delayMs = this.configService.get<number>('CHANNEL_METADATA_DELAY_MS') ?? 1000
      const limit = pLimit(concurrency)

      let processed = 0

      await Promise.all(
        videos.map((video, index) =>
          limit(async () => {
            if (this.metadataBackfillCancelRequested) return
            try {
              const metadata = await this.youtubeMetadata.fetchVideoMetadata(video.youtubeId)
              const channelId =
                video.channelId ??
                (await this.playlists.findExistingChannel({
                  name: metadata.authorName,
                  youtubeId: metadata.channelYoutubeId,
                  avatarUrl: metadata.channelAvatarUrl,
                }))

              await this.prisma.video.update({
                where: { id: video.id },
                data: {
                  channelId,
                  channelName: metadata.authorName,
                  channelYoutubeId: metadata.channelYoutubeId || null,
                  channelAvatarUrl: metadata.channelAvatarUrl,
                  title: metadata.title,
                  description: metadata.description,
                  publishedAt: metadata.publishedAt,
                  duration: metadata.duration,
                  viewCount: metadata.viewCount,
                },
              })
              updated++
            } catch (error) {
              failed++
              this.logger.warn(
                `Metadata backfill failed for video "${video.youtubeId}": ${describeHttpError(error)}`,
              )
            } finally {
              processed++
              this.events.emitVideosMetadataProgress(processed, total, video.title)
            }

            if (delayMs > 0 && index < videos.length - 1) {
              await sleep(delayMs)
            }
          }),
        ),
      )

      this.logger.log(
        `External video metadata backfill complete: ${updated} updated, ${failed} failed`,
      )
    } catch (error) {
      this.logger.error(`External video metadata backfill aborted: ${describeHttpError(error)}`)
    } finally {
      const cancelled = this.metadataBackfillCancelRequested
      this.metadataBackfillInProgress = false
      this.metadataBackfillCancelRequested = false
      this.events.emitVideosMetadataComplete(updated, failed, cancelled)
    }
  }

  cancelBackfillExternalMetadata(): void {
    if (this.metadataBackfillInProgress) {
      this.metadataBackfillCancelRequested = true
    }
  }

  async hide(id: number, isHidden: boolean): Promise<Video> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const updated = await this.prisma.video.update({
      where: { id },
      data: { isHidden },
      include: { channel: { select: CHANNEL_SUMMARY_SELECT } },
    })

    return videoToDto(updated, false)
  }

  async updatePosition(id: number, dto: SavePositionDto): Promise<void> {
    const isWatched = dto.duration != null && dto.position >= dto.duration - 10

    const existing = await this.prisma.video.findUnique({
      where: { id },
      select: { watchedAt: true },
    })
    if (!existing) throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })

    const watchedAt = isWatched ? (existing.watchedAt ?? new Date()) : undefined

    try {
      await this.prisma.$transaction([
        this.prisma.videoProgress.upsert({
          where: { videoId: id },
          create: {
            videoId: id,
            position: dto.position,
            duration: dto.duration,
            watchedAt: watchedAt ?? null,
          },
          update: {
            position: dto.position,
            ...(dto.duration != null ? { duration: dto.duration } : {}),
            ...(watchedAt != null ? { watchedAt } : {}),
          },
        }),
        this.prisma.video.update({
          where: { id },
          data: {
            savedPosition: dto.position,
            ...(dto.duration != null ? { duration: dto.duration } : {}),
            ...(watchedAt != null ? { watchedAt } : {}),
          },
        }),
      ])
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2025')
      ) {
        throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
      }
      throw error
    }
  }

  async likeVideo(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    await this.playlists.addVideoToPlaylist(LIKES_SLUG, id)
  }

  async unlikeVideo(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    await this.playlists.removeVideoFromPlaylist(LIKES_SLUG, id)
  }

  async delete(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    await this.prisma.video.delete({ where: { id } })
  }
}
