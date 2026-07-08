const YOUTUBE_VIDEO_ID_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/
const RAW_VIDEO_ID_REGEX = /^[\w-]{11}$/

export function extractPlaylistVideoId(input: string): string | null {
  const trimmed = input.trim()

  const urlMatch = trimmed.match(YOUTUBE_VIDEO_ID_REGEX)
  if (urlMatch) {
    return urlMatch[1]
  }

  if (RAW_VIDEO_ID_REGEX.test(trimmed)) {
    return trimmed
  }

  return null
}
