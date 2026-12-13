export const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

export function stepPlaybackRate(rate: number, direction: 1 | -1): number {
  if (direction === 1) {
    return PLAYBACK_RATES.find((step) => step > rate) ?? PLAYBACK_RATES[PLAYBACK_RATES.length - 1]
  }
  return [...PLAYBACK_RATES].reverse().find((step) => step < rate) ?? PLAYBACK_RATES[0]
}

export function formatPlaybackRate(rate: number): string {
  return `${rate}×`
}
