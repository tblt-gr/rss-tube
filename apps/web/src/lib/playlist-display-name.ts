import type { TFunction } from 'i18next'
import type { PlaylistType } from '@shared/schemas/playlist.schema.js'

export function getPlaylistDisplayName(
  playlist: { type: PlaylistType; name: string },
  t: TFunction,
): string {
  if (playlist.type === 'WATCH_LATER') return t('playlist.watchLaterName')
  if (playlist.type === 'LIKES') return t('playlist.likesName')
  return playlist.name
}
