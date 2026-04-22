import { Injectable, Logger, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import axios from 'axios'
import { RssService } from '../feed/rss.service.js'
import { ErrorCode } from '@shared/errors'

@Injectable()
export class YoutubeMetadataService {
  private readonly logger = new Logger(YoutubeMetadataService.name)

  constructor(
    private readonly configService: ConfigService,
    private readonly rssService: RssService,
  ) {}

  async fetchVideoMetadata(youtubeId: string): Promise<{
    title: string
    description: string | null
    thumbnailUrl: string
    publishedAt: Date
    authorName: string
    channelYoutubeId: string
    channelYoutubeUrl: string | null
    channelAvatarUrl: string | null
  }> {
    const apiKey = this.configService.get<string>('GOOGLE_API_KEY')
    if (apiKey) {
      try {
        const dataApiUrl = `https://www.googleapis.com/youtube/v3/videos?id=${youtubeId}&part=snippet&key=${apiKey}`
        const response = await axios.get<{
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
          }>
        }>(dataApiUrl, { timeout: 10_000, maxRedirects: 0, responseType: 'json' })

        const item = response.data.items?.[0]
        if (!item) {
          throw new Error('No items returned from YouTube Data API')
        }

        const { snippet } = item
        const thumbnailUrl =
          snippet.thumbnails.medium?.url ??
          snippet.thumbnails.high?.url ??
          `https://i3.ytimg.com/vi/${youtubeId}/mqdefault.jpg`

        let channelAvatarUrl: string | null = null
        try {
          const channelsUrl = `https://www.googleapis.com/youtube/v3/channels?id=${snippet.channelId}&part=snippet&key=${apiKey}`
          const chRes = await axios.get<{
            items: Array<{ snippet: { thumbnails: { default?: { url: string } } } }>
          }>(channelsUrl, { timeout: 8_000, maxRedirects: 0, responseType: 'json' })
          channelAvatarUrl = chRes.data.items?.[0]?.snippet?.thumbnails?.default?.url ?? null
        } catch (err) {
          this.logger.warn(`Failed to fetch channel avatar for ${snippet.channelId}: ${err}`)
        }

        return {
          title: snippet.title,
          description: snippet.description || null,
          thumbnailUrl,
          publishedAt: new Date(snippet.publishedAt),
          authorName: snippet.channelTitle,
          channelYoutubeId: snippet.channelId,
          channelYoutubeUrl: `https://www.youtube.com/channel/${snippet.channelId}`,
          channelAvatarUrl,
        }
      } catch (err) {
        this.logger.warn(`Failed to fetch YouTube Data API metadata for video ${youtubeId}: ${err}`)
      }
    }

    try {
      const rssUrl = `https://www.youtube.com/feeds/videos.xml?video_id=${youtubeId}`
      const entries = await this.rssService.fetchChannelVideos(rssUrl)
      const entry = entries[0]

      if (entry) {
        let channelAvatarUrl: string | null = null
        if (entry.channelYoutubeId) {
          const meta = await this.resolveChannelMeta(
            `https://www.youtube.com/channel/${entry.channelYoutubeId}`,
          )
          channelAvatarUrl = meta.avatarUrl
        }

        return {
          title: entry.title,
          description: entry.description,
          thumbnailUrl: `https://i3.ytimg.com/vi/${youtubeId}/mqdefault.jpg`,
          publishedAt: entry.publishedAt,
          authorName: entry.authorName,
          channelYoutubeId: entry.channelYoutubeId,
          channelYoutubeUrl: entry.channelYoutubeId
            ? `https://www.youtube.com/channel/${entry.channelYoutubeId}`
            : null,
          channelAvatarUrl,
        }
      }
    } catch (err) {
      this.logger.warn(`Failed to fetch RSS metadata for video ${youtubeId}: ${err}`)
    }

    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`
      const response = await axios.get<{
        title: string
        author_name: string
        author_url: string
      }>(oembedUrl, { timeout: 10_000, maxRedirects: 0 })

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
        thumbnailUrl: `https://i3.ytimg.com/vi/${youtubeId}/mqdefault.jpg`,
        publishedAt: new Date(),
        authorName: response.data.author_name,
        channelYoutubeId,
        channelYoutubeUrl,
        channelAvatarUrl,
      }
    } catch (err) {
      this.logger.warn(`Failed to fetch oEmbed metadata for video ${youtubeId}: ${err}`)
    }

    throw new NotFoundException({ code: ErrorCode.YOUTUBE_VIDEO_NOT_FOUND })
  }

  async resolveChannelMeta(
    channelPageUrl: string,
  ): Promise<{ channelId: string | null; avatarUrl: string | null }> {
    if (!channelPageUrl.startsWith('https://www.youtube.com/')) {
      return { channelId: null, avatarUrl: null }
    }

    try {
      const response = await axios.get<string>(channelPageUrl, {
        timeout: 10_000,
        maxRedirects: 3,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html',
        },
      })
      const html = response.data
      const canonicalMatch = html.match(
        /<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]+)"/,
      )
      const channelId = canonicalMatch?.[1] ?? null
      const avatarMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/)
      const rawAvatarUrl = avatarMatch?.[1] ?? null
      const avatarUrl = rawAvatarUrl?.startsWith('https://') ? rawAvatarUrl : null
      return { channelId, avatarUrl }
    } catch {
      return { channelId: null, avatarUrl: null }
    }
  }
}
