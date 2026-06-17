import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useMatch } from 'react-router-dom'
import { useChannelByYoutubeId } from '@/api/channels'
import { usePlaylist } from '@/api/playlists'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'

const APP_TITLE = 'RssTube'

export function usePageTitle() {
  const { t } = useTranslation()
  const location = useLocation()
  const channelMatch = useMatch('/channel/:id')
  const playlistMatch = useMatch('/playlists/:slug')
  const channelYoutubeId = channelMatch?.params.id ?? null
  const playlistSlug = playlistMatch?.params.slug ?? null
  const { data: channel } = useChannelByYoutubeId(channelYoutubeId)
  const { data: playlist } = usePlaylist(playlistSlug)
  const currentVideoTitle = usePlayerStore((s) => s.currentVideo?.title)
  const playerState = usePlayerStore((s) => s.playerState)

  const title = useMemo(() => {
    if (playerState === PLAYER_STATE.FULLSCREEN && currentVideoTitle) return currentVideoTitle
    if (channelMatch) return channel?.name ?? t('pageTitle.channel')
    if (playlistMatch) {
      return playlist ? getPlaylistDisplayName(playlist, t) : t('pageTitle.playlist')
    }
    if (location.pathname === '/') return t('pageTitle.home')
    if (location.pathname === '/subscriptions') return t('pageTitle.feed')
    if (location.pathname.startsWith('/settings')) return t('pageTitle.settings')
    if (location.pathname === '/markers') return t('pageTitle.markers')
    if (location.pathname === '/history') return t('pageTitle.history')
    if (location.pathname === '/statistics') return t('pageTitle.stats')
    if (location.pathname === '/playlists') return APP_TITLE
    return t('pageTitle.notFound')
  }, [
    channelMatch,
    channel?.name,
    currentVideoTitle,
    location.pathname,
    playerState,
    playlist,
    playlistMatch,
    t,
  ])

  useEffect(() => {
    document.title = `${title} - ${APP_TITLE}`
  }, [title])
}
