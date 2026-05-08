export const YOUTUBE_CHANNEL_FEED_URL = 'https://www.youtube.com/feeds/videos.xml?channel_id='

export function toRssUrl(youtubeId: string | null): string {
  return youtubeId ? `${YOUTUBE_CHANNEL_FEED_URL}${youtubeId}` : 'https://www.youtube.com/feeds/videos.xml'
}
