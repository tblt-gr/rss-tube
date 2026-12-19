import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/features/player/Player.module.css', 'utf-8')

function getRule(selector: string) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`(?:^|\\n)${escapedSelector}\\s*\\{(?<body>[^}]*)\\}`))

  return match?.groups?.body ?? ''
}

describe('Player fullscreen layout CSS', () => {
  it('caps mini player width to the available viewport width minus side margins', () => {
    const miniRule = getRule(".container[data-state='mini']")

    expect(miniRule).toContain('right: var(--container-margin);')
    expect(miniRule).toContain('width: min(var(--player-mini-width), calc(100vw - 32px));')
  })

  it('claims touch gestures on the mini player so dragging it is not cancelled by page scrolling', () => {
    const miniRule = getRule(".container[data-state='mini']")
    const miniQueueRule = getRule(".container[data-state='mini'] .miniQueuePanel")

    expect(miniRule).toContain('touch-action: none;')
    expect(miniQueueRule).toContain('touch-action: pan-y;')
  })

  it('puts fullscreen vertical scrolling on the player container instead of the video section', () => {
    const containerRule = getRule(".container[data-state='fullscreen']")
    const videoSectionRule = getRule(".container[data-state='fullscreen'] .videoSection")

    expect(containerRule).toContain('overflow-y: auto;')
    expect(videoSectionRule).toContain('overflow-y: visible;')
    expect(videoSectionRule).not.toContain('overflow-y: auto;')
  })

  it('shows overlay controls without hover when playback is paused', () => {
    expect(css).toContain('.controlsVisible .prevButton,')
    expect(css).toContain('.controlsVisible .nextButton,')
    expect(css).toContain('.controlsVisible .expandButton,')
    expect(css).toContain('.controlsVisible .minimizeButton,')
    expect(css).toContain('.controlsVisible .closeButton')
    expect(css).toContain('opacity: 1;')
  })

  it('transitions the mini controls height with the legacy cubic bezier curve', () => {
    const miniRule = getRule(".container[data-state='mini']")
    const miniControlsRule = getRule('.miniControls')
    const miniControlsOpenRule = getRule(".miniControls[data-mini-queue-open='true']")
    const miniQueuePanelRule = getRule('.miniQueuePanel')

    expect(miniRule).not.toContain('transition: height')
    expect(css).not.toContain(".container[data-state='mini'][data-mini-queue-transition='true']")
    expect(miniControlsRule).toContain('height: var(--mini-controls-height);')
    expect(miniControlsOpenRule.replace(/\s+/g, ' ')).toContain(
      'height: calc( var(--player-mini-extended-height) - (var(--player-mini-height) - var(--mini-controls-height)) );',
    )
    expect(css).not.toContain('@keyframes miniQueueSlideIn')
    expect(miniQueuePanelRule).not.toContain('animation:')
  })

  it('scales down the reduced player with viewport width on mobile screens', () => {
    const variables = readFileSync('src/styles/variables.css', 'utf-8')

    expect(variables).toMatch(
      /@media \(--breakpoint-sm\) \{\s*:root \{\s*--player-mini-width: clamp\(200px, 55vw, 320px\);/,
    )
    expect(variables).toContain('--player-mini-height: calc(var(--player-mini-width) * 0.7525);')
    expect(variables).toContain(
      '--player-mini-extended-height: calc(var(--player-mini-width) * 1.435);',
    )
  })
})
