import { useEffect, useState } from 'react'

const DARKEN_FACTOR = 0.7
const DEFAULT_DOMINANT_COLOR = '20, 20, 20'

export function darkenDominantColor(r: number, g: number, b: number): string {
  return [r, g, b].map((channel) => Math.round(channel * DARKEN_FACTOR)).join(', ')
}

export function useDominantColor(imageUrl: string | undefined): string {
  const [color, setColor] = useState(DEFAULT_DOMINANT_COLOR)

  useEffect(() => {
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
  }, [imageUrl])

  return color
}
