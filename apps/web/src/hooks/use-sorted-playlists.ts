import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaylists } from '@/api/playlists'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { compareTextInsensitive } from '@/lib/text-sort'

export function useSortedPlaylists() {
  const { t } = useTranslation()
  const query = usePlaylists()
  const playlists = useMemo(
    () =>
      [...(query.data ?? [])].sort((a, b) =>
        compareTextInsensitive(getPlaylistDisplayName(a, t), getPlaylistDisplayName(b, t)),
      ),
    [query.data, t],
  )
  return { ...query, playlists }
}
