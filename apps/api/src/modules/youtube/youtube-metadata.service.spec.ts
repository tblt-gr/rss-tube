import { afterEach, beforeEach, describe, expect, it, type MockedFunction, vi } from 'vitest'
import type { ConfigService } from '@nestjs/config'
import { Logger } from '@nestjs/common'
import axios from 'axios'
import { YoutubeMetadataService } from '@modules/youtube/youtube-metadata.service'

vi.mock('axios')
const mockedAxiosGet = axios.get as MockedFunction<typeof axios.get>

const CHANNEL_URL = 'https://www.youtube.com/channel/UC123'

const HEAD = `<!DOCTYPE html><html><head>
<link rel="canonical" href="https://www.youtube.com/channel/UC123">
<meta property="og:image" content="https://yt3.ggpht.com/avatar=s900-c-k-c0x00ffffff-no-rj">
</head><body><script>var ytInitialData = `

const AVATAR_THUMBS =
  '"avatar":{"thumbnails":[' +
  '{"url":"https://yt3.ggpht.com/avatar=s48-c-k-c0x00ffffff-no-rj","width":48,"height":48},' +
  '{"url":"https://yt3.ggpht.com/avatar=s176-c-k-c0x00ffffff-no-rj","width":176,"height":176},' +
  '{"url":"https://yt3.ggpht.com/avatar=s900-c-k-c0x00ffffff-no-rj","width":900,"height":900}]}'

const OLD_LAYOUT_BANNER =
  '"banner":{"thumbnails":[' +
  '{"url":"https://yt3.googleusercontent.com/bnr=w1060-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj","width":1060,"height":175},' +
  '{"url":"https://yt3.googleusercontent.com/bnr=w2560-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj","width":2560,"height":424}]}'

const NEW_LAYOUT_BANNER =
  '"imageBannerViewModel":{"image":{"sources":[' +
  '{"url":"https://yt3.googleusercontent.com/bnr=w1707-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj","width":1707,"height":283},' +
  '{"url":"https://yt3.googleusercontent.com/bnr=w2560-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj","width":2560,"height":424}]}'

function makePage(...blocks: string[]): string {
  return `${HEAD}{${[AVATAR_THUMBS, ...blocks].join(',')}};</script></body></html>`
}

describe('YoutubeMetadataService.resolveChannelMeta', () => {
  let service: YoutubeMetadataService

  beforeEach(() => {
    vi.resetAllMocks()
    const configService = { get: vi.fn().mockReturnValue(undefined) }
    service = new YoutubeMetadataService(configService as unknown as ConfigService)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('extracts the widest banner from the old c4TabbedHeader layout', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: makePage(OLD_LAYOUT_BANNER) })

    const result = await service.resolveChannelMeta(CHANNEL_URL)

    expect(result.channelId).toBe('UC123')
    expect(result.avatarUrl).toBe('https://yt3.ggpht.com/avatar=s900-c-k-c0x00ffffff-no-rj')
    expect(result.bannerUrl).toBe(
      'https://yt3.googleusercontent.com/bnr=w2560-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj',
    )
  })

  it('extracts the channel name from og:title and decodes its entities', async () => {
    const page = makePage().replace(
      '<meta property="og:image"',
      '<meta property="og:title" content="Tom &amp; Jerry&#39;s &quot;show&quot; &amp;lt;">\n<meta property="og:image"',
    )
    mockedAxiosGet.mockResolvedValueOnce({ data: page })

    const result = await service.resolveChannelMeta(CHANNEL_URL)

    expect(result.name).toBe('Tom & Jerry\'s "show" &lt;')
  })

  it('returns a null name without og:title', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: makePage() })

    await expect(service.resolveChannelMeta(CHANNEL_URL)).resolves.toMatchObject({ name: null })
  })

  it('ignores the og:title of a page that is not a channel', async () => {
    mockedAxiosGet.mockResolvedValueOnce({
      data: '<meta property="og:title" content="Before you continue">',
    })

    await expect(service.resolveChannelMeta(CHANNEL_URL)).resolves.toMatchObject({ name: null })
  })

  it('extracts the banner from the new imageBannerViewModel layout', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: makePage(NEW_LAYOUT_BANNER) })

    const result = await service.resolveChannelMeta(CHANNEL_URL)

    expect(result.bannerUrl).toBe(
      'https://yt3.googleusercontent.com/bnr=w2560-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj',
    )
  })

  it('returns null banner when the channel page only has an avatar', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: makePage() })

    const result = await service.resolveChannelMeta(CHANNEL_URL)

    expect(result.avatarUrl).toBe('https://yt3.ggpht.com/avatar=s900-c-k-c0x00ffffff-no-rj')
    expect(result.bannerUrl).toBeNull()
  })

  it('ignores wide video thumbnails that are not banners', async () => {
    const videoThumb =
      '"thumbnail":{"thumbnails":[{"url":"https://i.ytimg.com/vi/abc/maxres.jpg","width":1280,"height":720}]}'
    mockedAxiosGet.mockResolvedValueOnce({ data: makePage(videoThumb) })

    const result = await service.resolveChannelMeta(CHANNEL_URL)

    expect(result.bannerUrl).toBeNull()
  })

  it('returns null fields when the page does not match the expected origin', async () => {
    const result = await service.resolveChannelMeta('https://example.com/channel/UC123')

    expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null, name: null })
    expect(mockedAxiosGet).not.toHaveBeenCalled()
  })

  it('rejects non-https, ported and malformed channel URLs without any request', async () => {
    const urls = [
      'http://www.youtube.com/channel/UC123',
      'https://www.youtube.com:8443/channel/UC123',
      'https://www.youtube.com@evil.example.com/channel/UC123',
      'not a url',
      '//www.youtube.com',
    ]
    for (const url of urls) {
      const result = await service.resolveChannelMeta(url)
      expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null, name: null })
    }
    expect(mockedAxiosGet).not.toHaveBeenCalled()
  })

  it('rebuilds the channel page URL on www.youtube.com from its prefix and encoded name', async () => {
    mockedAxiosGet.mockResolvedValue({ data: makePage() })

    await service.resolveChannelMeta('https://youtube.com/@handle?view=1#about')
    await service.resolveChannelMeta('https://user:secret@www.youtube.com/channel/UC_a-1/')
    await service.resolveChannelMeta('https://www.youtube.com/c/Caf%C3%A9')
    await service.resolveChannelMeta('https://www.youtube.com/user/a%2Fb')

    expect(mockedAxiosGet.mock.calls.map(([url]) => url)).toEqual([
      'https://www.youtube.com/@handle',
      'https://www.youtube.com/channel/UC_a-1',
      'https://www.youtube.com/c/Caf%C3%A9',
      'https://www.youtube.com/user/a%2Fb',
    ])
  })

  it('rejects paths that are not a channel page without any request', async () => {
    for (const path of [
      '',
      'watch?v=abc',
      '@',
      'channel/',
      '@handle/videos',
      '/evil.example.com',
      '@%E0%A4%A',
    ]) {
      const result = await service.resolveChannelMeta(`https://www.youtube.com/${path}`)
      expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null, name: null })
    }
    expect(mockedAxiosGet).not.toHaveBeenCalled()
  })

  it('rejects redirect-only hosts as entry URLs', async () => {
    for (const url of [
      'https://consent.youtube.com/channel/UC123',
      'https://consent.google.com/channel/UC123',
    ]) {
      const result = await service.resolveChannelMeta(url)
      expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null, name: null })
    }
    expect(mockedAxiosGet).not.toHaveBeenCalled()
  })

  it('returns null fields when the request fails', async () => {
    mockedAxiosGet.mockRejectedValueOnce(new Error('network'))

    const result = await service.resolveChannelMeta(CHANNEL_URL)

    expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null, name: null })
  })

  it('does not open the circuit for not-found channel pages', async () => {
    const notFound = Object.assign(new Error('not found'), { response: { status: 404 } })
    mockedAxiosGet
      .mockRejectedValueOnce(notFound)
      .mockRejectedValueOnce(notFound)
      .mockRejectedValueOnce(notFound)
      .mockResolvedValueOnce({ data: makePage() })

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(service.resolveChannelMeta(CHANNEL_URL)).resolves.toEqual({
        channelId: null,
        avatarUrl: null,
        bannerUrl: null,
        name: null,
      })
    }

    await expect(service.resolveChannelMeta(CHANNEL_URL)).resolves.toMatchObject({
      channelId: 'UC123',
    })
    expect(mockedAxiosGet).toHaveBeenCalledTimes(4)
  })

  it('opens the circuit after consecutive failures and closes it after a successful probe', async () => {
    vi.useFakeTimers()
    service = new YoutubeMetadataService({
      get: vi.fn().mockReturnValue(undefined),
    } as unknown as ConfigService)
    mockedAxiosGet.mockRejectedValue(new Error('YouTube unavailable'))

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(service.resolveChannelMeta(CHANNEL_URL)).resolves.toEqual({
        channelId: null,
        avatarUrl: null,
        bannerUrl: null,
        name: null,
      })
    }

    await service.resolveChannelMeta(CHANNEL_URL)
    expect(mockedAxiosGet).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(30_000)
    mockedAxiosGet
      .mockResolvedValueOnce({ data: makePage() })
      .mockResolvedValueOnce({ data: makePage() })

    await expect(service.resolveChannelMeta(CHANNEL_URL)).resolves.toMatchObject({
      channelId: 'UC123',
    })
    await expect(service.resolveChannelMeta(CHANNEL_URL)).resolves.toMatchObject({
      channelId: 'UC123',
    })
    expect(mockedAxiosGet).toHaveBeenCalledTimes(5)
  })

  it('keeps up to 3 redirects and guards them with a host allowlist', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: makePage() })

    await service.resolveChannelMeta(CHANNEL_URL)

    const config = mockedAxiosGet.mock.calls[0][1] as {
      maxRedirects: number
      beforeRedirect: (options: { hostname?: string }) => void
    }
    expect(config.maxRedirects).toBe(3)
    expect(typeof config.beforeRedirect).toBe('function')

    expect(() => config.beforeRedirect({ hostname: 'consent.youtube.com' })).not.toThrow()
    expect(() => config.beforeRedirect({ hostname: 'consent.google.com' })).not.toThrow()
    expect(() => config.beforeRedirect({ hostname: 'www.youtube.com' })).not.toThrow()
  })

  it('blocks a redirect to a host outside the allowlist', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: makePage() })

    await service.resolveChannelMeta(CHANNEL_URL)

    const config = mockedAxiosGet.mock.calls[0][1] as {
      beforeRedirect: (options: { hostname?: string }) => void
    }
    expect(() => config.beforeRedirect({ hostname: 'evil.example.com' })).toThrow(/untrusted host/)
    expect(() => config.beforeRedirect({ hostname: undefined })).toThrow(/untrusted host/)
  })
})

describe('YoutubeMetadataService.fetchVideoMetadata logging', () => {
  const API_KEY = 'AIzaSyTOPSECRET'
  let service: YoutubeMetadataService
  let warn: MockedFunction<Logger['warn']>

  function axiosFailure(url: string, status?: number, data?: unknown) {
    return Object.assign(new Error(`Request failed on ${url}`), {
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      config: { url },
      response: status != null ? { status, data } : undefined,
    })
  }

  beforeEach(() => {
    vi.resetAllMocks()
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {}) as MockedFunction<
      Logger['warn']
    >
    const configService = {
      get: vi.fn((key: string) => (key === 'GOOGLE_API_KEY' ? API_KEY : undefined)),
    }
    service = new YoutubeMetadataService(configService as unknown as ConfigService)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function loggedMessages(): string[] {
    return warn.mock.calls.map((call) => String(call[0]))
  }

  it('reminds the operator to restrict the key when one is configured', () => {
    service.onModuleInit()

    expect(loggedMessages()).toEqual([
      'GOOGLE_API_KEY is configured — restrict it in the Google Cloud console to the YouTube Data API v3, with an IP restriction on the server outbound address',
    ])
  })

  it('stays silent at startup when no key is configured', () => {
    const withoutKey = new YoutubeMetadataService({
      get: vi.fn().mockReturnValue(undefined),
    } as unknown as ConfigService)

    withoutKey.onModuleInit()

    expect(loggedMessages()).toEqual([])
  })

  it('never logs the API key or the request URL when the Data API call fails', async () => {
    mockedAxiosGet
      .mockRejectedValueOnce(
        axiosFailure(`https://www.googleapis.com/youtube/v3/videos?id=vid1&key=${API_KEY}`, 403),
      )
      .mockRejectedValueOnce(new Error('oembed down'))

    await expect(service.fetchVideoMetadata('vid1')).rejects.toThrow()

    const messages = loggedMessages()
    expect(messages).toHaveLength(2)
    expect(messages[0]).toBe(
      'Failed to fetch YouTube Data API metadata for video vid1: AxiosError code=ERR_BAD_REQUEST status=403: Request failed on https://www.googleapis.com/youtube/v3/videos?[REDACTED]',
    )
    for (const message of messages) {
      expect(message).not.toContain(API_KEY)
      expect(message).not.toContain('key=')
    }
  })

  it('keeps the Data API circuit open when the oEmbed fallback succeeds', async () => {
    const oEmbedResponse = {
      data: {
        title: 'Fallback title',
        author_name: 'Fallback channel',
        author_url: 'https://www.youtube.com/channel/UC123',
      },
    }

    mockedAxiosGet
      .mockRejectedValueOnce(axiosFailure('https://www.googleapis.com/youtube/v3/videos', 403))
      .mockResolvedValueOnce(oEmbedResponse)
      .mockRejectedValueOnce(axiosFailure('https://www.googleapis.com/youtube/v3/videos', 403))
      .mockResolvedValueOnce(oEmbedResponse)
      .mockRejectedValueOnce(axiosFailure('https://www.googleapis.com/youtube/v3/videos', 403))
      .mockResolvedValueOnce(oEmbedResponse)
      .mockResolvedValueOnce(oEmbedResponse)

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(service.fetchVideoMetadata(`vid${attempt}`)).resolves.toMatchObject({
        title: 'Fallback title',
      })
    }

    const urls = mockedAxiosGet.mock.calls.map(([url]) => String(url))
    expect(urls.filter((url) => url.includes('googleapis.com/youtube/v3/videos'))).toHaveLength(3)
    expect(urls.filter((url) => url.includes('youtube.com/oembed'))).toHaveLength(4)
  })

  it('counts API_KEY_INVALID responses toward the Data API circuit threshold', async () => {
    const oEmbedResponse = {
      data: {
        title: 'Fallback title',
        author_name: 'Fallback channel',
        author_url: 'https://www.youtube.com/channel/UC123',
      },
    }
    const invalidKeyResponse = {
      error: {
        details: [{ reason: 'API_KEY_INVALID' }],
      },
    }

    mockedAxiosGet
      .mockRejectedValueOnce(
        axiosFailure('https://www.googleapis.com/youtube/v3/videos', 400, invalidKeyResponse),
      )
      .mockResolvedValueOnce(oEmbedResponse)
      .mockRejectedValueOnce(
        axiosFailure('https://www.googleapis.com/youtube/v3/videos', 400, invalidKeyResponse),
      )
      .mockResolvedValueOnce(oEmbedResponse)
      .mockRejectedValueOnce(
        axiosFailure('https://www.googleapis.com/youtube/v3/videos', 400, invalidKeyResponse),
      )
      .mockResolvedValueOnce(oEmbedResponse)
      .mockResolvedValueOnce(oEmbedResponse)

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(service.fetchVideoMetadata(`vid${attempt}`)).resolves.toMatchObject({
        title: 'Fallback title',
      })
    }

    const urls = mockedAxiosGet.mock.calls.map(([url]) => String(url))
    expect(urls.filter((url) => url.includes('googleapis.com/youtube/v3/videos'))).toHaveLength(3)
    expect(urls.filter((url) => url.includes('youtube.com/oembed'))).toHaveLength(4)
  })

  it('isolates repeated channel avatar failures from successful video metadata calls', async () => {
    mockedAxiosGet.mockImplementation(async (url) => {
      if (String(url).includes('googleapis.com/youtube/v3/videos')) {
        return {
          data: {
            items: [
              {
                snippet: {
                  title: 'Title',
                  description: 'Description',
                  channelId: 'UC123',
                  channelTitle: 'Channel',
                  publishedAt: '2026-01-01T00:00:00Z',
                  thumbnails: { medium: { url: 'https://i.ytimg.com/vi/video/mq.jpg' } },
                },
              },
            ],
          },
        }
      }

      throw axiosFailure('https://www.googleapis.com/youtube/v3/channels', 500)
    })

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(service.fetchVideoMetadata(`vid${attempt}`)).resolves.toMatchObject({
        title: 'Title',
        channelAvatarUrl: null,
      })
    }

    const urls = mockedAxiosGet.mock.calls.map(([url]) => String(url))
    expect(urls.filter((url) => url.includes('googleapis.com/youtube/v3/videos'))).toHaveLength(4)
    expect(urls.filter((url) => url.includes('googleapis.com/youtube/v3/channels'))).toHaveLength(3)
  })

  it('never logs the API key when the channel avatar call fails', async () => {
    mockedAxiosGet
      .mockResolvedValueOnce({
        data: {
          items: [
            {
              snippet: {
                title: 'Title',
                description: 'Description',
                channelId: 'UC123',
                channelTitle: 'Channel',
                publishedAt: '2026-01-01T00:00:00Z',
                thumbnails: { medium: { url: 'https://i.ytimg.com/vi/vid1/mq.jpg' } },
              },
            },
          ],
        },
      })
      .mockRejectedValueOnce(
        axiosFailure(`https://www.googleapis.com/youtube/v3/channels?id=UC123&key=${API_KEY}`, 500),
      )

    const result = await service.fetchVideoMetadata('vid1')

    expect(result.channelAvatarUrl).toBeNull()
    expect(loggedMessages()).toEqual([
      'Failed to fetch channel avatar for UC123: AxiosError code=ERR_BAD_REQUEST status=500: Request failed on https://www.googleapis.com/youtube/v3/channels?[REDACTED]',
    ])
  })

  it('redacts a secret leaking through a non-axios error message', async () => {
    mockedAxiosGet
      .mockRejectedValueOnce(new Error(`boom https://www.googleapis.com/v3?key=${API_KEY}`))
      .mockRejectedValueOnce(new Error('oembed down'))

    await expect(service.fetchVideoMetadata('vid1')).rejects.toThrow()

    const messages = loggedMessages()
    expect(messages[0]).toBe(
      'Failed to fetch YouTube Data API metadata for video vid1: Error: boom https://www.googleapis.com/v3?[REDACTED]',
    )
    expect(messages[1]).toBe('Failed to fetch oEmbed metadata for video vid1: Error: oembed down')
  })
})
