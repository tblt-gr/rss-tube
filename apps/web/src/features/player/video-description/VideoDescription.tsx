import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { parseTokens } from '@/lib/description-parser'
import type { YoutubeLink } from '@/lib/youtube'
import { isColorNearBackground, useDominantColor } from '@/hooks/use-dominant-color'
import { useMediaQuery } from '@/hooks/use-media-query'
import styles from './VideoDescription.module.css'

const TOUCH_QUERY = '(hover: none) and (pointer: coarse)'

const CHAR_LIMIT = 200

interface VideoDescriptionProps {
  description: string | null
  header?: ReactNode
  onTimecodeClick: (seconds: number) => void
  onYoutubeLinkClick?: (link: YoutubeLink) => void
  className?: string
  thumbnailUrl?: string | null
}

function decodeHtml(value: string): string {
  const textarea = document.createElement('textarea')
  textarea.innerHTML = value
  return textarea.value
}

function truncateAtWordBoundary(text: string, limit: number): string {
  const sliced = text.slice(0, limit)
  const lastBreak = sliced.search(/\s\S*$/)
  if (lastBreak > 0) return sliced.slice(0, lastBreak).trimEnd()

  const leadingUrl = /^https?:\/\/\S+/.exec(text)
  return leadingUrl && leadingUrl[0].length > limit ? leadingUrl[0] : sliced
}

export function VideoDescription({
  description,
  header,
  onTimecodeClick,
  onYoutubeLinkClick,
  className,
  thumbnailUrl,
}: VideoDescriptionProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const [hovered, setHovered] = useState(false)
  const isTouch = useMediaQuery(TOUCH_QUERY)
  const dominantColor = useDominantColor(thumbnailUrl ?? undefined, hovered || isTouch)
  const tinted = useMemo(() => !isColorNearBackground(dominantColor), [dominantColor])

  const decodedText = useMemo(() => {
    if (!description) return ''
    return decodeHtml(description).replace(/\r/g, '\n')
  }, [description])

  const isTruncatable = decodedText.length > CHAR_LIMIT

  const displayText = useMemo(() => {
    if (!isTruncatable || expanded) return decodedText
    return `${truncateAtWordBoundary(decodedText, CHAR_LIMIT)}...`
  }, [decodedText, isTruncatable, expanded])

  const tokens = useMemo(() => parseTokens(displayText), [displayText])

  const isCollapsed = isTruncatable && !expanded

  const handleLinkClick = (event: MouseEvent, link?: YoutubeLink) => {
    if (!link || !onYoutubeLinkClick) return
    const isModified = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
    if (event.button !== 0 || isModified) return
    event.preventDefault()
    event.stopPropagation()
    onYoutubeLinkClick(link)
  }

  if (!description && !header) return null

  return (
    <div
      className={[styles.container, className].filter(Boolean).join(' ')}
      style={{ '--dominant-color': dominantColor } as CSSProperties}
      data-tinted={tinted}
      data-collapsed={isCollapsed}
      data-force-tint={isTouch && tinted}
      onPointerEnter={() => setHovered(true)}
      onClick={() => {
        if (!isTouch && isCollapsed) setExpanded(true)
      }}
    >
      {header ? <div className={styles.header}>{header}</div> : null}
      {tokens.map((token, index) => {
        if (token.type === 'url' || token.type === 'hashtag') {
          return (
            <a
              key={index}
              href={token.href}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.link}
              onClick={(event) => handleLinkClick(event, token.youtube)}
            >
              {token.content}
            </a>
          )
        }
        if (token.type === 'timecode') {
          return (
            <button
              key={index}
              className={styles.timecodeBtn}
              onClick={() => onTimecodeClick(token.seconds!)}
            >
              {token.content}
            </button>
          )
        }
        return <span key={index}>{token.content}</span>
      })}
      {isTruncatable && (
        <button
          type="button"
          className={styles.toggleBtn}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t('player.descriptionShowLess') : t('player.descriptionShowMore')}
        </button>
      )}
    </div>
  )
}
