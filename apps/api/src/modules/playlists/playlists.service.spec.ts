import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common'
import { PlaylistType, Prisma } from '@prisma/client'
import { PlaylistsService } from '@modules/playlists/playlists.service'

function createMockPrisma() {
  return {
    playlist: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    playlistItem: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
      aggregate: vi.fn(),
    },
    video: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    channel: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  }
}

function createMockYoutubeMetadata() {
  return {
    fetchVideoMetadata: vi.fn(),
    resolveChannelMeta: vi.fn(),
  }
}

function makePlaylist(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    name: 'My Playlist',
    slug: 'my-playlist',
    type: PlaylistType.DEFAULT,
    thumbnailVideoId: null,
    thumbnailVideo: null,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    items: [],
    ...overrides,
  }
}

function makeVideo(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 10,
    youtubeId: 'abc12345678',
    channelId: 1,
    title: 'Test Video',
    description: 'A test',
    publishedAt: new Date('2024-01-15'),
    duration: null,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    createdAt: new Date('2024-01-15'),
    channelName: 'Test Channel',
    channelAvatarUrl: null,
    channel: { name: 'Test Channel', youtubeId: 'UCtest', avatarUrl: null },
    viewCount: null,
    ...overrides,
  }
}

describe('PlaylistsService', () => {
  let service: PlaylistsService
  let prisma: ReturnType<typeof createMockPrisma>
  let youtubeMetadata: ReturnType<typeof createMockYoutubeMetadata>

  beforeEach(() => {
    prisma = createMockPrisma()
    youtubeMetadata = createMockYoutubeMetadata()
    service = new PlaylistsService(prisma as never, youtubeMetadata as never)
  })

  describe('onModuleInit', () => {
    it('should upsert Watch Later and Likes playlists', async () => {
      prisma.playlist.upsert.mockResolvedValue(makePlaylist())

      await service.onModuleInit()

      expect(prisma.playlist.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'wl' },
          create: expect.objectContaining({ type: PlaylistType.WATCH_LATER, slug: 'wl' }),
        }),
      )
      expect(prisma.playlist.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'like' },
          create: expect.objectContaining({ type: PlaylistType.LIKES, slug: 'like' }),
        }),
      )
    })
  })

  describe('create', () => {
    it('should create a playlist with generated slug', async () => {
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue(makePlaylist())

      const result = await service.create({ name: 'My Playlist' })

      expect(result.name).toBe('My Playlist')
      expect(result.videoCount).toBe(0)
      expect(prisma.playlist.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ slug: 'my-playlist' }) }),
      )
    })

    it('should throw ConflictException if name already exists', async () => {
      prisma.playlist.findFirst.mockResolvedValue(makePlaylist())

      await expect(service.create({ name: 'My Playlist' })).rejects.toThrow(ConflictException)
    })

    it('should throw ForbiddenException when slug is reserved (wl)', async () => {
      prisma.playlist.findFirst.mockResolvedValue(null)

      await expect(service.create({ name: 'wl' })).rejects.toThrow(ForbiddenException)
    })

    it('should throw ForbiddenException when slug resolves to reserved value', async () => {
      prisma.playlist.findFirst.mockResolvedValue(null)

      await expect(service.create({ name: 'like' })).rejects.toThrow(ForbiddenException)
    })

    it('should throw ConflictException with PLAYLIST_DUPLICATE_SLUG on P2002', async () => {
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '5.0.0',
        }),
      )

      await expect(service.create({ name: 'My Playlist' })).rejects.toThrow(ConflictException)
    })
  })

  describe('findAll', () => {
    it('should return all playlists with video counts and slugs', async () => {
      prisma.playlist.findMany.mockResolvedValue([
        {
          id: 1,
          name: 'Playlist A',
          slug: 'playlist-a',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: 11,
          thumbnailVideo: { youtubeId: 'custom11111' },
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
          _count: { items: 3 },
          items: [],
        },
        {
          id: 2,
          name: 'Playlist B',
          slug: 'playlist-b',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-02-01'),
          updatedAt: new Date('2024-02-01'),
          _count: { items: 1 },
          items: [{ video: { youtubeId: 'fallback111' } }],
        },
      ])

      const result = await service.findAll()

      expect(result).toHaveLength(2)
      expect(result[0].videoCount).toBe(3)
      expect(result[0].slug).toBe('playlist-a')
      expect(result[0].thumbnailUrl).toBe('https://i3.ytimg.com/vi/custom11111/mqdefault.jpg')
      expect(result[1].videoCount).toBe(1)
      expect(result[1].slug).toBe('playlist-b')
      expect(result[1].thumbnailUrl).toBe('https://i3.ytimg.com/vi/fallback111/mqdefault.jpg')
      expect(prisma.playlist.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            items: expect.objectContaining({ orderBy: { addedAt: 'desc' }, take: 1 }),
          }),
        }),
      )
    })

    it('should return a paginated playlist list', async () => {
      prisma.playlist.count.mockResolvedValue(35)
      prisma.playlist.findMany.mockResolvedValue([
        {
          id: 2,
          name: 'Playlist B',
          slug: 'playlist-b',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-02-01'),
          updatedAt: new Date('2024-02-01'),
          _count: { items: 1 },
          items: [],
        },
      ])

      const result = await service.findAll({ page: 2, limit: 30 })

      expect(prisma.playlist.count).toHaveBeenCalledOnce()
      expect(prisma.playlist.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 30,
          take: 30,
          include: expect.objectContaining({
            items: expect.objectContaining({ orderBy: { addedAt: 'desc' }, take: 1 }),
          }),
        }),
      )
      expect(result).toMatchObject({
        page: 2,
        total: 35,
        totalPages: 2,
        playlists: [{ slug: 'playlist-b' }],
      })
    })

    it('should search paginated playlists before alphabetic sorting', async () => {
      prisma.playlist.count.mockResolvedValue(1)
      prisma.playlist.findMany.mockResolvedValue([
        {
          id: 2,
          name: 'Later Match',
          slug: 'later-match',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-02-01'),
          updatedAt: new Date('2024-02-01'),
          _count: { items: 0 },
          items: [],
        },
      ])

      await service.findAll({ page: 1, limit: 30, q: 'match', sort: 'az' })

      const where = { name: { contains: 'match', mode: 'insensitive' } }
      expect(prisma.playlist.count).toHaveBeenCalledWith({ where })
      expect(prisma.playlist.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where,
          orderBy: { createdAt: 'asc' },
        }),
      )
    })

    it('should sort paginated playlists alphabetically without accents or case sensitivity', async () => {
      prisma.playlist.count.mockResolvedValue(6)
      prisma.playlist.findMany.mockResolvedValue([
        {
          id: 1,
          name: 'zoo',
          slug: 'zoo',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
          _count: { items: 0 },
          items: [],
        },
        {
          id: 2,
          name: 'École',
          slug: 'ecole',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-01-02'),
          updatedAt: new Date('2024-01-02'),
          _count: { items: 0 },
          items: [],
        },
        {
          id: 3,
          name: 'alpha',
          slug: 'alpha',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-01-03'),
          updatedAt: new Date('2024-01-03'),
          _count: { items: 0 },
          items: [],
        },
        {
          id: 4,
          name: 'À trier',
          slug: 'a-trier-accent',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-01-04'),
          updatedAt: new Date('2024-01-04'),
          _count: { items: 0 },
          items: [],
        },
        {
          id: 5,
          name: 'A trier',
          slug: 'a-trier-uppercase',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-01-05'),
          updatedAt: new Date('2024-01-05'),
          _count: { items: 0 },
          items: [],
        },
        {
          id: 6,
          name: 'a trier',
          slug: 'a-trier-lowercase',
          type: PlaylistType.DEFAULT,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-01-06'),
          updatedAt: new Date('2024-01-06'),
          _count: { items: 0 },
          items: [],
        },
      ])

      const result = await service.findAll({ page: 1, limit: 30, sort: 'az' })

      expect(result).toMatchObject({
        playlists: [
          { slug: 'a-trier-accent' },
          { slug: 'a-trier-uppercase' },
          { slug: 'a-trier-lowercase' },
          { slug: 'alpha' },
          { slug: 'ecole' },
          { slug: 'zoo' },
        ],
      })
    })

    it('should include matching system playlist types in paginated search', async () => {
      prisma.playlist.count.mockResolvedValue(1)
      prisma.playlist.findMany.mockResolvedValue([
        {
          id: 2,
          name: 'Liked Videos',
          slug: 'like',
          type: PlaylistType.LIKES,
          thumbnailVideoId: null,
          thumbnailVideo: null,
          createdAt: new Date('2024-02-01'),
          updatedAt: new Date('2024-02-01'),
          _count: { items: 0 },
          items: [],
        },
      ])

      await service.findAll({
        page: 1,
        limit: 30,
        q: 'j’aime',
        sort: 'default',
        systemTypes: ['LIKES'],
      })

      const where = {
        OR: [{ name: { contains: 'j’aime', mode: 'insensitive' } }, { type: { in: ['LIKES'] } }],
      }
      expect(prisma.playlist.count).toHaveBeenCalledWith({ where })
      expect(prisma.playlist.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    })
  })

  describe('findOne', () => {
    it('should return a playlist with videos by slug', async () => {
      prisma.playlist.findUnique.mockResolvedValue({
        ...makePlaylist(),
        items: [
          {
            id: 1,
            playlistId: 1,
            videoId: 10,
            position: 0,
            addedAt: new Date('2024-01-02'),
            video: makeVideo(),
          },
        ],
      })
      prisma.playlistItem.findMany.mockResolvedValue([])

      const result = await service.findOne('my-playlist')

      expect(result.id).toBe(1)
      expect(result.slug).toBe('my-playlist')
      expect(result.videos).toHaveLength(1)
      expect(result.videos[0].video.title).toBe('Test Video')
      expect(prisma.playlist.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            items: expect.objectContaining({ orderBy: { position: 'desc' } }),
          }),
        }),
      )
    })

    it('should mark videos as liked in Likes playlist details', async () => {
      prisma.playlist.findUnique.mockResolvedValue({
        ...makePlaylist({ slug: 'like', type: PlaylistType.LIKES }),
        items: [
          {
            id: 1,
            playlistId: 2,
            videoId: 10,
            position: 0,
            addedAt: new Date('2024-01-02'),
            video: makeVideo(),
          },
        ],
      })

      const result = await service.findOne('like')

      expect(result.videos[0].video.isLiked).toBe(true)
    })

    it('should mark liked videos in a non-Likes playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue({
        ...makePlaylist({ slug: 'wl', type: PlaylistType.WATCH_LATER }),
        items: [
          {
            id: 1,
            playlistId: 1,
            videoId: 10,
            position: 0,
            addedAt: new Date('2024-01-02'),
            video: makeVideo(),
          },
        ],
      })
      prisma.playlistItem.findMany.mockResolvedValue([{ videoId: 10 }])

      const result = await service.findOne('wl')

      expect(result.videos[0].video.isLiked).toBe(true)
    })

    it('should throw NotFoundException if playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException)
    })
  })

  describe('findOne (paginated)', () => {
    function makePlaylistWithCount(overrides: Partial<Record<string, unknown>> = {}) {
      return { ...makePlaylist(overrides), _count: { items: 5 } }
    }

    function makeItem(id: number, position: number, addedAt: Date, publishedAt: Date) {
      return {
        id,
        playlistId: 1,
        videoId: id * 10,
        position,
        addedAt,
        video: makeVideo({ id: id * 10, publishedAt }),
      }
    }

    beforeEach(() => {
      prisma.playlistItem.findMany.mockResolvedValue([])
      prisma.playlistItem.count.mockResolvedValue(0)
    })

    it('returns paginated response with page/totalPages/total', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())
      prisma.playlistItem.findMany.mockResolvedValue([makeItem(1, 0, new Date(), new Date())])
      prisma.playlistItem.count.mockResolvedValue(1)

      const result = await service.findOne('my-playlist', { page: 1, limit: 30 })

      expect(result).toMatchObject({
        slug: 'my-playlist',
        page: 1,
        totalPages: 1,
        total: 1,
        updatedAt: '2024-01-01T00:00:00.000Z',
        videoCount: 5,
      })
      expect((result as { videos: unknown[] }).videos).toHaveLength(1)
      expect(prisma.playlist.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            items: expect.objectContaining({ orderBy: { addedAt: 'desc' }, take: 1 }),
          }),
        }),
      )
    })

    it('marks liked videos in a non-Likes paginated playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())
      prisma.playlistItem.findMany.mockResolvedValue([makeItem(1, 0, new Date(), new Date())])
      prisma.playlistItem.count.mockResolvedValue(1)

      const result = (await service.findOne('my-playlist', { page: 1 })) as {
        videos: { video: { isLiked: boolean } }[]
      }

      expect(result.videos[0].video.isLiked).toBe(true)
    })

    it('filters by q on title and description', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 1, q: 'test' })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { video: { title: { contains: 'test', mode: 'insensitive' } } },
              { video: { description: { contains: 'test', mode: 'insensitive' } } },
            ]),
          }),
        }),
      )
    })

    it('sorts by dateAddedNewest', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 1, sort: 'dateAddedNewest' })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { addedAt: 'desc' } }),
      )
    })

    it('sorts by dateAddedOldest', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 1, sort: 'dateAddedOldest' })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { addedAt: 'asc' } }),
      )
    })

    it('sorts by publishedNewest', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 1, sort: 'publishedNewest' })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { video: { publishedAt: 'desc' } } }),
      )
    })

    it('sorts by publishedOldest', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 1, sort: 'publishedOldest' })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { video: { publishedAt: 'asc' } } }),
      )
    })

    it('sorts by position desc', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 1, sort: 'position' })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { position: 'desc' } }),
      )
    })

    it('defaults to position desc sort', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 1 })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { position: 'desc' } }),
      )
    })

    it('applies skip/take for pagination', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      await service.findOne('my-playlist', { page: 2, limit: 10 })

      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      )
    })

    it('treats limit-only requests as paginated queries', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylistWithCount())

      const result = await service.findOne('my-playlist', { limit: 10 })

      expect(result).toMatchObject({
        page: 1,
        totalPages: 0,
        total: 0,
      })
      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10 }),
      )
    })

    it('marks liked videos in Likes playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(
        makePlaylistWithCount({ slug: 'like', type: PlaylistType.LIKES }),
      )
      prisma.playlistItem.findMany.mockResolvedValue([makeItem(1, 0, new Date(), new Date())])
      prisma.playlistItem.count.mockResolvedValue(1)

      const result = await service.findOne('like', { page: 1 })

      expect(
        (result as { videos: { video: { isLiked: boolean } }[] }).videos[0].video.isLiked,
      ).toBe(true)
    })

    it('throws NotFoundException when playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.findOne('nonexistent', { page: 1 })).rejects.toThrow(NotFoundException)
    })
  })

  describe('findVideoIds', () => {
    it('returns video IDs ordered by position desc', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findMany.mockResolvedValue([
        { videoId: 30 },
        { videoId: 20 },
        { videoId: 10 },
      ])

      const result = await service.findVideoIds('my-playlist')

      expect(result).toEqual([30, 20, 10])
      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { position: 'desc' },
          select: { videoId: true },
        }),
      )
    })

    it('throws NotFoundException when playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.findVideoIds('nonexistent')).rejects.toThrow(NotFoundException)
    })
  })

  describe('remove', () => {
    it('should delete a playlist by slug', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlist.delete.mockResolvedValue(makePlaylist())

      await expect(service.remove('my-playlist')).resolves.toBeUndefined()
      expect(prisma.playlist.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it('should throw NotFoundException if playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.remove('nonexistent')).rejects.toThrow(NotFoundException)
    })

    it('should throw ForbiddenException when trying to delete Watch Later playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(
        makePlaylist({ slug: 'wl', type: PlaylistType.WATCH_LATER }),
      )

      await expect(service.remove('wl')).rejects.toThrow(ForbiddenException)
      expect(prisma.playlist.delete).not.toHaveBeenCalled()
    })

    it('should throw ForbiddenException when trying to delete Likes playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(
        makePlaylist({ id: 2, slug: 'like', type: PlaylistType.LIKES }),
      )

      await expect(service.remove('like')).rejects.toThrow(ForbiddenException)
      expect(prisma.playlist.delete).not.toHaveBeenCalled()
    })
  })

  describe('addVideo', () => {
    it('should add a video to a playlist by slug', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 1,
        playlistId: 1,
        videoId: 10,
        position: 0,
        addedAt: new Date('2024-01-02'),
      })

      const result = await service.addVideo('my-playlist', 10)

      expect(prisma.playlistItem.create).toHaveBeenCalledWith({
        data: { playlistId: 1, videoId: 10, position: 0 },
      })
      expect(result.playlistItem.position).toBe(0)
      expect(result.video.id).toBe(10)
    })

    it('should assign position after last item', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: 5 } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 2,
        playlistId: 1,
        videoId: 10,
        position: 6,
        addedAt: new Date('2024-01-02'),
      })

      const result = await service.addVideo('my-playlist', 10)

      expect(prisma.playlistItem.create).toHaveBeenCalledWith({
        data: { playlistId: 1, videoId: 10, position: 6 },
      })
      expect(result.playlistItem.position).toBe(6)
    })

    it('should throw ConflictException if video is already in playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlistItem.findUnique.mockResolvedValue({ id: 1 })

      await expect(service.addVideo('my-playlist', 10)).rejects.toThrow(ConflictException)
    })

    it('should throw NotFoundException if playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.addVideo('nonexistent', 10)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException if video does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.addVideo('my-playlist', 999)).rejects.toThrow(NotFoundException)
    })

    it('should throw ConflictException if P2002 race condition occurs on create', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })

      const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
        meta: {},
      })
      prisma.playlistItem.create.mockRejectedValue(prismaError)

      await expect(service.addVideo('my-playlist', 10)).rejects.toThrow(ConflictException)
    })
  })

  describe('removeVideo', () => {
    it('should remove a video from a playlist by slug', async () => {
      prisma.playlistItem.findFirst.mockResolvedValue({ id: 1, playlistId: 1 })
      prisma.playlistItem.delete.mockResolvedValue({})

      await expect(service.removeVideo('my-playlist', 10)).resolves.toBeUndefined()
      expect(prisma.playlist.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { updatedAt: expect.any(Date) },
      })
      expect(prisma.playlistItem.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it('should throw NotFoundException if video is not in playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findUnique.mockResolvedValue(null)

      await expect(service.removeVideo('my-playlist', 10)).rejects.toThrow(NotFoundException)
    })

    it('should not update thumbnail when removing videos because fallback is derived dynamically', async () => {
      prisma.playlistItem.findFirst.mockResolvedValue({ id: 1, playlistId: 1 })
      prisma.playlistItem.delete.mockResolvedValue({})

      await service.removeVideo('my-playlist', 10)

      expect(prisma.playlist.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { updatedAt: expect.any(Date) },
      })
      expect(prisma.playlist.update).toHaveBeenCalledTimes(1)
    })
  })

  describe('update', () => {
    it('should rename a playlist successfully and update slug', async () => {
      const existing = makePlaylist({ name: 'Old Name', slug: 'old-name' })
      const updated = {
        ...existing,
        name: 'New Name',
        slug: 'new-name',
        type: PlaylistType.DEFAULT,
        _count: { items: 0 },
      }
      prisma.playlist.findUnique.mockResolvedValueOnce(existing).mockResolvedValueOnce(null)
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.update.mockResolvedValue(updated)

      const result = await service.update('old-name', { name: 'New Name' })

      expect(result.name).toBe('New Name')
      expect(result.slug).toBe('new-name')
      expect(result.thumbnailUrl).toBeNull()
      expect(prisma.playlist.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { name: 'New Name', slug: 'new-name' },
        include: expect.objectContaining({
          _count: { select: { items: true } },
          items: expect.objectContaining({ orderBy: { addedAt: 'desc' }, take: 1 }),
        }),
      })
    })

    it('should throw ConflictException when new name already exists on another playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(
        makePlaylist({ name: 'Old Name', slug: 'old-name' }),
      )
      prisma.playlist.findFirst.mockResolvedValue(
        makePlaylist({ id: 2, name: 'New Name', slug: 'new-name' }),
      )

      await expect(service.update('old-name', { name: 'New Name' })).rejects.toThrow(
        ConflictException,
      )
    })

    it('should throw NotFoundException when playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.update('nonexistent', { name: 'Whatever' })).rejects.toThrow(
        NotFoundException,
      )
    })

    it('should throw ForbiddenException when trying to rename Watch Later playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(
        makePlaylist({ name: 'À regarder plus tard', slug: 'wl', type: PlaylistType.WATCH_LATER }),
      )

      await expect(service.update('wl', { name: 'New Name' })).rejects.toThrow(ForbiddenException)
      expect(prisma.playlist.update).not.toHaveBeenCalled()
    })

    it('should throw ForbiddenException when trying to rename Likes playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(
        makePlaylist({ id: 2, name: 'Liked Videos', slug: 'like', type: PlaylistType.LIKES }),
      )

      await expect(service.update('like', { name: 'My Likes' })).rejects.toThrow(ForbiddenException)
      expect(prisma.playlist.update).not.toHaveBeenCalled()
    })

    it('should throw ForbiddenException when renaming to a reserved slug', async () => {
      prisma.playlist.findUnique
        .mockResolvedValueOnce(makePlaylist({ name: 'Old Name', slug: 'old-name' }))
        .mockResolvedValueOnce(null)
      prisma.playlist.findFirst.mockResolvedValue(null)

      await expect(service.update('old-name', { name: 'wl' })).rejects.toThrow(ForbiddenException)
    })
  })

  describe('moveVideo', () => {
    function makeItem(overrides: Partial<Record<string, unknown>> = {}) {
      return {
        id: 5,
        playlistId: 1,
        videoId: 10,
        position: 2,
        addedAt: new Date('2024-01-02'),
        ...overrides,
      }
    }

    it('re-normalizes positions and moves video to first (index 0)', async () => {
      prisma.playlistItem.findFirst.mockResolvedValue(makeItem({ id: 5, position: 2 }))
      prisma.playlistItem.findMany.mockResolvedValue([{ id: 3 }, { id: 4 }, { id: 5 }])
      prisma.playlistItem.update.mockResolvedValue({})
      prisma.$transaction.mockImplementation((ops: unknown[]) => Promise.resolve(ops))

      await service.moveVideo('my-playlist', 10, 'first')

      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: { position: 0 },
      })
      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { position: 1 },
      })
      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: { position: 2 },
      })
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })

    it('re-normalizes positions and moves video to last (final index)', async () => {
      prisma.playlistItem.findFirst.mockResolvedValue(makeItem({ id: 5, position: 0 }))
      prisma.playlistItem.findMany.mockResolvedValue([{ id: 5 }, { id: 3 }, { id: 4 }])
      prisma.playlistItem.update.mockResolvedValue({})
      prisma.$transaction.mockImplementation((ops: unknown[]) => Promise.resolve(ops))

      await service.moveVideo('my-playlist', 10, 'last')

      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { position: 0 },
      })
      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: { position: 1 },
      })
      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: { position: 2 },
      })
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })

    it('calls $transaction with one update per item', async () => {
      prisma.playlistItem.findFirst.mockResolvedValue(makeItem({ id: 5, position: 2 }))
      prisma.playlistItem.findMany.mockResolvedValue([{ id: 3 }, { id: 4 }, { id: 5 }])
      prisma.playlistItem.update.mockResolvedValue({})
      prisma.$transaction.mockImplementation((ops: unknown[]) => Promise.resolve(ops))

      await service.moveVideo('my-playlist', 10, 'first')

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      const ops = prisma.$transaction.mock.calls[0][0] as unknown[]
      expect(ops).toHaveLength(4)
    })

    it('throws NotFoundException when playlist not found', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.moveVideo('nonexistent', 10, 'first')).rejects.toThrow(NotFoundException)
    })

    it('throws NotFoundException when item not found', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findUnique.mockResolvedValue(null)

      await expect(service.moveVideo('my-playlist', 999, 'first')).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('setThumbnail', () => {
    it('stores the custom thumbnail video id', async () => {
      prisma.playlistItem.findFirst.mockResolvedValue({ id: 5, playlistId: 1 })
      prisma.playlist.update.mockResolvedValue(makePlaylist())

      await service.setThumbnail('my-playlist', 10)

      expect(prisma.playlist.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { thumbnailVideoId: 10 },
      })
    })

    it('throws NotFoundException when playlist not found', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.setThumbnail('nonexistent', 10)).rejects.toThrow(NotFoundException)
    })

    it('throws NotFoundException when video is not in playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findUnique.mockResolvedValue(null)

      await expect(service.setThumbnail('my-playlist', 999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('resetThumbnail', () => {
    it('resets thumbnailVideoId to null', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist({ thumbnailVideoId: 10 }))
      prisma.playlist.update.mockResolvedValue(makePlaylist({ thumbnailVideoId: null }))

      await service.resetThumbnail('my-playlist')

      expect(prisma.playlist.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { thumbnailVideoId: null },
      })
    })

    it('throws NotFoundException when playlist not found', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.resetThumbnail('nonexistent')).rejects.toThrow(NotFoundException)
    })
  })

  describe('addExternalVideo', () => {
    const youtubeUrl = 'https://www.youtube.com/watch?v=abc12345678'
    const youtubeId = 'abc12345678'

    const mockMetadata = {
      title: 'External Video',
      description: 'A description',
      thumbnailUrl: 'https://i3.ytimg.com/vi/abc12345678/mqdefault.jpg',
      publishedAt: new Date('2024-03-01'),
      authorName: 'Test Author',
      channelYoutubeId: 'UCtest123',
      channelYoutubeUrl: 'https://www.youtube.com/channel/UCtest123',
      channelAvatarUrl: null,
    }

    it('should not create a channel when video is external and channel unknown', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(null)
      youtubeMetadata.fetchVideoMetadata.mockResolvedValue(mockMetadata)
      prisma.channel.findUnique.mockResolvedValue(null)
      prisma.video.create.mockResolvedValue(
        makeVideo({
          youtubeId,
          isHidden: true,
          channelId: null,
          channelName: 'Test Author',
          channel: null,
        }),
      )
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 1,
        playlistId: 1,
        videoId: 10,
        position: 0,
        addedAt: new Date('2024-01-02'),
      })

      const result = await service.addExternalVideo('my-playlist', youtubeUrl)

      expect(prisma.channel.findUnique).toHaveBeenCalledWith({ where: { youtubeId: 'UCtest123' } })
      expect(prisma.channel.create).not.toHaveBeenCalled()
      expect(prisma.video.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            youtubeId,
            channelId: null,
            channelName: 'Test Author',
            isHidden: true,
          }),
        }),
      )
      expect(result.playlistItem.position).toBe(0)
    })

    it('should reuse existing channel when external metadata matches it', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(null)
      youtubeMetadata.fetchVideoMetadata.mockResolvedValue(mockMetadata)
      prisma.channel.findUnique.mockResolvedValue({
        id: 5,
        name: 'Existing Author',
        youtubeId: 'UCtest123',
        avatarUrl: 'https://example.com/avatar.jpg',
      })
      prisma.video.create.mockResolvedValue(
        makeVideo({
          youtubeId,
          isHidden: true,
          channelId: 5,
          channelName: 'Test Author',
          channel: {
            name: 'Existing Author',
            youtubeId: 'UCtest123',
            avatarUrl: 'https://example.com/avatar.jpg',
          },
        }),
      )
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 1,
        playlistId: 1,
        videoId: 10,
        position: 0,
        addedAt: new Date('2024-01-02'),
      })

      await service.addExternalVideo('my-playlist', youtubeUrl)

      expect(prisma.channel.create).not.toHaveBeenCalled()
      expect(prisma.video.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            channelId: 5,
          }),
        }),
      )
    })

    it('should reuse existing video if already in DB', async () => {
      const existingVideo = makeVideo({ youtubeId })
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(existingVideo)
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: 2 } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 2,
        playlistId: 1,
        videoId: 10,
        position: 3,
        addedAt: new Date('2024-01-02'),
      })

      const result = await service.addExternalVideo('my-playlist', youtubeUrl)

      expect(youtubeMetadata.fetchVideoMetadata).not.toHaveBeenCalled()
      expect(prisma.video.create).not.toHaveBeenCalled()
      expect(result.playlistItem.position).toBe(3)
    })

    it('should throw ConflictException when video is already in this playlist', async () => {
      const existingVideo = makeVideo({ youtubeId })
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(existingVideo)
      prisma.playlistItem.findUnique.mockResolvedValue({ id: 1 })

      await expect(service.addExternalVideo('my-playlist', youtubeUrl)).rejects.toThrow(
        ConflictException,
      )
    })

    it('should throw NotFoundException when playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.addExternalVideo('nonexistent', youtubeUrl)).rejects.toThrow(
        NotFoundException,
      )
    })

    it('should throw ConflictException if P2002 race condition occurs on create', async () => {
      const existingVideo = makeVideo({ youtubeId })
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(existingVideo)
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })

      const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
        meta: {},
      })
      prisma.playlistItem.create.mockRejectedValue(prismaError)

      await expect(service.addExternalVideo('my-playlist', youtubeUrl)).rejects.toThrow(
        ConflictException,
      )
    })

    it('should throw BadRequestException when URL contains no valid YouTube video ID', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())

      await expect(
        service.addExternalVideo('my-playlist', 'https://example.com/not-a-video'),
      ).rejects.toThrow(BadRequestException)
      expect(youtubeMetadata.fetchVideoMetadata).not.toHaveBeenCalled()
    })
  })

  describe('findPlaylistsContainingVideo', () => {
    it('should return playlist slugs containing the video', async () => {
      prisma.playlistItem.findMany.mockResolvedValue([
        { playlist: { slug: 'my-playlist' } },
        { playlist: { slug: 'another-playlist' } },
      ])

      const result = await service.findPlaylistsContainingVideo(10)

      expect(result).toEqual(['my-playlist', 'another-playlist'])
      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith({
        where: { videoId: 10 },
        select: { playlist: { select: { slug: true } } },
      })
    })

    it('should return empty array when video is not in any playlist', async () => {
      prisma.playlistItem.findMany.mockResolvedValue([])

      const result = await service.findPlaylistsContainingVideo(999)

      expect(result).toEqual([])
      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith({
        where: { videoId: 999 },
        select: { playlist: { select: { slug: true } } },
      })
    })
  })

  describe('reorderVideos', () => {
    it('should reorder videos by updating positions in a transaction', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findMany.mockResolvedValue([
        { id: 1, videoId: 10 },
        { id: 2, videoId: 20 },
        { id: 3, videoId: 30 },
      ])
      prisma.$transaction.mockResolvedValue([])

      await service.reorderVideos('my-playlist', [30, 10, 20])

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { position: 0 },
      })
      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { position: 1 },
      })
      expect(prisma.playlistItem.update).toHaveBeenCalledWith({
        where: { id: 2 },
        data: { position: 2 },
      })
    })

    it('should throw NotFoundException when playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.reorderVideos('not-found', [10])).rejects.toThrow(NotFoundException)
    })

    it('should throw BadRequestException when videoIds count does not match', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findMany.mockResolvedValue([
        { id: 1, videoId: 10 },
        { id: 2, videoId: 20 },
      ])

      await expect(service.reorderVideos('my-playlist', [10])).rejects.toThrow(BadRequestException)
    })

    it('should throw BadRequestException when a videoId is not in the playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findMany.mockResolvedValue([
        { id: 1, videoId: 10 },
        { id: 2, videoId: 20 },
      ])

      await expect(service.reorderVideos('my-playlist', [10, 999])).rejects.toThrow(
        BadRequestException,
      )
    })

    it('should throw BadRequestException when videoIds contains duplicates', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findMany.mockResolvedValue([
        { id: 1, videoId: 10 },
        { id: 2, videoId: 20 },
      ])

      await expect(service.reorderVideos('my-playlist', [10, 10])).rejects.toThrow(
        BadRequestException,
      )
    })
  })

  describe('addExternalVideo (raw YouTube ID)', () => {
    it('should accept a raw 11-character video ID without URL parsing', async () => {
      const rawId = 'abc12345678'
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo({ youtubeId: rawId }))
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 1,
        playlistId: 1,
        videoId: 10,
        position: 0,
        addedAt: new Date('2024-01-02'),
      })

      const result = await service.addExternalVideo('my-playlist', rawId)

      expect(prisma.video.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { youtubeId: rawId } }),
      )
      expect(result.playlistItem.position).toBe(0)
    })
  })

  describe('resolveLikedVideoIds', () => {
    it('should return an empty set when videoIds is empty', async () => {
      const result = await service.resolveLikedVideoIds([])

      expect(result).toEqual(new Set())
      expect(prisma.playlist.findUnique).not.toHaveBeenCalled()
    })

    it('should return an empty set when the likes playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      const result = await service.resolveLikedVideoIds([1, 2])

      expect(result).toEqual(new Set())
      expect(prisma.playlistItem.findMany).not.toHaveBeenCalled()
    })

    it('should return the ids of videos present in the likes playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist({ id: 42 }))
      prisma.playlistItem.findMany.mockResolvedValue([{ videoId: 2 }, { videoId: 3 }])

      const result = await service.resolveLikedVideoIds([1, 2, 3])

      expect(result).toEqual(new Set([2, 3]))
      expect(prisma.playlistItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playlistId: 42, videoId: { in: [1, 2, 3] } },
        }),
      )
    })
  })
})
