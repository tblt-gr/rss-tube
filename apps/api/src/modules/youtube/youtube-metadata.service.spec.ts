import { beforeEach, describe, expect, it, type MockedFunction, vi } from 'vitest'
import type { ConfigService } from '@nestjs/config'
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
    vi.clearAllMocks()
    const configService = { get: vi.fn().mockReturnValue(undefined) }
    service = new YoutubeMetadataService(configService as unknown as ConfigService)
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

    expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null })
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
      expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null })
    }
    expect(mockedAxiosGet).not.toHaveBeenCalled()
  })

  it('accepts any trusted entry host, not only www.youtube.com', async () => {
    for (const url of [
      'https://youtube.com/channel/UC123',
      'https://consent.youtube.com/channel/UC123',
    ]) {
      mockedAxiosGet.mockResolvedValueOnce({ data: makePage() })
      const result = await service.resolveChannelMeta(url)
      expect(result.channelId).toBe('UC123')
    }
    expect(mockedAxiosGet).toHaveBeenCalledTimes(2)
  })

  it('returns null fields when the request fails', async () => {
    mockedAxiosGet.mockRejectedValueOnce(new Error('network'))

    const result = await service.resolveChannelMeta(CHANNEL_URL)

    expect(result).toEqual({ channelId: null, avatarUrl: null, bannerUrl: null })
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
    expect(() => config.beforeRedirect({ hostname: 'evil.example.com' })).toThrow(
      /untrusted host/,
    )
    expect(() => config.beforeRedirect({ hostname: undefined })).toThrow(/untrusted host/)
  })
})
