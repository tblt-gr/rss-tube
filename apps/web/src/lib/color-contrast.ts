export const TEXT_CONTRAST = 4.5
export const NON_TEXT_CONTRAST = 3

type Rgb = [number, number, number]
type Hsl = [number, number, number]

const HEX_COLOR = /^#([0-9a-f]{6}|[0-9a-f]{3})$/i
const HEX_INPUT = /^#?([0-9a-f]{6})$/i
const LIGHTNESS_STEP = 0.005

export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value.trim())
}

export function parseHexInput(value: string): string | null {
  const match = HEX_INPUT.exec(value.trim())
  return match ? `#${match[1].toLowerCase()}` : null
}

function toRgb(hex: string): Rgb {
  const digits = hex.trim().slice(1)
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits
  return [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16)) as Rgb
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

function rgbToHsl([red, green, blue]: Rgb): Hsl {
  const [r, g, b] = [red / 255, green / 255, blue / 255]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  if (max === min) return [0, 0, lightness]
  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue: number
  if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0)
  else if (max === g) hue = (b - r) / delta + 2
  else hue = (r - g) / delta + 4
  return [hue / 6, saturation, lightness]
}

function hslToRgb([hue, saturation, lightness]: Hsl): Rgb {
  const chroma = saturation * Math.min(lightness, 1 - lightness)
  const channel = (offset: number) => {
    const k = (offset + hue * 12) % 12
    return (lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255
  }
  return [channel(0), channel(8), channel(4)]
}

export function normalizeHex(hex: string): string {
  return toHex(toRgb(hex))
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort(
    (a, b) => b - a,
  )
  return (lighter + 0.05) / (darker + 0.05)
}

export function minContrast(color: string, backgrounds: readonly string[]): number {
  return Math.min(...backgrounds.map((background) => contrastRatio(color, background)))
}

export function adjustLightness(
  color: string,
  backgrounds: readonly string[],
  ratio: number,
  direction: 'lighten' | 'darken',
): string {
  const [hue, saturation, initialLightness] = rgbToHsl(toRgb(color))
  const step = direction === 'lighten' ? LIGHTNESS_STEP : -LIGHTNESS_STEP
  const limit = direction === 'lighten' ? 1 : 0
  let lightness = initialLightness
  let candidate = normalizeHex(color)

  while (minContrast(candidate, backgrounds) < ratio && lightness !== limit) {
    lightness = Math.min(1, Math.max(0, lightness + step))
    candidate = toHex(hslToRgb([hue, saturation, lightness]))
  }

  return candidate
}

export function readableOn(fill: string): string {
  return contrastRatio(fill, '#ffffff') >= contrastRatio(fill, '#000000') ? '#ffffff' : '#000000'
}
