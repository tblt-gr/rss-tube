import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Prisma } from '@prisma/client'
import axios from 'axios'
import { XMLParser } from 'fast-xml-parser'
import type {
  Playlist,
  PlaylistWithVideos,
  CreatePlaylistDto,
  UpdatePlaylistDto,
  PlaylistVideoResponse,
} from '@shared/schemas/playlist.schema.js'
import type { Video } from '@shared/schemas/video.schema.js'
import { PrismaService } from '../../database/prisma.service.js'

const YOUTUBE_VIDEO_ID_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/
const RAW_VIDEO_ID_REGEX = /^[\w-]{11}$/
const WATCH_LATER_NAME = 'À regarder plus tard'

@Injectable()
export class PlaylistsService implements OnModuleInit {
  private readonly logger = new Logger(PlaylistsService.name)
  private readonly xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  })

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    const existing = await this.prisma.playlist.findFirst({
      where: { name: WATCH_LATER_NAME },
    })
    if (!existing) {
      await this.prisma.playlist.create({ data: { name: WATCH_LATER_NAME } })
      this.logger.log(`Default playlist "${WATCH_LATER_NAME}" created`)
    }
  }

  async create(dto: CreatePlaylistDto): Promise<Playlist> {
    const existing = await this.prisma.playlist.findFirst({
      where: { name: dto.name },
    })
    if (existing) {
      throw new ConflictException('Playlist name already exists')
    }

    const playlist = await this.prisma.playlist.create({
      data: { name: dto.name },
      include: { items: true },
    })
    return this.toDto(playlist)
  }

  async findAll(): Promise<Playlist[]> {
    const playlists = await this.prisma.playlist.findMany({
      orderBy: { createdAt: 'asc' },
      include: { _count: { select: { items: true } } },
    })
    return playlists.map((p) => ({
      id: p.id,
      name: p.name,
      thumbnailUrl: p.thumbnailUrl ?? null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      videoCount: p._count.items,
    }))
  }

  async findOne(id: number): Promise<PlaylistWithVideos> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { id },
      include: {
        items: {
          orderBy: { position: 'asc' },
          include: {
            video: {
              include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
            },
          },
        },
      },
    })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${id} not found`)
    }
    return this.toDetailDto(playlist)
  }

  async update(id: number, dto: UpdatePlaylistDto): Promise<Playlist> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${id} not found`)
    }

    if (dto.name !== playlist.name) {
      const existing = await this.prisma.playlist.findFirst({
        where: { name: dto.name, id: { not: id } },
      })
      if (existing) {
        throw new ConflictException('Playlist name already exists')
      }
    }

    const updated = await this.prisma.playlist.update({
      where: { id },
      data: { name: dto.name },
      include: { _count: { select: { items: true } } },
    })
    return {
      id: updated.id,
      name: updated.name,
      thumbnailUrl: updated.thumbnailUrl ?? null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      videoCount: updated._count.items,
    }
  }

  async remove(id: number): Promise<void> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${id} not found`)
    }
    await this.prisma.playlist.delete({ where: { id } })
  }

  async addVideo(playlistId: number, videoId: number): Promise<PlaylistVideoResponse> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${playlistId} not found`)
    }

    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
    })
    if (!video) {
      throw new NotFoundException(`Video with id ${videoId} not found`)
    }

    const existing = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
    })
    if (existing) {
      throw new ConflictException('Video is already in this playlist')
    }

    const maxPosition = await this.prisma.playlistItem.aggregate({
      where: { playlistId },
      _max: { position: true },
    })
    const nextPosition = (maxPosition._max.position ?? -1) + 1

    let item
    try {
      item = await this.prisma.playlistItem.create({
        data: {
          playlistId,
          videoId,
          position: nextPosition,
        },
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Video is already in this playlist')
      }
      throw error
    }

    return {
      playlistItem: {
        id: item.id,
        playlistId: item.playlistId,
        videoId: item.videoId,
        position: item.position,
        addedAt: item.addedAt.toISOString(),
      },
      video: this.videoToDto(video),
    }
  }

  async removeVideo(playlistId: number, videoId: number): Promise<void> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${playlistId} not found`)
    }

    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
    })
    if (!item) {
      throw new NotFoundException('Video is not in this playlist')
    }

    if (!playlist.thumbnailUrl) {
      const firstItem = await this.prisma.playlistItem.findFirst({
        where: { playlistId },
        orderBy: { position: 'asc' },
        include: { video: true },
      })
      if (firstItem?.videoId === videoId) {
        const secondItem = await this.prisma.playlistItem.findFirst({
          where: { playlistId, id: { not: firstItem.id } },
          orderBy: { position: 'asc' },
          include: { video: true },
        })
        await this.prisma.playlist.update({
          where: { id: playlistId },
          data: { thumbnailUrl: secondItem?.video.thumbnailUrl ?? null },
        })
      }
    }

    await this.prisma.playlistItem.delete({
      where: { id: item.id },
    })
  }

  async moveVideo(playlistId: number, videoId: number, direction: 'first' | 'last'): Promise<void> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${playlistId} not found`)
    }

    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
    })
    if (!item) {
      throw new NotFoundException('Video is not in this playlist')
    }

    const allItems = await this.prisma.playlistItem.findMany({
      where: { playlistId },
      orderBy: { position: 'asc' },
      select: { id: true },
    })

    const ids = allItems.map((i) => i.id)
    const currentIndex = ids.indexOf(item.id)
    ids.splice(currentIndex, 1)

    if (direction === 'first') {
      ids.unshift(item.id)
    } else {
      ids.push(item.id)
    }

    await this.prisma.$transaction(
      ids.map((id, position) =>
        this.prisma.playlistItem.update({ where: { id }, data: { position } }),
      ),
    )
  }

  async setThumbnail(playlistId: number, videoId: number): Promise<void> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${playlistId} not found`)
    }

    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
      include: { video: true },
    })
    if (!item) {
      throw new NotFoundException('Video is not in this playlist')
    }

    await this.prisma.playlist.update({
      where: { id: playlistId },
      data: { thumbnailUrl: item.video.thumbnailUrl },
    })
  }

  async resetThumbnail(playlistId: number): Promise<void> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } })
    if (!playlist) throw new NotFoundException(`Playlist with id ${playlistId} not found`)
    await this.prisma.playlist.update({ where: { id: playlistId }, data: { thumbnailUrl: null } })
  }

  async findPlaylistsContainingVideo(videoId: number): Promise<number[]> {
    const items = await this.prisma.playlistItem.findMany({
      where: { videoId },
      select: { playlistId: true },
    })
    return items.map((item) => item.playlistId)
  }

  async addExternalVideo(playlistId: number, youtubeUrl: string): Promise<PlaylistVideoResponse> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${playlistId} not found`)
    }

    const youtubeId = this.extractVideoId(youtubeUrl)
    if (!youtubeId) {
      throw new NotFoundException('Could not extract a valid YouTube video ID from the provided URL')
    }

    // Check if the video already exists in the DB
    let video = await this.prisma.video.findUnique({
      where: { youtubeId },
      include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
    })

    if (!video) {
      const metadata = await this.fetchVideoMetadata(youtubeId)

      video = await this.prisma.video.create({
        data: {
          youtubeId,
          channelId: null,
          channelName: metadata.authorName,
          channelAvatarUrl: metadata.channelAvatarUrl,
          channelYoutubeUrl: metadata.channelYoutubeUrl,
          title: metadata.title,
          description: metadata.description,
          thumbnailUrl: metadata.thumbnailUrl,
          publishedAt: metadata.publishedAt,
          isHidden: true,
        },
        include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
      })
    } else if (!video.channelYoutubeUrl) {
      // Backfill channel URL and avatar for videos added before these fields existed
      const metadata = await this.fetchVideoMetadata(youtubeId)
      video = await this.prisma.video.update({
        where: { youtubeId },
        data: {
          channelYoutubeUrl: metadata.channelYoutubeUrl,
          channelAvatarUrl: metadata.channelAvatarUrl,
        },
        include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
      })
    }

    // Check if already in this playlist
    const existing = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId: video.id } },
    })
    if (existing) {
      throw new ConflictException('Video is already in this playlist')
    }

    const maxPosition = await this.prisma.playlistItem.aggregate({
      where: { playlistId },
      _max: { position: true },
    })
    const nextPosition = (maxPosition._max.position ?? -1) + 1

    let item
    try {
      item = await this.prisma.playlistItem.create({
        data: {
          playlistId,
          videoId: video.id,
          position: nextPosition,
        },
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Video is already in this playlist')
      }
      throw error
    }

    return {
      playlistItem: {
        id: item.id,
        playlistId: item.playlistId,
        videoId: item.videoId,
        position: item.position,
        addedAt: item.addedAt.toISOString(),
      },
      video: this.videoToDto(video),
    }
  }

  private extractVideoId(input: string): string | null {
    const trimmed = input.trim()

    const urlMatch = trimmed.match(YOUTUBE_VIDEO_ID_REGEX)
    if (urlMatch) {
      return urlMatch[1]
    }

    if (RAW_VIDEO_ID_REGEX.test(trimmed)) {
      return trimmed
    }

    return null
  }

  private async fetchVideoMetadata(youtubeId: string): Promise<{
    title: string
    description: string | null
    thumbnailUrl: string
    publishedAt: Date
    authorName: string
    channelYoutubeId: string
    channelYoutubeUrl: string | null
    channelAvatarUrl: string | null
  }> {
    // 1. YouTube Data API v3 (primary, if API key is configured)
    const apiKey = this.configService.get<string>('GOOGLE_API_KEY')
    if (apiKey) {
      try {
        const dataApiUrl = `https://www.googleapis.com/youtube/v3/videos?id=${youtubeId}&part=snippet&key=${apiKey}`
        const response = await axios.get<{
          items: Array<{
            snippet: {
              title: string
              description: string
              channelId: string
              channelTitle: string
              publishedAt: string
              thumbnails: {
                medium?: { url: string }
                high?: { url: string }
              }
            }
          }>
        }>(dataApiUrl, { timeout: 10_000, maxRedirects: 0, responseType: 'json' })

        const item = response.data.items?.[0]
        if (!item) {
          throw new Error('No items returned from YouTube Data API')
        }

        const { snippet } = item
        const thumbnailUrl =
          snippet.thumbnails.medium?.url ??
          snippet.thumbnails.high?.url ??
          `https://i3.ytimg.com/vi/${youtubeId}/mqdefault.jpg`

        let channelAvatarUrl: string | null = null
        try {
          const channelsUrl = `https://www.googleapis.com/youtube/v3/channels?id=${snippet.channelId}&part=snippet&key=${apiKey}`
          const chRes = await axios.get<{
            items: Array<{ snippet: { thumbnails: { default?: { url: string } } } }>
          }>(channelsUrl, { timeout: 8_000, maxRedirects: 0, responseType: 'json' })
          channelAvatarUrl = chRes.data.items?.[0]?.snippet?.thumbnails?.default?.url ?? null
        } catch (err) {
          this.logger.warn(`Failed to fetch channel avatar for ${snippet.channelId}: ${err}`)
        }

        return {
          title: snippet.title,
          description: snippet.description || null,
          thumbnailUrl,
          publishedAt: new Date(snippet.publishedAt),
          authorName: snippet.channelTitle,
          channelYoutubeId: snippet.channelId,
          channelYoutubeUrl: `https://www.youtube.com/channel/${snippet.channelId}`,
          channelAvatarUrl,
        }
      } catch (err) {
        this.logger.warn(`Failed to fetch YouTube Data API metadata for video ${youtubeId}: ${err}`)
      }
    }

    // 2. RSS fallback
    try {
      // Try fetching from YouTube RSS (single video page embed)
      const rssUrl = `https://www.youtube.com/feeds/videos.xml?video_id=${youtubeId}`
      const response = await axios.get<string>(rssUrl, {
        timeout: 15_000,
        maxRedirects: 0,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'application/xml, text/xml, */*',
        },
      })

      const parsed = this.xmlParser.parse(response.data)
      const feed = parsed?.feed
      const entry = Array.isArray(feed?.entry) ? feed.entry[0] : feed?.entry

      if (entry) {
        const title = entry['title'] as string
        const published = entry['published'] as string
        const authorObj = entry['author'] as Record<string, unknown> | undefined
        const authorName = (authorObj?.name as string) ?? 'Unknown'
        const channelYoutubeId = (entry['yt:channelId'] as string) ?? ''
        const mediaGroup = entry['media:group'] as Record<string, unknown> | undefined
        const description = (mediaGroup?.['media:description'] as string) || null

        let channelAvatarUrl: string | null = null
        if (channelYoutubeId) {
          const meta = await this.resolveChannelMeta(
            `https://www.youtube.com/channel/${channelYoutubeId}`,
          )
          channelAvatarUrl = meta.avatarUrl
        }

        return {
          title,
          description,
          thumbnailUrl: `https://i3.ytimg.com/vi/${youtubeId}/mqdefault.jpg`,
          publishedAt: new Date(published),
          authorName,
          channelYoutubeId,
          channelYoutubeUrl: channelYoutubeId
            ? `https://www.youtube.com/channel/${channelYoutubeId}`
            : null,
          channelAvatarUrl,
        }
      }
    } catch (err) {
      this.logger.warn(`Failed to fetch RSS metadata for video ${youtubeId}: ${err}`)
    }

    // 3. oEmbed final fallback
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`
      const response = await axios.get<{
        title: string
        author_name: string
        author_url: string
      }>(oembedUrl, { timeout: 10_000, maxRedirects: 0 })

      let channelYoutubeId = ''
      let channelYoutubeUrl: string | null = null
      let channelAvatarUrl: string | null = null

      const channelMatch = response.data.author_url?.match(/\/channel\/(UC[\w-]+)/)
      if (channelMatch) {
        channelYoutubeId = channelMatch[1]
        channelYoutubeUrl = `https://www.youtube.com/channel/${channelYoutubeId}`
      } else if (response.data.author_url) {
        const meta = await this.resolveChannelMeta(response.data.author_url)
        if (meta.channelId) {
          channelYoutubeId = meta.channelId
          channelYoutubeUrl = `https://www.youtube.com/channel/${meta.channelId}`
        }
        channelAvatarUrl = meta.avatarUrl
      }

      return {
        title: response.data.title,
        description: null,
        thumbnailUrl: `https://i3.ytimg.com/vi/${youtubeId}/mqdefault.jpg`,
        publishedAt: new Date(),
        authorName: response.data.author_name,
        channelYoutubeId,
        channelYoutubeUrl,
        channelAvatarUrl,
      }
    } catch (err) {
      this.logger.warn(`Failed to fetch oEmbed metadata for video ${youtubeId}: ${err}`)
    }

    throw new NotFoundException(`Could not fetch metadata for YouTube video: ${youtubeId}`)
  }

  private toDto(playlist: {
    id: number
    name: string
    thumbnailUrl?: string | null
    createdAt: Date
    updatedAt: Date
    items: { id: number }[]
  }): Playlist {
    return {
      id: playlist.id,
      name: playlist.name,
      thumbnailUrl: playlist.thumbnailUrl ?? null,
      createdAt: playlist.createdAt.toISOString(),
      updatedAt: playlist.updatedAt.toISOString(),
      videoCount: playlist.items.length,
    }
  }

  private toDetailDto(playlist: {
    id: number
    name: string
    thumbnailUrl?: string | null
    createdAt: Date
    updatedAt: Date
    items: {
      id: number
      playlistId: number
      videoId: number
      position: number
      addedAt: Date
      video: {
        id: number
        youtubeId: string
        channelId: number | null
        channelName: string
        channelAvatarUrl: string | null
        channelYoutubeUrl: string | null
        title: string
        description: string | null
        thumbnailUrl: string | null
        publishedAt: Date
        duration: number | null
        viewCount: number | null
        isHidden: boolean
        isShort: boolean
        isLive: boolean
        watchedAt: Date | null
        savedPosition: number | null
        createdAt: Date
        channel: { name: string; rssUrl: string; avatarUrl: string | null } | null
      }
    }[]
  }): PlaylistWithVideos {
    return {
      id: playlist.id,
      name: playlist.name,
      thumbnailUrl: playlist.thumbnailUrl ?? null,
      createdAt: playlist.createdAt.toISOString(),
      updatedAt: playlist.updatedAt.toISOString(),
      videoCount: playlist.items.length,
      videos: playlist.items.map((item) => ({
        id: item.id,
        playlistId: item.playlistId,
        videoId: item.videoId,
        position: item.position,
        addedAt: item.addedAt.toISOString(),
        video: this.videoToDto(item.video),
      })),
    }
  }

  private videoToDto(video: {
    id: number
    youtubeId: string
    channelId: number | null
    channelName: string
    channelAvatarUrl: string | null
    channelYoutubeUrl: string | null
    title: string
    description: string | null
    thumbnailUrl: string | null
    publishedAt: Date
    duration: number | null
    viewCount: number | null
    isHidden: boolean
    isShort: boolean
    isLive: boolean
    watchedAt: Date | null
    savedPosition: number | null
    createdAt: Date
    channel: { name: string; rssUrl: string; avatarUrl: string | null } | null
  }): Video {
    return {
      id: video.id,
      youtubeId: video.youtubeId,
      channelId: video.channelId,
      channelName: video.channel?.name ?? video.channelName,
      channelYoutubeUrl: this.extractChannelUrl(video.channel?.rssUrl ?? '') ?? video.channelYoutubeUrl,
      channelAvatarUrl: video.channel?.avatarUrl ?? video.channelAvatarUrl,
      title: video.title,
      description: video.description,
      thumbnailUrl: video.thumbnailUrl,
      publishedAt: video.publishedAt.toISOString(),
      duration: video.duration,
      viewCount: video.viewCount,
      isHidden: video.isHidden,
      isShort: video.isShort,
      isLive: video.isLive,
      watchedAt: video.watchedAt?.toISOString() ?? null,
      savedPosition: video.savedPosition,
      createdAt: video.createdAt.toISOString(),
    }
  }

  private extractChannelUrl(rssUrl: string): string | null {
    try {
      const url = new URL(rssUrl)
      const channelId = url.searchParams.get('channel_id')
      return channelId ? `https://www.youtube.com/channel/${channelId}` : null
    } catch {
      return null
    }
  }

  private async resolveChannelMeta(
    channelPageUrl: string,
  ): Promise<{ channelId: string | null; avatarUrl: string | null }> {
    try {
      const response = await axios.get<string>(channelPageUrl, {
        timeout: 10_000,
        maxRedirects: 3,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html',
        },
      })
      const html = response.data
      const canonicalMatch = html.match(
        /<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]+)"/,
      )
      const channelId = canonicalMatch?.[1] ?? null
      const avatarMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/)
      const avatarUrl = avatarMatch?.[1] ?? null
      return { channelId, avatarUrl }
    } catch {
      return { channelId: null, avatarUrl: null }
    }
  }
}
