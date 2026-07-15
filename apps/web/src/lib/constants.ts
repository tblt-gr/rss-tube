export { WATCH_LATER_NAME, WATCH_LATER_SLUG, LIKES_SLUG } from '@shared/constants.js'

export const AUTH_ROUTES = {
  login: '/login',
  logout: '/logout',
  setup: '/setup',
} as const

export const MAIN_NAV_PATHS = [
  '/',
  '/subscriptions',
  '/playlists',
  '/markers',
  '/history',
  '/statistics',
] as const
