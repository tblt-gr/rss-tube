const YOUTUBE_THUMBNAIL_URL_REGEX =
  /^https:\/\/(?:i\d?\.ytimg\.com|img\.youtube\.com)\/(?:vi|vi_webp)\/([\w-]+)\/[\w-]+\.(?:jpg|webp)$/

export function buildYoutubeThumbnailUrl(youtubeId: string): string {
  return `https://i3.ytimg.com/vi/${youtubeId}/mqdefault.jpg`
}

export function extractYoutubeIdFromThumbnailUrl(
  thumbnailUrl: string | null | undefined,
): string | null {
  if (!thumbnailUrl) return null
  return thumbnailUrl.match(YOUTUBE_THUMBNAIL_URL_REGEX)?.[1] ?? null
}
