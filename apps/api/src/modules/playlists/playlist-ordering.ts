import { Prisma } from '@prisma/client'
import type { PlaylistDetailQuery } from '@shared/schemas/playlist.schema'
import { compareTextInsensitive } from '@lib/text-sort'

export const comparePlaylistNames = compareTextInsensitive

export function buildPlaylistItemOrderBy(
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
