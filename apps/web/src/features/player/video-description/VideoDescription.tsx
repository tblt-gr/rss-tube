import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { parseTokens } from '@/lib/description-parser'
import styles from './VideoDescription.module.css'

interface VideoDescriptionProps {
  description: string | null
  header?: ReactNode
  onTimecodeClick: (seconds: number) => void
  className?: string
}

export function VideoDescription({
  description,
  header,
  onTimecodeClick,
  className,
}: VideoDescriptionProps) {
  const tokens = useMemo(() => (description ? parseTokens(description) : []), [description])

  if (!description && !header) return null

  return (
    <div className={[styles.container, className].filter(Boolean).join(' ')}>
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
    </div>
  )
}
