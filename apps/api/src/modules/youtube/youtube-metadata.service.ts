import { Injectable, Logger, NotFoundException, type OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import axios from 'axios'
import { ErrorCode } from '@shared/errors'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'
import { BROWSER_USER_AGENT } from '@lib/http-constants'
import { describeHttpError } from '@lib/error-redaction'
import { CircuitBreaker } from '@common/resilience/circuit-breaker'
import { getHttpErrorStatus, isTransientHttpFailure } from '@common/resilience/http-failure'

const INT32_MAX = 2_147_483_647
const YOUTUBE_FAILURE_THRESHOLD = 3
const YOUTUBE_CIRCUIT_RESET_MS = 30_000

const CHANNEL_PAGE_HOSTS = new Set(['www.youtube.com', 'youtube.com'])
const CHANNEL_PAGE_PREFIXES = ['/@', '/channel/', '/c/', '/user/']

const TRUSTED_REDIRECT_HOSTS = new Set([
  ...CHANNEL_PAGE_HOSTS,
  'consent.youtube.com',
  'consent.google.com',
])

function isTrustedRedirectHost(hostname: string | undefined | null): boolean {
  return TRUSTED_REDIRECT_HOSTS.has((hostname ?? '').toLowerCase())
}

function toChannelPageUrl(url: string): string | null {
  if (!URL.canParse(url)) return null
  const { protocol, port, hostname, pathname } = new URL(url)
  if (protocol !== 'https:' || port !== '' || !CHANNEL_PAGE_HOSTS.has(hostname)) return null

  const prefix = CHANNEL_PAGE_PREFIXES.find((candidate) => pathname.startsWith(candidate))
  if (!prefix) return null
  const name = pathname.slice(prefix.length).replace(/\/$/, '')
  if (!name || name.includes('/')) return null

  try {
    return `https://www.youtube.com${prefix}${encodeURIComponent(decodeURIComponent(name))}`
  } catch {
    return null
  }
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
}

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => HTML_ENTITIES[entity])
}

function shouldCountDataApiFailure(error: unknown): boolean {
  const status = getHttpErrorStatus(error)
  return (
    status === 401 ||
    status === 403 ||
    (status === 400 && hasDataApiErrorReason(error, 'API_KEY_INVALID')) ||
    isTransientHttpFailure(error)
  )
}

function hasDataApiErrorReason(error: unknown, expectedReason: string): boolean {
  if (typeof error !== 'object' || error === null || !('response' in error)) return false
  const response = error.response
  if (typeof response !== 'object' || response === null || !('data' in response)) return false
  const data = response.data
  if (typeof data !== 'object' || data === null || !('error' in data)) return false
  const apiError = data.error
  if (typeof apiError !== 'object' || apiError === null) return false

  const reasonGroups = [
    'details' in apiError ? apiError.details : undefined,
    'errors' in apiError ? apiError.errors : undefined,
  ]

  return reasonGroups.some((entries) => {
    return (
      Array.isArray(entries) &&
      entries.some(
        (entry) =>
          typeof entry === 'object' &&
          entry !== null &&
          'reason' in entry &&
          entry.reason === expectedReason,
      )
    )
  })
}

@Injectable()
export class YoutubeMetadataService implements OnModuleInit {
  private readonly logger = new Logger(YoutubeMetadataService.name)
  private readonly videoDataApiCircuit = new CircuitBreaker({
    failureThreshold: YOUTUBE_FAILURE_THRESHOLD,
    resetTimeoutMs: YOUTUBE_CIRCUIT_RESET_MS,
    shouldCountFailure: shouldCountDataApiFailure,
  })
  private readonly channelAvatarDataApiCircuit = new CircuitBreaker({
    failureThreshold: YOUTUBE_FAILURE_THRESHOLD,
    resetTimeoutMs: YOUTUBE_CIRCUIT_RESET_MS,
    shouldCountFailure: shouldCountDataApiFailure,
  })
  private readonly oEmbedCircuit = new CircuitBreaker({
    failureThreshold: YOUTUBE_FAILURE_THRESHOLD,
    resetTimeoutMs: YOUTUBE_CIRCUIT_RESET_MS,
    shouldCountFailure: isTransientHttpFailure,
  })
  private readonly channelPageCircuit = new CircuitBreaker({
    failureThreshold: YOUTUBE_FAILURE_THRESHOLD,
    resetTimeoutMs: YOUTUBE_CIRCUIT_RESET_MS,
    shouldCountFailure: isTransientHttpFailure,
  })

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    if (this.configService.get<string>('GOOGLE_API_KEY')) {
      this.logger.warn(
        'GOOGLE_API_KEY is configured — restrict it in the Google Cloud console to the YouTube Data API v3, with an IP restriction on the server outbound address',
      )
    }
  }

  async fetchVideoMetadata(youtubeId: string): Promise<{
    title: string
    description: string | null
    thumbnailUrl: string
    publishedAt: Date
    authorName: string
    channelYoutubeId: string
    channelYoutubeUrl: string | null
    channelAvatarUrl: string | null
    duration: number | null
    viewCount: number | null
  }> {
    const apiKey = this.configService.get<string>('GOOGLE_API_KEY')
    if (apiKey) {
      try {
        const dataApiUrl = `https://www.googleapis.com/youtube/v3/videos?id=${youtubeId}&part=snippet,contentDetails,statistics&key=${apiKey}`
        const response = await this.videoDataApiCircuit.execute(() =>
          axios.get<{
            items: Array<{
              snippet: {
                title: string
                description: string
                channelId: string
                channelTitle: string
                publishedAt: string
                thumbnails: {
                  medium?: { url: string }
                  high?: { url: string }
                }
              }
              contentDetails?: { duration?: string }
              statistics?: { viewCount?: string }
            }>
          }>(dataApiUrl, { timeout: 10_000, maxRedirects: 0, responseType: 'json' }),
        )

        const item = response.data.items?.[0]
        if (!item) {
          throw new Error('No items returned from YouTube Data API')
        }

        const { snippet } = item
        const thumbnailUrl =
          snippet.thumbnails.medium?.url ??
          snippet.thumbnails.high?.url ??
          buildYoutubeThumbnailUrl(youtubeId)

        let channelAvatarUrl: string | null = null
        try {
          const channelsUrl = `https://www.googleapis.com/youtube/v3/channels?id=${snippet.channelId}&part=snippet&key=${apiKey}`
          const chRes = await this.channelAvatarDataApiCircuit.execute(() =>
            axios.get<{
              items: Array<{ snippet: { thumbnails: { default?: { url: string } } } }>
            }>(channelsUrl, { timeout: 8_000, maxRedirects: 0, responseType: 'json' }),
          )
          channelAvatarUrl = chRes.data.items?.[0]?.snippet?.thumbnails?.default?.url ?? null
        } catch (err) {
          this.logger.warn(
            `Failed to fetch channel avatar for ${snippet.channelId}: ${describeHttpError(err)}`,
          )
        }

        const rawViewCount = item.statistics?.viewCount
        const viewCount = rawViewCount != null ? Number(rawViewCount) : null

        return {
          title: snippet.title,
          description: snippet.description || null,
          thumbnailUrl,
          publishedAt: new Date(snippet.publishedAt),
          authorName: snippet.channelTitle,
          channelYoutubeId: snippet.channelId,
          channelYoutubeUrl: `https://www.youtube.com/channel/${snippet.channelId}`,
          channelAvatarUrl,
          duration: this.parseIso8601Duration(item.contentDetails?.duration),
          viewCount:
            viewCount != null && Number.isFinite(viewCount)
              ? Math.min(Math.trunc(viewCount), INT32_MAX)
              : null,
        }
      } catch (err) {
        this.logger.warn(
          `Failed to fetch YouTube Data API metadata for video ${youtubeId}: ${describeHttpError(err)}`,
        )
      }
    }

    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`
      const response = await this.oEmbedCircuit.execute(() =>
        axios.get<{
          title: string
          author_name: string
          author_url: string
        }>(oembedUrl, { timeout: 10_000, maxRedirects: 0 }),
      )

      let channelYoutubeId = ''
      let channelYoutubeUrl: string | null = null
      let channelAvatarUrl: string | null = null

      const channelMatch = response.data.author_url?.match(/\/channel\/(UC[\w-]+)/)
      if (channelMatch) {
        channelYoutubeId = channelMatch[1]
        channelYoutubeUrl = `https://www.youtube.com/channel/${channelYoutubeId}`
      } else if (response.data.author_url) {
        const meta = await this.resolveChannelMeta(response.data.author_url)
        if (meta.channelId) {
          channelYoutubeId = meta.channelId
          channelYoutubeUrl = `https://www.youtube.com/channel/${meta.channelId}`
        }
        channelAvatarUrl = meta.avatarUrl
      }

      return {
        title: response.data.title,
        description: null,
        thumbnailUrl: buildYoutubeThumbnailUrl(youtubeId),
        publishedAt: new Date(),
        authorName: response.data.author_name,
        channelYoutubeId,
        channelYoutubeUrl,
        channelAvatarUrl,
        duration: null,
        viewCount: null,
      }
    } catch (err) {
      this.logger.warn(
        `Failed to fetch oEmbed metadata for video ${youtubeId}: ${describeHttpError(err)}`,
      )
    }

    throw new NotFoundException({ code: ErrorCode.YOUTUBE_VIDEO_NOT_FOUND })
  }

  private parseIso8601Duration(value: string | undefined): number | null {
    if (!value) return null
    const match = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/)
    if (!match) return null
    const days = Number(match[1] ?? 0)
    const hours = Number(match[2] ?? 0)
    const minutes = Number(match[3] ?? 0)
    const seconds = Number(match[4] ?? 0)
    const total = days * 86400 + hours * 3600 + minutes * 60 + seconds
    return total > 0 ? total : null
  }

  async resolveChannelMeta(channelPageUrl: string): Promise<{
    channelId: string | null
    avatarUrl: string | null
    bannerUrl: string | null
    name: string | null
  }> {
    const pageUrl = toChannelPageUrl(channelPageUrl)
    if (pageUrl === null) {
      return { channelId: null, avatarUrl: null, bannerUrl: null, name: null }
    }

    try {
      const response = await this.channelPageCircuit.execute(() =>
        axios.get<string>(pageUrl, {
          timeout: 10_000,
          maxRedirects: 3,
          beforeRedirect: (options) => {
            if (!isTrustedRedirectHost(options.hostname)) {
              throw new Error(`Blocked redirect to untrusted host: ${options.hostname}`)
            }
          },
          headers: {
            'User-Agent': BROWSER_USER_AGENT,
            Accept: 'text/html',
          },
        }),
      )
      const html = response.data
      const canonicalMatch = html.match(
        /<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]+)"/,
      )
      const channelId = canonicalMatch?.[1] ?? null
      const avatarMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/)
      const rawAvatarUrl = avatarMatch?.[1] ?? null
      const avatarUrl = rawAvatarUrl?.startsWith('https://') ? rawAvatarUrl : null
      const bannerUrl = this.extractBannerUrl(html)
      const titleMatch = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/)
      const name = channelId && titleMatch ? decodeHtmlEntities(titleMatch[1]) : null
      return { channelId, avatarUrl, bannerUrl, name }
    } catch {
      return { channelId: null, avatarUrl: null, bannerUrl: null, name: null }
    }
  }

  private extractBannerUrl(html: string): string | null {
    const sourceRegex = /"url":"(https?:\/\/[^"]+?)"\s*,\s*"width":(\d+)\s*,\s*"height":(\d+)/g
    const candidates: Array<{ url: string; width: number }> = []
    for (const match of html.matchAll(sourceRegex)) {
      const url = match[1].replace(/\\\//g, '/').replace(/\\u0026/g, '&')
      const width = Number(match[2])
      const height = Number(match[3])
      if (
        Number.isFinite(width) &&
        Number.isFinite(height) &&
        url.startsWith('https://') &&
        url.includes('googleusercontent.com') &&
        (url.includes('fcrop64') || (width >= 1060 && width >= height * 3))
      ) {
        candidates.push({ url, width })
      }
    }
    if (candidates.length === 0) return null
    const best = candidates.reduce((a, b) => (b.width > a.width ? b : a))
    return best.url
  }
}
