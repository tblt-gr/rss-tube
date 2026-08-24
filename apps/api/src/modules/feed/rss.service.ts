import { Injectable, Logger } from '@nestjs/common'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'
import axios, { AxiosError } from 'axios'
import { XMLParser } from 'fast-xml-parser'
import { z } from 'zod'
import { BROWSER_USER_AGENT } from '@lib/http-constants'
import { CircuitBreaker, CircuitOpenError } from '@common/resilience/circuit-breaker'

const YOUTUBE_FAILURE_THRESHOLD = 3
const YOUTUBE_CIRCUIT_RESET_MS = 30_000

const RssEntrySchema = z.object({
  'yt:videoId': z.string().min(1),
  title: z.string().min(1),
  published: z.string().datetime({ offset: true }),
  'yt:channelId': z.string().min(1),
})

export interface RssVideoEntry {
  youtubeId: string
  title: string
  description: string | null
  thumbnailUrl: string
  publishedAt: Date
  authorName: string
  channelYoutubeId: string
  viewCount: number | null
  isShort: boolean
}

type RssLink = Record<string, unknown>

function getAlternateHref(link: unknown): string | null {
  const links = Array.isArray(link) ? link : link ? [link] : []
  const alternate = links.find(
    (item): item is RssLink =>
      typeof item === 'object' &&
      item !== null &&
      (item as RssLink)['@_rel'] === 'alternate' &&
      typeof (item as RssLink)['@_href'] === 'string',
  )
  return alternate ? (alternate['@_href'] as string) : null
}

function isYoutubeShortUrl(href: string | null): boolean {
  if (!href) return false
  try {
    const url = new URL(href)
    return (
      (url.hostname === 'www.youtube.com' || url.hostname === 'youtube.com') &&
      url.pathname.startsWith('/shorts/')
    )
  } catch {
    return false
  }
}

@Injectable()
export class RssService {
  private readonly logger = new Logger(RssService.name)
  private readonly youtubeCircuit = new CircuitBreaker({
    failureThreshold: YOUTUBE_FAILURE_THRESHOLD,
    resetTimeoutMs: YOUTUBE_CIRCUIT_RESET_MS,
  })
  private readonly parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  })

  async fetchChannelVideos(rssUrl: string): Promise<RssVideoEntry[]> {
    let response
    try {
      response = await this.youtubeCircuit.execute(async () => {
        try {
          return await axios.get<string>(rssUrl, {
            timeout: 15_000,
            maxContentLength: 5 * 1024 * 1024,
            maxBodyLength: 5 * 1024 * 1024,
            headers: {
              'User-Agent': BROWSER_USER_AGENT,
              Accept: 'application/xml, text/xml, */*',
            },
          })
        } catch (err) {
          if (err instanceof AxiosError && err.response?.status === 404) {
            this.logger.warn(`RSS feed not found: ${rssUrl}`)
            return null
          }
          throw err
        }
      })
    } catch (err) {
      if (err instanceof CircuitOpenError) {
        this.logger.warn(`Skipping RSS feed while YouTube circuit is open: ${rssUrl}`)
        return []
      }
      throw err
    }

    if (!response) return []

    const parsed = this.parser.parse(response.data)
    const feed = parsed?.feed
    if (!feed) {
      return []
    }

    const rawEntries = feed.entry
    if (!rawEntries) {
      return []
    }

    const entries = Array.isArray(rawEntries) ? rawEntries : [rawEntries]

    return entries.flatMap((entry) => {
      const result = RssEntrySchema.safeParse(entry)
      if (!result.success) {
        this.logger.warn(`Skipping invalid RSS entry: ${result.error.message}`)
        return []
      }
      return [this.mapEntry(result.data, entry)]
    })
  }

  private mapEntry(
    validated: z.infer<typeof RssEntrySchema>,
    raw: Record<string, unknown>,
  ): RssVideoEntry {
    const youtubeId = validated['yt:videoId']
    const title = validated.title
    const published = validated.published
    const channelYoutubeId = validated['yt:channelId']
    const authorObj = raw['author'] as Record<string, unknown> | undefined
    const authorName = (authorObj?.name as string) ?? ''

    const mediaGroup = raw['media:group'] as Record<string, unknown> | undefined
    const description = (mediaGroup?.['media:description'] as string) || null
    const thumbnailUrl = buildYoutubeThumbnailUrl(youtubeId)

    const mediaCommunity = mediaGroup?.['media:community'] as Record<string, unknown> | undefined
    const mediaStatistics = mediaCommunity?.['media:statistics'] as
      | Record<string, unknown>
      | undefined
    const parsed = mediaStatistics ? parseInt(mediaStatistics['@_views'] as string, 10) : NaN
    const viewCount = Number.isNaN(parsed) || parsed < 0 ? null : parsed
    const alternateHref = getAlternateHref(raw.link)
    const isShort = isYoutubeShortUrl(alternateHref)

    return {
      youtubeId,
      title,
      description: description || null,
      thumbnailUrl,
      publishedAt: new Date(published),
      authorName,
      channelYoutubeId,
      viewCount,
      isShort,
    }
  }
}
