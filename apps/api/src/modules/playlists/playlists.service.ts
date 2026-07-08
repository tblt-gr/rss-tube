import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common'
import { PlaylistItem, PlaylistType, Prisma } from '@prisma/client'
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
import { PrismaService } from '@database/prisma.service'
import { videoToDto } from '@modules/videos/video.mapper'
import { YoutubeMetadataService } from '@modules/youtube/youtube-metadata.service'

const YOUTUBE_VIDEO_ID_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/
const RAW_VIDEO_ID_REGEX = /^[\w-]{11}$/

const LIST_INCLUDE = {
  _count: { select: { items: true } },
  thumbnailVideo: { select: { youtubeId: true } },
  items: {
    orderBy: { addedAt: 'desc' as const },
    take: 1,
    select: { video: { select: { youtubeId: true } } },
  },
} satisfies Prisma.PlaylistInclude

@Injectable()
export class PlaylistsService implements OnModuleInit {
  private likesPlaylistId: number | null = null

  constructor(
    private readonly prisma: PrismaService,
    private readonly youtubeMetadata: YoutubeMetadataService,
  ) {}

  async onModuleInit() {
    await this.prisma.playlist.upsert({
      where: { slug: WATCH_LATER_SLUG },
      update: {},
      create: { name: WATCH_LATER_NAME, type: PlaylistType.WATCH_LATER, slug: WATCH_LATER_SLUG },
    })

    const likes = await this.prisma.playlist.upsert({
      where: { slug: LIKES_SLUG },
      update: {},
      create: { name: LIKES_NAME, type: PlaylistType.LIKES, slug: LIKES_SLUG },
    })
    this.likesPlaylistId = likes.id
  }

  private async getLikesPlaylistId(): Promise<number | null> {
    if (this.likesPlaylistId !== null) return this.likesPlaylistId
    const likes = await this.prisma.playlist.findUnique({
      where: { slug: LIKES_SLUG },
      select: { id: true },
    })
    this.likesPlaylistId = likes?.id ?? null
    return this.likesPlaylistId
  }

  async create(dto: CreatePlaylistDto): Promise<Playlist> {
    const existing = await this.prisma.playlist.findFirst({
      where: { name: dto.name },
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
        data: { name: dto.name, slug },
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
        orderBy: { createdAt: 'asc' },
        include: LIST_INCLUDE,
      })
      return playlists.map((p) => this.toListDto(p))
    }

    const searchClauses: Prisma.PlaylistWhereInput[] = []
    if (query.q) searchClauses.push({ name: { contains: query.q, mode: 'insensitive' } })
    if (query.systemTypes && query.systemTypes.length > 0) {
      searchClauses.push({ type: { in: query.systemTypes } })
    }
    const where: Prisma.PlaylistWhereInput | undefined =
      searchClauses.length === 0
        ? undefined
        : searchClauses.length === 1
          ? searchClauses[0]
          : { OR: searchClauses }

    if (query.sort === 'az') {
      const [playlists, total] = await Promise.all([
        this.prisma.playlist.findMany({
          where,
          orderBy: { createdAt: 'asc' },
          include: LIST_INCLUDE,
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
        : { updatedAt: 'desc' as const }

    const [playlists, total] = await Promise.all([
      this.prisma.playlist.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy,
        include: LIST_INCLUDE,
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
    return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr-FR')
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
    if (query?.limit !== undefined || query?.q !== undefined) {
      return this.findOnePaginated(slug, { ...query, page: 1 } as PlaylistDetailQuery & {
        page: number
      })
    }
    return this.findOneFull(slug, query?.sort)
  }

  private async findOneFull(
    slug: string,
    sort?: PlaylistDetailQuery['sort'],
  ): Promise<PlaylistWithVideos> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { slug },
      include: {
        thumbnailVideo: { select: { youtubeId: true } },
        items: {
          orderBy: this.buildPlaylistItemOrderBy(sort),
          include: {
            video: {
              include: { channel: { select: { name: true, youtubeId: true, avatarUrl: true } } },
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
        : await this.resolveLikedVideoIds(playlist.items.map((item) => item.videoId))
    return this.toDetailDto(playlist, likedVideoIds)
  }

  private async findOnePaginated(
    slug: string,
    query: PlaylistDetailQuery & { page: number },
  ): Promise<PlaylistDetailResponse> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { slug },
      include: LIST_INCLUDE,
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

    const orderBy = this.buildPlaylistItemOrderBy(query.sort)

    const [items, total] = await Promise.all([
      this.prisma.playlistItem.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          video: {
            include: { channel: { select: { name: true, youtubeId: true, avatarUrl: true } } },
          },
        },
      }),
      this.prisma.playlistItem.count({ where }),
    ])

    const likedVideoIds =
      playlist.type === PlaylistType.LIKES
        ? new Set(items.map((item) => item.videoId))
        : await this.resolveLikedVideoIds(items.map((item) => item.videoId))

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

  private buildPlaylistItemOrderBy(
    sort: PlaylistDetailQuery['sort'],
  ): Prisma.PlaylistItemOrderByWithRelationInput {
    return sort === 'dateAddedNewest'
      ? { addedAt: 'desc' }
      : sort === 'dateAddedOldest'
        ? { addedAt: 'asc' }
        : sort === 'publishedNewest'
          ? { video: { publishedAt: 'desc' } }
          : sort === 'publishedOldest'
            ? { video: { publishedAt: 'asc' } }
            : sort === 'mostPopular'
              ? { video: { viewCount: { sort: 'desc', nulls: 'last' } } }
              : { position: 'desc' }
  }

  async findVideoIds(slug: string): Promise<number[]> {
    const playlist = await this.getPlaylistOrThrow(slug)
    const items = await this.prisma.playlistItem.findMany({
      where: { playlistId: playlist.id },
      orderBy: { position: 'desc' },
      select: { videoId: true },
    })
    return items.map((item) => item.videoId)
  }

  async update(slug: string, dto: UpdatePlaylistDto): Promise<Playlist> {
    const playlist = await this.getPlaylistOrThrow(slug)
    if (playlist.type === PlaylistType.WATCH_LATER) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_WATCH_LATER_RENAME })
    }
    if (playlist.type === PlaylistType.LIKES) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_LIKES_RENAME })
    }

    const newSlug = generateSlug(dto.name)

    if (dto.name !== playlist.name) {
      const existing = await this.prisma.playlist.findFirst({
        where: { name: dto.name, id: { not: playlist.id } },
      })
      if (existing) {
        throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_NAME })
      }
    }

    if (newSlug !== playlist.slug) {
      if ((RESERVED_SLUGS as readonly string[]).includes(newSlug)) {
        throw new ForbiddenException({ code: ErrorCode.PLAYLIST_RESERVED_SLUG })
      }
      const slugTaken = await this.prisma.playlist.findUnique({ where: { slug: newSlug } })
      if (slugTaken) {
        throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_SLUG })
      }
    }

    const updated = await this.prisma.playlist.update({
      where: { id: playlist.id },
      data: { name: dto.name, slug: newSlug },
      include: LIST_INCLUDE,
    })
    return this.toListDto(updated)
  }

  async remove(slug: string): Promise<void> {
    const playlist = await this.getPlaylistOrThrow(slug)
    if (playlist.type === PlaylistType.WATCH_LATER) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_WATCH_LATER_DELETE })
    }
    if (playlist.type === PlaylistType.LIKES) {
      throw new ForbiddenException({ code: ErrorCode.PLAYLIST_LIKES_DELETE })
    }
    await this.prisma.playlist.delete({ where: { id: playlist.id } })
  }

  async addVideo(slug: string, videoId: number): Promise<PlaylistVideoResponse> {
    const playlist = await this.getPlaylistOrThrow(slug)
    const playlistId = playlist.id

    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      include: { channel: { select: { name: true, youtubeId: true, avatarUrl: true } } },
    })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const item = await this.appendItem(playlistId, videoId)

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
    const { id, playlistId } = await this.getItemOrThrow(slug, videoId)

    await this.prisma.$transaction([
      this.prisma.playlistItem.delete({ where: { id } }),
      this.prisma.playlist.update({
        where: { id: playlistId },
        data: { updatedAt: new Date() },
      }),
    ])
  }

  async moveVideo(slug: string, videoId: number, direction: 'first' | 'last'): Promise<void> {
    const { id: itemId, playlistId } = await this.getItemOrThrow(slug, videoId)

    const allItems = await this.prisma.playlistItem.findMany({
      where: { playlistId },
      orderBy: { position: 'asc' },
      select: { id: true },
    })

    const ids = allItems.map((i) => i.id)
    const currentIndex = ids.indexOf(itemId)
    ids.splice(currentIndex, 1)

    if (direction === 'first') {
      ids.unshift(itemId)
    } else {
      ids.push(itemId)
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
    const playlist = await this.getPlaylistOrThrow(slug)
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
    const { playlistId } = await this.getItemOrThrow(slug, videoId)

    await this.prisma.playlist.update({
      where: { id: playlistId },
      data: { thumbnailVideoId: videoId },
    })
  }

  async resetThumbnail(slug: string): Promise<void> {
    const playlist = await this.getPlaylistOrThrow(slug)
    await this.prisma.playlist.update({
      where: { id: playlist.id },
      data: { thumbnailVideoId: null },
    })
  }

  async resolveLikedVideoIds(videoIds: number[]): Promise<Set<number>> {
    if (videoIds.length === 0) return new Set()
    const likesPlaylistId = await this.getLikesPlaylistId()
    if (likesPlaylistId === null) return new Set()
    const items = await this.prisma.playlistItem.findMany({
      where: { playlistId: likesPlaylistId, videoId: { in: videoIds } },
      select: { videoId: true },
    })
    return new Set(items.map((item) => item.videoId))
  }

  async findPlaylistsContainingVideo(videoId: number): Promise<string[]> {
    const items = await this.prisma.playlistItem.findMany({
      where: { videoId },
      select: { playlist: { select: { slug: true } } },
    })
    return items.map((item) => item.playlist.slug)
  }

  async addVideoToPlaylist(slug: string, videoId: number): Promise<void> {
    const playlist = await this.getPlaylistOrThrow(slug)
    await this.appendItem(playlist.id, videoId)
  }

  async removeVideoFromPlaylist(slug: string, videoId: number): Promise<void> {
    const playlist = await this.getPlaylistOrThrow(slug)
    await this.removeItem(playlist.id, videoId)
  }

  async addExternalVideo(slug: string, youtubeUrl: string): Promise<PlaylistVideoResponse> {
    const playlist = await this.getPlaylistOrThrow(slug)
    const playlistId = playlist.id

    const youtubeId = this.extractVideoId(youtubeUrl)
    if (!youtubeId) {
      throw new BadRequestException({ code: ErrorCode.PLAYLIST_INVALID_YOUTUBE_URL })
    }

    let video = await this.prisma.video.findUnique({
      where: { youtubeId },
      include: { channel: { select: { name: true, youtubeId: true, avatarUrl: true } } },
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
          isHidden: true,
        },
        include: { channel: { select: { name: true, youtubeId: true, avatarUrl: true } } },
      })
    }

    const item = await this.appendItem(playlistId, video.id)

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

  private async getPlaylistOrThrow(slug: string) {
    const playlist = await this.prisma.playlist.findUnique({ where: { slug } })
    if (!playlist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }
    return playlist
  }

  private async getItemOrThrow(
    slug: string,
    videoId: number,
  ): Promise<{ id: number; playlistId: number }> {
    const item = await this.prisma.playlistItem.findFirst({
      where: { videoId, playlist: { slug } },
      select: { id: true, playlistId: true },
    })
    if (item) return item
    await this.getPlaylistOrThrow(slug)
    throw new NotFoundException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
  }

  private async appendItem(playlistId: number, videoId: number): Promise<PlaylistItem> {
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
        data: { playlistId, videoId, position: nextPosition },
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

    return item
  }

  private async removeItem(playlistId: number, videoId: number): Promise<void> {
    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId, videoId } },
    })
    if (!item) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
    }
    await this.prisma.playlistItem.delete({ where: { id: item.id } })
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

    const existingChannel = await this.prisma.channel.findUnique({ where: { youtubeId } })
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
          isHidden: boolean
          isShort: boolean
          isLive: boolean
          watchedAt: Date | null
          savedPosition: number | null
          createdAt: Date
          channel: { name: string; youtubeId: string | null; avatarUrl: string | null } | null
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
