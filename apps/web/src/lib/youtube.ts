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
