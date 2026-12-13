import { YOUTUBE_ID_REGEX } from '@shared/youtube-id'

export function extractYoutubeChannelId(input: string): string | null {
  const trimmed = input.trim()

  if (/^UC[\w-]+$/.test(trimmed)) {
    return trimmed
  }

  try {
    const url = new URL(trimmed)

    if (
      (url.hostname === 'www.youtube.com' || url.hostname === 'youtube.com') &&
      url.pathname === '/feeds/videos.xml'
    ) {
      const channelId = url.searchParams.get('channel_id')
      return channelId && /^UC[\w-]+$/.test(channelId) ? channelId : null
    }

    const channelMatch = url.pathname.match(/^\/channel\/(UC[\w-]+)\/?$/)
    if (channelMatch) {
      return channelMatch[1]
    }
  } catch {
    return null
  }

  return null
}

export function normalizeYoutubeChannelInput(input: string): string | null {
  const youtubeChannelId = extractYoutubeChannelId(input)
  if (youtubeChannelId) {
    return youtubeChannelId
  }

  const trimmed = input.trim()
  if (/^@[\w.-]+$/.test(trimmed)) {
    return trimmed
  }

  try {
    const url = new URL(trimmed)
    const isYoutubeHost = url.hostname === 'www.youtube.com' || url.hostname === 'youtube.com'
    if (isYoutubeHost && /^\/@[\w.-]+\/?$/.test(url.pathname)) {
      return `https://www.youtube.com${url.pathname.replace(/\/$/, '')}`
    }
  } catch {
    return null
  }

  return null
}

export type YoutubeLink =
  | { kind: 'video'; youtubeId: string; startSeconds: number | null }
  | { kind: 'channel'; youtubeChannelId: string }
  | { kind: 'channelUrl'; url: string }

const MAIN_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])
const NOCOOKIE_HOSTS = new Set(['youtube-nocookie.com', 'www.youtube-nocookie.com'])
const CHANNEL_TABS = new Set([
  'about',
  'channels',
  'community',
  'courses',
  'featured',
  'playlists',
  'podcasts',
  'posts',
  'releases',
  'search',
  'shorts',
  'store',
  'streams',
  'videos',
])
const EMBED_PLAYLIST_SEGMENTS = new Set(['videoseries', 'live_stream'])

function parseStartSeconds(value: string | null): number | null {
  if (!value) return null
  const units = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
  const seconds = /^\d+$/.test(value)
    ? Number(value)
    : units
      ? Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0)
      : 0
  return seconds > 0 ? seconds : null
}

function readStartSeconds(url: URL, isEmbed: boolean): number | null {
  const start = isEmbed ? url.searchParams.get('start') : null
  const time = url.searchParams.get('t') ?? new URLSearchParams(url.hash.slice(1)).get('t')
  return parseStartSeconds(start ?? time)
}

function toVideoLink(youtubeId: string | null, startSeconds: number | null): YoutubeLink | null {
  return youtubeId && YOUTUBE_ID_REGEX.test(youtubeId)
    ? { kind: 'video', youtubeId, startSeconds }
    : null
}

function toChannelLink(segments: string[]): YoutubeLink | null {
  const isHandle = segments[0].startsWith('@')
  const nameLength = isHandle ? 1 : 2
  const tab = segments[nameLength]
  if (segments.length > nameLength + 1 || (tab !== undefined && !CHANNEL_TABS.has(tab))) return null

  if (isHandle) {
    return /^@[\w.-]+$/.test(segments[0])
      ? { kind: 'channelUrl', url: `https://www.youtube.com/${segments[0]}` }
      : null
  }

  const [prefix, name] = segments
  if (!name) return null
  if (prefix === 'channel') {
    const youtubeChannelId = extractYoutubeChannelId(`https://www.youtube.com/channel/${name}`)
    return youtubeChannelId ? { kind: 'channel', youtubeChannelId } : null
  }
  return { kind: 'channelUrl', url: `https://www.youtube.com/${prefix}/${name}` }
}

export function parseYoutubeLink(input: string): YoutubeLink | null {
  if (!URL.canParse(input)) return null
  const url = new URL(input)
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.port !== '') return null

  const host = url.hostname
  const segments = url.pathname.replace(/^\/|\/$/g, '').split('/')
  const [first, second] = segments
  const isSinglePath = segments.length === 1
  const isPairPath = segments.length === 2

  if (host === 'youtu.be') {
    return isSinglePath ? toVideoLink(first, readStartSeconds(url, false)) : null
  }

  const isMainHost = MAIN_HOSTS.has(host)
  if ((isMainHost || host === 'music.youtube.com') && isSinglePath && first === 'watch') {
    return toVideoLink(url.searchParams.get('v'), readStartSeconds(url, false))
  }
  if ((isMainHost || NOCOOKIE_HOSTS.has(host)) && isPairPath && first === 'embed') {
    return EMBED_PLAYLIST_SEGMENTS.has(second)
      ? null
      : toVideoLink(second, readStartSeconds(url, true))
  }
  if (!isMainHost) return null

  if (isPairPath && first === 'shorts') return toVideoLink(second, null)
  if (isPairPath && first === 'live') return toVideoLink(second, readStartSeconds(url, false))
  if (first.startsWith('@') || first === 'channel' || first === 'c' || first === 'user') {
    return toChannelLink(segments)
  }
  return null
}
