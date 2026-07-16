import { useEffect, useState } from 'react'

const DARKEN_FACTOR = 0.7
const DEFAULT_DOMINANT_COLOR = '20, 20, 20'

const NEAR_BACKGROUND_THRESHOLD = 52

export function darkenDominantColor(r: number, g: number, b: number): string {
  return [r, g, b].map((channel) => Math.round(channel * DARKEN_FACTOR)).join(', ')
}

export function parseCssColorToRgb(value: string): [number, number, number] | null {
  const hex = value.trim()
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex)
  if (!match) return null
  const digits = match[1]
  const full =
    digits.length === 3
      ? digits
          .split('')
          .map((d) => d + d)
          .join('')
      : digits
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ]
}

export function isColorNearBackground(rgbTriple: string): boolean {
  if (typeof window === 'undefined') return false
  const parts = rgbTriple.split(',').map((n) => parseInt(n.trim(), 10))
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return true
  const bgValue = getComputedStyle(document.documentElement).getPropertyValue('--bg-primary')
  const bg = parseCssColorToRgb(bgValue) ?? [15, 15, 15]
  const distance = Math.hypot(parts[0] - bg[0], parts[1] - bg[1], parts[2] - bg[2])
  return distance < NEAR_BACKGROUND_THRESHOLD
}

export function useDominantColor(imageUrl: string | undefined, enabled = true): string {
  const [color, setColor] = useState(DEFAULT_DOMINANT_COLOR)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false

    if (!imageUrl) {
      setColor(DEFAULT_DOMINANT_COLOR)
      return
    }

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled || img.src !== imageUrl) return

      try {
        const canvas = document.createElement('canvas')
        canvas.width = 10
        canvas.height = 10
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0, 10, 10)
        const data = ctx.getImageData(0, 0, 10, 10).data
        let r = 0,
          g = 0,
          b = 0
        for (let i = 0; i < data.length; i += 4) {
          r += data[i]
          g += data[i + 1]
          b += data[i + 2]
        }
        const pixels = data.length / 4
        setColor(darkenDominantColor(r / pixels, g / pixels, b / pixels))
      } catch {
        // CORS blocked, keep default
      }
    }
    img.src = imageUrl

    return () => {
      cancelled = true
      img.onload = null
    }
  }, [imageUrl, enabled])

  return color
}
