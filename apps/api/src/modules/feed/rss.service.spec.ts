import { afterEach, beforeEach, describe, expect, it, type MockedFunction, vi } from 'vitest'
import { RssService } from '@modules/feed/rss.service'
import axios from 'axios'

vi.mock('axios')
const mockedAxiosGet = axios.get as MockedFunction<typeof axios.get>

const SAMPLE_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"
      xmlns:media="http://search.yahoo.com/mrss/">
  <title>Channel Name</title>
  <entry>
    <yt:videoId>dQw4w9WgXcQ</yt:videoId>
    <yt:channelId>UCuAXFkgsw1L7xaCfnd5JJOw</yt:channelId>
    <title>Never Gonna Give You Up</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"/>
    <published>2009-10-25T06:57:33+00:00</published>
    <author>
      <name>Rick Astley</name>
      <uri>https://www.youtube.com/channel/UCuAXFkgsw1L7xaCfnd5JJOw</uri>
    </author>
    <media:group>
      <media:description>The official video for Rick Astley</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>abc123xyz99</yt:videoId>
    <yt:channelId>UCuAXFkgsw1L7xaCfnd5JJOw</yt:channelId>
    <title>Another Video</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/abc123xyz99"/>
    <published>2024-01-15T12:00:00+00:00</published>
    <author>
      <name>Rick Astley</name>
      <uri>https://www.youtube.com/channel/UCuAXFkgsw1L7xaCfnd5JJOw</uri>
    </author>
    <media:group>
      <media:description></media:description>
    </media:group>
  </entry>
</feed>`

const SAMPLE_RSS_WITH_STATS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"
      xmlns:media="http://search.yahoo.com/mrss/">
  <title>Channel</title>
  <entry>
    <yt:videoId>vid1111111</yt:videoId>
    <yt:channelId>UCtest1</yt:channelId>
    <title>Video With Views</title>
    <published>2024-01-01T00:00:00+00:00</published>
    <author><name>Author</name></author>
    <media:group>
      <media:description>desc</media:description>
      <media:community>
        <media:statistics views="1234567"/>
      </media:community>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>vid2222222</yt:videoId>
    <yt:channelId>UCtest1</yt:channelId>
    <title>Video With Negative Views</title>
    <published>2024-01-02T00:00:00+00:00</published>
    <author><name>Author</name></author>
    <media:group>
      <media:description>desc</media:description>
      <media:community>
        <media:statistics views="-5"/>
      </media:community>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>vid3333333</yt:videoId>
    <yt:channelId>UCtest1</yt:channelId>
    <title>Video Without Stats</title>
    <published>2024-01-03T00:00:00+00:00</published>
    <author><name>Author</name></author>
    <media:group>
      <media:description>desc</media:description>
    </media:group>
  </entry>
</feed>`

const EMPTY_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015">
  <title>Empty Channel</title>
</feed>`

describe('RssService', () => {
  let service: RssService

  beforeEach(() => {
    service = new RssService()
    vi.resetAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should parse video entries from RSS feed', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: SAMPLE_RSS_XML })

    const videos = await service.fetchChannelVideos(
      'https://www.youtube.com/feeds/videos.xml?channel_id=UCuAXFkgsw1L7xaCfnd5JJOw',
    )

    expect(videos).toHaveLength(2)
    expect(videos[0]).toEqual({
      youtubeId: 'dQw4w9WgXcQ',
      title: 'Never Gonna Give You Up',
      description: 'The official video for Rick Astley',
      thumbnailUrl: 'https://i3.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
      publishedAt: new Date('2009-10-25T06:57:33+00:00'),
      authorName: 'Rick Astley',
      channelYoutubeId: 'UCuAXFkgsw1L7xaCfnd5JJOw',
      viewCount: null,
      isShort: false,
    })
    expect(videos[1].isShort).toBe(true)
  })

  it('should detect shorts from alternate link arrays', async () => {
    mockedAxiosGet.mockResolvedValueOnce({
      data: `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
  <entry>
    <yt:videoId>short123456</yt:videoId>
    <yt:channelId>UCtest</yt:channelId>
    <title>Short video</title>
    <link rel="self" href="https://example.com/feed-entry"/>
    <link rel="alternate" href="https://www.youtube.com/shorts/short123456"/>
    <published>2026-06-01T00:00:00+00:00</published>
    <author><name>Author</name></author>
    <media:group><media:description></media:description></media:group>
  </entry>
</feed>`,
    })

    const videos = await service.fetchChannelVideos('https://example.com/feed')

    expect(videos[0].isShort).toBe(true)
  })

  it('should handle empty description as null', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: SAMPLE_RSS_XML })

    const videos = await service.fetchChannelVideos('https://example.com/feed')

    expect(videos[1].description).toBeNull()
  })

  it('should return empty array for feed with no entries', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: EMPTY_RSS_XML })

    const videos = await service.fetchChannelVideos('https://example.com/feed')

    expect(videos).toEqual([])
  })

  it('should propagate network errors', async () => {
    mockedAxiosGet.mockRejectedValueOnce(new Error('Network Error'))

    await expect(service.fetchChannelVideos('https://example.com/feed')).rejects.toThrow(
      'Network Error',
    )
  })

  it('should open the YouTube circuit after consecutive failures and retry after cooldown', async () => {
    vi.useFakeTimers()
    service = new RssService()
    mockedAxiosGet.mockRejectedValue(new Error('YouTube unavailable'))

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(service.fetchChannelVideos('https://example.com/feed')).rejects.toThrow(
        'YouTube unavailable',
      )
    }

    await expect(service.fetchChannelVideos('https://example.com/feed')).rejects.toThrow(
      'External service circuit is open',
    )
    expect(mockedAxiosGet).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(30_000)
    mockedAxiosGet.mockResolvedValueOnce({ data: EMPTY_RSS_XML })

    await expect(service.fetchChannelVideos('https://example.com/feed')).resolves.toEqual([])
    expect(mockedAxiosGet).toHaveBeenCalledTimes(4)
  })

  it('should parse viewCount from media:statistics', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: SAMPLE_RSS_WITH_STATS_XML })
    const videos = await service.fetchChannelVideos('https://example.com/feed')
    expect(videos[0].viewCount).toBe(1234567)
  })

  it('should return null viewCount for negative views', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: SAMPLE_RSS_WITH_STATS_XML })
    const videos = await service.fetchChannelVideos('https://example.com/feed')
    expect(videos[1].viewCount).toBeNull()
  })

  it('should return null viewCount when media:statistics is absent', async () => {
    mockedAxiosGet.mockResolvedValueOnce({ data: SAMPLE_RSS_WITH_STATS_XML })
    const videos = await service.fetchChannelVideos('https://example.com/feed')
    expect(videos[2].viewCount).toBeNull()
  })
})
