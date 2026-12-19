import { copyFile, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const web = new URL('../', import.meta.url)
const at = (path) => new URL(path, web)

const logo = await readFile(at('brand/logo.svg'), 'utf8')
const wordmark = await readFile(at('brand/wordmark.svg'), 'utf8')
const variables = await readFile(at('src/styles/variables.css'), 'utf8')

const inner = (svg) => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')).trim()
const viewBox = (svg) =>
  svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${body}</svg>\n`

const tileColor = logo.match(/<rect id="tile"[^>]*fill="([^"]+)"/)[1]
const glyph = logo.match(/<g id="glyph"[\s\S]*?<\/g>/)[0]
const [, , logoSize] = viewBox(logo)
const [, , wordmarkWidth, wordmarkHeight] = viewBox(wordmark)

const textPrimary = (block) => block.match(/--text-primary:\s*(#[0-9a-f]{3,8})/i)[1]
const lightIndex = variables.indexOf("[data-theme='light']")
const textOnDark = textPrimary(variables.slice(0, lightIndex))
const textOnLight = textPrimary(variables.slice(lightIndex))

const fullBleed = (glyphScale) => {
  const centre = logoSize / 2
  return svg(
    logoSize,
    logoSize,
    `<rect width="${logoSize}" height="${logoSize}" fill="${tileColor}"/>` +
      `<g transform="translate(${centre} ${centre}) scale(${glyphScale}) translate(${-centre} ${-centre})">${glyph}</g>`,
  )
}

const LOCKUP_GAP = 12
const lockup = (mark, textColor) =>
  svg(
    logoSize + LOCKUP_GAP + wordmarkWidth,
    logoSize,
    mark +
      `<g transform="translate(${logoSize + LOCKUP_GAP} ${(logoSize - wordmarkHeight) / 2})">` +
      inner(wordmark).replaceAll('currentColor', textColor) +
      '</g>',
  )
const themeableMark = inner(logo)
  .replace(/ id="[^"]+"/g, '')
  .replace(`fill="${tileColor}"`, 'style="fill: var(--logo-tile)"')

const png = (source, height, target) =>
  sharp(Buffer.from(source), { density: (72 * height) / logoSize })
    .resize({ height })
    .png({ compressionLevel: 9 })
    .toFile(new URL(target, web).pathname)

const lockupOnDark = lockup(inner(logo), textOnDark)
const lockupOnLight = lockup(inner(logo), textOnLight)

await copyFile(at('brand/logo.svg'), at('public/favicon.svg'))
await writeFile(at('src/components/ui/logo/lockup.svg'), lockup(themeableMark, 'currentColor'))

await Promise.all([
  png(logo, 64, 'public/favicon.png'),
  png(logo, 192, 'public/pwa-192x192.png'),
  png(logo, 512, 'public/pwa-512x512.png'),
  png(fullBleed(1), 180, 'public/apple-touch-icon.png'),
  png(fullBleed(0.8), 512, 'public/maskable-icon-512x512.png'),
  png(lockupOnDark, 160, '../../.github/assets/logo-on-dark.png'),
  png(lockupOnLight, 160, '../../.github/assets/logo-on-light.png'),
])
