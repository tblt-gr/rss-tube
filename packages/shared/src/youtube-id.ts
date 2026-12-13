export const YOUTUBE_ID_REGEX = /^[\w-]{11}$/

const YOUTUBE_HANDLE_REGEX = /^@[\p{L}\p{M}\p{N}_.·-]+$/u

export function isYoutubeHandle(segment: string): boolean {
  try {
    return YOUTUBE_HANDLE_REGEX.test(decodeURIComponent(segment))
  } catch {
    return false
  }
}
