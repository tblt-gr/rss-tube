import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useMatch } from 'react-router-dom'
import { generateSlug } from '@shared/slug'
import { useCategories } from '@/api/categories'
import { useChannelByYoutubeId } from '@/api/channels'
import { usePlaylist } from '@/api/playlists'
import { AUTH_ROUTES } from '@/lib/constants'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { useAuthStore } from '@/stores/auth-store'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'

const APP_TITLE = 'RssTube'

export function usePageTitle() {
  const { t } = useTranslation()
  const location = useLocation()
  const channelMatch = useMatch('/channel/:id')
  const playlistMatch = useMatch('/playlists/:slug')
  const categoryMatch = useMatch('/subscriptions/:categorySlug')
  const channelYoutubeId = channelMatch?.params.id ?? null
  const playlistSlug = playlistMatch?.params.slug ?? null
  const categorySlug = categoryMatch?.params.categorySlug ?? null
  const { data: channel } = useChannelByYoutubeId(channelYoutubeId)
  const { data: playlist } = usePlaylist(playlistSlug)
  const { data: categories = [] } = useCategories()
  const category = useMemo(
    () => categories.find((c) => generateSlug(c.name) === categorySlug) ?? null,
    [categories, categorySlug],
  )
  const currentVideoTitle = usePlayerStore((s) => s.currentVideo?.title)
  const playerState = usePlayerStore((s) => s.playerState)
  const authEnabled = useAuthStore((s) => s.authEnabled)

  const title = useMemo(() => {
    if (playerState === PLAYER_STATE.FULLSCREEN && currentVideoTitle) return currentVideoTitle
    if (channelMatch) return channel?.name ?? t('pageTitle.channel')
    if (playlistMatch) {
      return playlist ? getPlaylistDisplayName(playlist, t) : t('pageTitle.playlist')
    }
    if (categoryMatch) return category?.name ?? t('pageTitle.feed')
    if (location.pathname === '/') return t('pageTitle.home')
    if (authEnabled) {
      if (location.pathname === AUTH_ROUTES.login) return t('pageTitle.login')
      if (location.pathname === AUTH_ROUTES.logout) return t('pageTitle.logout')
      if (location.pathname === AUTH_ROUTES.setup) return t('pageTitle.setup')
    }
    if (location.pathname === '/subscriptions') return t('pageTitle.feed')
    if (location.pathname.startsWith('/settings')) return t('pageTitle.settings')
    if (location.pathname === '/markers') return t('pageTitle.markers')
    if (location.pathname === '/history') return t('pageTitle.history')
    if (location.pathname === '/statistics') return t('pageTitle.stats')
    if (location.pathname === '/playlists') return APP_TITLE
    return t('pageTitle.notFound')
  }, [
    authEnabled,
    category?.name,
    categoryMatch,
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
