import { Prisma } from '@prisma/client'
import type { PlaylistDetailQuery } from '@shared/schemas/playlist.schema'

function normalizePlaylistName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr-FR')
}

export function comparePlaylistNames(a: string, b: string): number {
  const normalizedA = normalizePlaylistName(a)
  const normalizedB = normalizePlaylistName(b)
  if (normalizedA < normalizedB) return -1
  if (normalizedA > normalizedB) return 1
  return 0
}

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
