import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common'
import { PlaylistType, Prisma } from '@prisma/client'
import type {
  CreatePlaylistDto,
  Playlist,
  PlaylistDetailQuery,
  PlaylistDetailResponse,
  PlaylistListQuery,
  PlaylistListResponse,
  PlaylistVideoResponse,
  PlaylistWithVideos,
  UpdatePlaylistDto,
} from '@shared/schemas/playlist.schema'
import {
  DEFAULT_PAGE_LIMIT,
  LIKES_NAME,
  LIKES_SLUG,
  RESERVED_SLUGS,
  WATCH_LATER_NAME,
  WATCH_LATER_SLUG,
} from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { generateSlug } from '@shared/slug'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'
import { PrismaService } from '../../database/prisma.service.js'
import { DEFAULT_USER_ID } from '../../common/default-user.js'
import { videoToDto } from '../videos/video.mapper.js'
import { YoutubeMetadataService } from '../youtube/youtube-metadata.service.js'

const YOUTUBE_VIDEO_ID_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/
const RAW_VIDEO_ID_REGEX = /^[\w-]{11}$/

@Injectable()
export class PlaylistsService implements OnModuleInit {
  private readonly logger = new Logger(PlaylistsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly youtubeMetadata: YoutubeMetadataService,
  ) {}

  async onModuleInit() {
    await this.prisma.playlist.upsert({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug: WATCH_LATER_SLUG } },
      update: {},
      create: {
        userId: DEFAULT_USER_ID,
        name: WATCH_LATER_NAME,
        type: PlaylistType.WATCH_LATER,
        slug: WATCH_LATER_SLUG,
      },
    })

    await this.prisma.playlist.upsert({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug: LIKES_SLUG } },
      update: {},
      create: {
        userId: DEFAULT_USER_ID,
        name: LIKES_NAME,
        type: PlaylistType.LIKES,
        slug: LIKES_SLUG,
      },
    })
  }

  async create(dto: CreatePlaylistDto): Promise<Playlist> {
    const existing = await this.prisma.playlist.findFirst({
      where: { userId: DEFAULT_USER_ID, name: dto.name },
    })
    if (existing) {
      throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_NAME })
    }

    const slug = generateSlug(dto.name)
    if ((RESERVED_SLUGS as readonly string[]).includes(slug)) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_RESERVED_SLUG })
    }

    let playlist
    try {
      playlist = await this.prisma.playlist.create({
        data: { userId: DEFAULT_USER_ID, name: dto.name, slug },
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_SLUG })
      }
      throw error
    }
    return this.toDto({ ...playlist, items: [] })
  }

  async findAll(): Promise<Playlist[]>
  async findAll(query: PlaylistListQuery): Promise<PlaylistListResponse>
  async findAll(query?: PlaylistListQuery): Promise<Playlist[] | PlaylistListResponse> {
    if (!query || query.page === undefined) {
      const playlists = await this.prisma.playlist.findMany({
        where: { userId: DEFAULT_USER_ID },
        orderBy: { createdAt: 'asc' },
        include: {
          _count: { select: { items: true } },
          thumbnailVideo: { select: { youtubeId: true } },
          items: {
            orderBy: { position: 'desc' },
            take: 1,
            select: { video: { select: { youtubeId: true } } },
          },
        },
      })
      return playlists.map((p) => this.toListDto(p))
    }

    const searchClauses: Prisma.PlaylistWhereInput[] = []
    if (query.q) searchClauses.push({ name: { contains: query.q, mode: 'insensitive' } })
    if (query.systemTypes && query.systemTypes.length > 0) {
      searchClauses.push({ type: { in: query.systemTypes } })
    }
    const where: Prisma.PlaylistWhereInput =
      searchClauses.length === 0
        ? { userId: DEFAULT_USER_ID }
        : searchClauses.length === 1
          ? { userId: DEFAULT_USER_ID, AND: [searchClauses[0]] }
          : { userId: DEFAULT_USER_ID, AND: [{ OR: searchClauses }] }
    const include = {
      _count: { select: { items: true } },
      thumbnailVideo: { select: { youtubeId: true } },
      items: {
        orderBy: { position: 'desc' as const },
        take: 1,
        select: { video: { select: { youtubeId: true } } },
      },
    }

    if (query.sort === 'az') {
      const [playlists, total] = await Promise.all([
        this.prisma.playlist.findMany({
          where,
          orderBy: { createdAt: 'asc' },
          include,
        }),
        this.prisma.playlist.count({ where }),
      ])
      const start = (query.page - 1) * query.limit
      const sortedPlaylists = playlists
        .sort((a, b) => this.comparePlaylistNames(a.name, b.name))
        .slice(start, start + query.limit)

      return {
        playlists: sortedPlaylists.map((p) => this.toListDto(p)),
        page: query.page,
        totalPages: Math.ceil(total / query.limit),
        total,
      }
    }

    const orderBy =
      query.sort === 'recentlyAdded'
        ? { createdAt: 'desc' as const }
        : { createdAt: 'asc' as const }

    const [playlists, total] = await Promise.all([
      this.prisma.playlist.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy,
        include,
      }),
      this.prisma.playlist.count({ where }),
    ])
    return {
      playlists: playlists.map((p) => this.toListDto(p)),
      page: query.page,
      totalPages: Math.ceil(total / query.limit),
      total,
    }
  }

  private comparePlaylistNames(a: string, b: string): number {
    const normalizedA = this.normalizePlaylistName(a)
    const normalizedB = this.normalizePlaylistName(b)
    if (normalizedA < normalizedB) return -1
    if (normalizedA > normalizedB) return 1
    return 0
  }

  private normalizePlaylistName(name: string): string {
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('fr-FR')
  }

  private toListDto(playlist: {
    id: number
    name: string
    slug: string
    type: PlaylistType
    thumbnailVideoId: number | null
    thumbnailVideo: { youtubeId: string } | null
    createdAt: Date
    updatedAt: Date
    _count: { items: number }
    items: { video: { youtubeId: string } }[]
  }): Playlist {
    const thumbnailYoutubeId =
      playlist.thumbnailVideo?.youtubeId ?? playlist.items[0]?.video.youtubeId ?? null
    return {
      id: playlist.id,
      name: playlist.name,
      slug: playlist.slug,
      type: playlist.type,
      thumbnailUrl: thumbnailYoutubeId ? buildYoutubeThumbnailUrl(thumbnailYoutubeId) : null,
      createdAt: playlist.createdAt.toISOString(),
      updatedAt: playlist.updatedAt.toISOString(),
      videoCount: playlist._count.items,
    }
  }

  async findOne(
    slug: string,
    query?: PlaylistDetailQuery,
  ): Promise<PlaylistWithVideos | PlaylistDetailResponse> {
    if (query?.page !== undefined) {
      return this.findOnePaginated(slug, query as PlaylistDetailQuery & { page: number })
    }
    if (query?.limit !== undefined || query?.sort !== undefined || query?.q !== undefined) {
      return this.findOnePaginated(slug, { ...query, page: 1 } as PlaylistDetailQuery & {
        page: number
      })
    }
    return this.findOneFull(slug)
  }

  private async findOneFull(slug: string): Promise<PlaylistWithVideos> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug } },
      include: {
        thumbnailVideo: { select: { youtubeId: true } },
        items: {
          orderBy: { position: 'desc' },
          include: {
            video: {
              include: {
                channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
                progress: {
                  where: { userId: DEFAULT_USER_ID },
                  select: { userId: true, position: true, isHidden: true, watchedAt: true },
                },
              },
            },
          },
        },
      },
    })
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const likedVideoIds =
      playlist.type === PlaylistType.LIKES
        ? new Set(playlist.items.map((item) => item.videoId))
        : new Set<number>()
    return this.toDetailDto(playlist, likedVideoIds)
  }

  private async findOnePaginated(
    slug: string,
    query: PlaylistDetailQuery & { page: number },
  ): Promise<PlaylistDetailResponse> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug } },
      include: {
        _count: { select: { items: true } },
        thumbnailVideo: { select: { youtubeId: true } },
        items: {
          orderBy: { position: 'desc' },
          take: 1,
          select: { video: { select: { youtubeId: true } } },
        },
      },
    })
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }

    const limit = query.limit ?? DEFAULT_PAGE_LIMIT
    const page = query.page

    const where: Prisma.PlaylistItemWhereInput = {
      playlistId: playlist.id,
      ...(query.q
        ? {
            OR: [
              { video: { title: { contains: query.q, mode: 'insensitive' } } },
              { video: { description: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    }

    const orderBy: Prisma.PlaylistItemOrderByWithRelationInput =
      query.sort === 'dateAddedNewest'
        ? { addedAt: 'desc' }
        : query.sort === 'dateAddedOldest'
          ? { addedAt: 'asc' }
          : query.sort === 'publishedNewest'
            ? { video: { publishedAt: 'desc' } }
            : query.sort === 'publishedOldest'
              ? { video: { publishedAt: 'asc' } }
              : query.sort === 'position'
                ? { position: 'desc' }
                : { position: 'desc' }

    const [items, total] = await Promise.all([
      this.prisma.playlistItem.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          video: {
            include: {
              channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
              progress: {
                where: { userId: DEFAULT_USER_ID },
                select: { userId: true, position: true, isHidden: true, watchedAt: true },
              },
            },
          },
        },
      }),
      this.prisma.playlistItem.count({ where }),
    ])

    const likedVideoIds =
      playlist.type === PlaylistType.LIKES
        ? new Set(items.map((item) => item.videoId))
        : new Set<number>()

    return {
      slug: playlist.slug,
      name: playlist.name,
      type: playlist.type,
      thumbnailUrl: this.resolvePlaylistThumbnailUrl(playlist),
      updatedAt: playlist.updatedAt.toISOString(),
      videoCount: playlist._count.items,
      videos: items.map((item) => ({
        id: item.id,
        playlistId: item.playlistId,
        videoId: item.videoId,
        position: item.position,
        addedAt: item.addedAt.toISOString(),
        video: videoToDto(item.video, likedVideoIds.has(item.videoId)),
      })),
      page,
      totalPages: Math.ceil(total / limit),
      total,
    }
  }

  async findVideoIds(slug: string): Promise<number[]> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const items = await this.prisma.playlistItem.findMany({
      where: { playlistId: playlist.id },
      orderBy: { position: 'desc' },
      select: { videoId: true },
    })
    return items.map((item) => item.videoId)
  }

  async update(slug: string, dto: UpdatePlaylistDto): Promise<Playlist> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    if (playlist.type === PlaylistType.WATCH_LATER) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_WATCH_LATER_RENAME })
    }
    if (playlist.type === PlaylistType.LIKES) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_LIKES_RENAME })
    }

    const newSlug = generateSlug(dto.name)

    if (dto.name !== playlist.name) {
      const existing = await this.prisma.playlist.findFirst({
        where: { userId: DEFAULT_USER_ID, name: dto.name, id: { not: playlist.id } },
      })
      if (existing) {
        throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_NAME })
      }
    }

    if (newSlug !== playlist.slug) {
      if ((RESERVED_SLUGS as readonly string[]).includes(newSlug)) {
        throw new ForbiddenException({ code: ErrorCode.PLAYLIST_RESERVED_SLUG })
      }
      const slugTaken = await this.prisma.playlist.findUnique({
        where: { userId_slug: { userId: DEFAULT_USER_ID, slug: newSlug } },
      })
      if (slugTaken) {
        throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_SLUG })
      }
    }

    const updated = await this.prisma.playlist.update({
      where: { id: playlist.id },
      data: { name: dto.name, slug: newSlug },
      include: {
        _count: { select: { items: true } },
        thumbnailVideo: { select: { youtubeId: true } },
        items: {
          orderBy: { position: 'desc' },
          take: 1,
          select: { video: { select: { youtubeId: true } } },
        },
      },
    })
    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      type: updated.type,
      thumbnailUrl: this.resolvePlaylistThumbnailUrl(updated),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      videoCount: updated._count.items,
    }
  }

  async remove(slug: string): Promise<void> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    if (playlist.type === PlaylistType.WATCH_LATER) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_WATCH_LATER_DELETE })
    }
    if (playlist.type === PlaylistType.LIKES) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_LIKES_DELETE })
    }
    await this.prisma.playlist.delete({ where: { id: playlist.id } })
  }

  async addVideo(slug: string, videoId: number): Promise<PlaylistVideoResponse> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const playlistId = playlist.id

    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      include: {
        channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
        progress: {
          where: { userId: DEFAULT_USER_ID },
          select: { userId: true, position: true, isHidden: true, watchedAt: true },
        },
      },
    })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const existing = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
    })
    if (existing) {
      throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_VIDEO })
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
        throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_VIDEO })
      }
      throw error
    }

    await this.prisma.playlist.update({
      where: { id: playlistId },
      data: { updatedAt: new Date() },
    })

    return {
      playlistItem: {
        id: item.id,
        playlistId: item.playlistId,
        videoId: item.videoId,
        position: item.position,
        addedAt: item.addedAt.toISOString(),
      },
      video: videoToDto(video),
    }
  }

  async removeVideo(slug: string, videoId: number): Promise<void> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const playlistId = playlist.id

    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
    })
    if (!item) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
    }

    await this.prisma.$transaction([
      this.prisma.playlistItem.delete({ where: { id: item.id } }),
      this.prisma.playlist.update({
        where: { id: playlistId },
        data: { updatedAt: new Date() },
      }),
    ])
  }

  async moveVideo(slug: string, videoId: number, direction: 'first' | 'last'): Promise<void> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const playlistId = playlist.id

    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
    })
    if (!item) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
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

    await this.prisma.$transaction([
      ...ids.map((id, position) =>
        this.prisma.playlistItem.update({ where: { id }, data: { position } }),
      ),
      this.prisma.playlist.update({
        where: { id: playlistId },
        data: { updatedAt: new Date() },
      }),
    ])
  }

  async reorderVideos(slug: string, videoIds: number[]): Promise<void> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const playlistId = playlist.id

    const items = await this.prisma.playlistItem.findMany({
      where: { playlistId },
      select: { id: true, videoId: true },
    })

    if (items.length !== videoIds.length) {
      throw new BadRequestException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
    }

    if (new Set(videoIds).size !== videoIds.length) {
      throw new BadRequestException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
    }

    const itemMap = new Map(items.map((item) => [item.videoId, item.id]))
    for (const videoId of videoIds) {
      if (!itemMap.has(videoId)) {
        throw new BadRequestException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
      }
    }

    await this.prisma.$transaction([
      ...videoIds.map((videoId, position) =>
        this.prisma.playlistItem.update({
          where: { id: itemMap.get(videoId)! },
          data: { position },
        }),
      ),
      this.prisma.playlist.update({
        where: { id: playlistId },
        data: { updatedAt: new Date() },
      }),
    ])
  }

  async setThumbnail(slug: string, videoId: number): Promise<void> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const playlistId = playlist.id

    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
      include: { video: true },
    })
    if (!item) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
    }

    await this.prisma.playlist.update({
      where: { id: playlistId },
      data: { thumbnailVideoId: item.videoId },
    })
  }

  async resetThumbnail(slug: string): Promise<void> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    await this.prisma.playlist.update({
      where: { id: playlist.id },
      data: { thumbnailVideoId: null },
    })
  }

  async findPlaylistsContainingVideo(videoId: number): Promise<string[]> {
    const items = await this.prisma.playlistItem.findMany({
      where: { videoId, playlist: { userId: DEFAULT_USER_ID } },
      select: { playlist: { select: { slug: true } } },
    })
    return items.map((item) => item.playlist.slug)
  }

  async addExternalVideo(slug: string, youtubeUrl: string): Promise<PlaylistVideoResponse> {
    const playlist = await this.findPlaylistBySlug(slug)
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    const playlistId = playlist.id

    const youtubeId = this.extractVideoId(youtubeUrl)
    if (!youtubeId) {
      throw new BadRequestException({ code: ErrorCode.PLAYLIST_INVALID_YOUTUBE_URL })
    }

    let video = await this.prisma.video.findUnique({
      where: { youtubeId },
      include: {
        channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
        progress: {
          where: { userId: DEFAULT_USER_ID },
          select: { userId: true, position: true, isHidden: true, watchedAt: true },
        },
      },
    })

    if (!video) {
      const metadata = await this.youtubeMetadata.fetchVideoMetadata(youtubeId)
      const channelId = await this.findExistingChannel({
        name: metadata.authorName,
        youtubeId: metadata.channelYoutubeId,
        avatarUrl: metadata.channelAvatarUrl,
      })

      video = await this.prisma.video.create({
        data: {
          youtubeId,
          channelId,
          channelName: metadata.authorName,
          channelYoutubeId: metadata.channelYoutubeId || null,
          channelAvatarUrl: metadata.channelAvatarUrl,
          title: metadata.title,
          description: metadata.description,
          publishedAt: metadata.publishedAt,
        },
        include: {
          channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
          progress: {
            where: { userId: DEFAULT_USER_ID },
            select: { userId: true, position: true, isHidden: true, watchedAt: true },
          },
        },
      })
    }

    const userState = await this.prisma.videoProgress.upsert({
      where: { userId_videoId: { userId: DEFAULT_USER_ID, videoId: video.id } },
      create: {
        userId: DEFAULT_USER_ID,
        videoId: video.id,
        position: null,
        duration: video.duration,
        isHidden: true,
      },
      update: { isHidden: true },
    })

    const existing = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId: video.id } },
    })
    if (existing) {
      throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_VIDEO })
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
        throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_VIDEO })
      }
      throw error
    }

    await this.prisma.playlist.update({
      where: { id: playlistId },
      data: { updatedAt: new Date() },
    })

    return {
      playlistItem: {
        id: item.id,
        playlistId: item.playlistId,
        videoId: item.videoId,
        position: item.position,
        addedAt: item.addedAt.toISOString(),
      },
      video: videoToDto({ ...video, progress: [userState] }),
    }
  }

  private async findPlaylistBySlug(slug: string) {
    return this.prisma.playlist.findUnique({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug } },
    })
  }

  private async findExistingChannel(metadata: {
    name: string
    youtubeId: string
    avatarUrl: string | null
  }): Promise<number | null> {
    const youtubeId = metadata.youtubeId.trim()
    if (!youtubeId) {
      return null
    }

    const existingChannel = await this.prisma.channel.findFirst({
      where: { userId: DEFAULT_USER_ID, youtubeId },
    })
    if (existingChannel) {
      return existingChannel.id
    }

    return null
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

  private toDto(playlist: {
    id: number
    name: string
    slug: string
    type: PlaylistType
    thumbnailVideo?: { youtubeId: string } | null
    createdAt: Date
    updatedAt: Date
    items: { id: number; video?: { youtubeId: string } }[]
  }): Playlist {
    return {
      id: playlist.id,
      name: playlist.name,
      slug: playlist.slug,
      type: playlist.type,
      thumbnailUrl: this.resolvePlaylistThumbnailUrl(playlist),
      createdAt: playlist.createdAt.toISOString(),
      updatedAt: playlist.updatedAt.toISOString(),
      videoCount: playlist.items.length,
    }
  }

  private toDetailDto(
    playlist: {
      id: number
      name: string
      slug: string
      type: PlaylistType
      thumbnailVideo?: { youtubeId: string } | null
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
          channelYoutubeId: string | null
          channelAvatarUrl: string | null
          title: string
          description: string | null
          publishedAt: Date
          duration: number | null
          viewCount: number | null
          isShort: boolean
          isLive: boolean
          createdAt: Date
          channel: { name: string; youtubeId: string | null; avatarUrl: string | null } | null
          progress?: {
            userId: number
            position: number
            isHidden: boolean
            watchedAt: Date | null
          }[]
        }
      }[]
    },
    likedVideoIds = new Set<number>(),
  ): PlaylistWithVideos {
    return {
      id: playlist.id,
      name: playlist.name,
      slug: playlist.slug,
      type: playlist.type,
      thumbnailUrl: this.resolvePlaylistThumbnailUrl(playlist),
      createdAt: playlist.createdAt.toISOString(),
      updatedAt: playlist.updatedAt.toISOString(),
      videoCount: playlist.items.length,
      videos: playlist.items.map((item) => ({
        id: item.id,
        playlistId: item.playlistId,
        videoId: item.videoId,
        position: item.position,
        addedAt: item.addedAt.toISOString(),
        video: videoToDto(item.video, likedVideoIds.has(item.videoId)),
      })),
    }
  }

  private resolvePlaylistThumbnailUrl(playlist: {
    thumbnailVideo?: { youtubeId: string } | null
    items?: { video?: { youtubeId: string } }[]
  }): string | null {
    const youtubeId =
      playlist.thumbnailVideo?.youtubeId ?? playlist.items?.[0]?.video?.youtubeId ?? null
    return youtubeId ? buildYoutubeThumbnailUrl(youtubeId) : null
  }
}
