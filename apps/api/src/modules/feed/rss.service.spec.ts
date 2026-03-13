import { describe, it, expect, vi, beforeEach } from 'vitest'
import { RssService } from './rss.service.js'
import axios from 'axios'

vi.mock('axios')
const mockedAxios = vi.mocked(axios)

const SAMPLE_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"
      xmlns:media="http://search.yahoo.com/mrss/">
  <title>Channel Name</title>
  <entry>
    <yt:videoId>dQw4w9WgXcQ</yt:videoId>
    <yt:channelId>UCuAXFkgsw1L7xaCfnd5JJOw</yt:channelId>
    <title>Never Gonna Give You Up</title>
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

const EMPTY_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015">
  <title>Empty Channel</title>
</feed>`

describe('RssService', () => {
  let service: RssService

  beforeEach(() => {
    service = new RssService()
    vi.clearAllMocks()
  })

  it('should parse video entries from RSS feed', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: SAMPLE_RSS_XML })

    const videos = await service.fetchChannelVideos('https://www.youtube.com/feeds/videos.xml?channel_id=UCuAXFkgsw1L7xaCfnd5JJOw')

    expect(videos).toHaveLength(2)
    expect(videos[0]).toEqual({
      youtubeId: 'dQw4w9WgXcQ',
      title: 'Never Gonna Give You Up',
      description: 'The official video for Rick Astley',
      thumbnailUrl: 'https://i3.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
      publishedAt: new Date('2009-10-25T06:57:33+00:00'),
      authorName: 'Rick Astley',
      channelYoutubeId: 'UCuAXFkgsw1L7xaCfnd5JJOw',
    })
  })

  it('should handle empty description as null', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: SAMPLE_RSS_XML })

    const videos = await service.fetchChannelVideos('https://example.com/feed')

    expect(videos[1].description).toBeNull()
  })

  it('should return empty array for feed with no entries', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: EMPTY_RSS_XML })

    const videos = await service.fetchChannelVideos('https://example.com/feed')

    expect(videos).toEqual([])
  })

  it('should propagate network errors', async () => {
    mockedAxios.get.mockRejectedValueOnce(new Error('Network Error'))

    await expect(
      service.fetchChannelVideos('https://example.com/feed'),
    ).rejects.toThrow('Network Error')
  })
})
