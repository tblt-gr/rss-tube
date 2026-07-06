import { type CSSProperties, useMemo } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { formatTimecode } from '@/lib/format-duration'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import styles from './ChaptersPanel.module.css'

interface Chapter {
  seconds: number
  label: string
}

interface ChaptersPanelProps {
  chapters: Chapter[]
  activeChapterSeconds?: number | null
  onChapterClick: (seconds: number) => void
  defaultExpanded?: boolean
}

export function ChaptersPanel({
  chapters,
  activeChapterSeconds,
  onChapterClick,
  defaultExpanded,
}: ChaptersPanelProps) {
  const { t } = useTranslation()

  const nextChapter = useMemo(() => {
    const activeIndex = chapters.findIndex((c) => c.seconds === activeChapterSeconds)
    return activeIndex === -1 ? chapters[0] : chapters[activeIndex + 1]
  }, [chapters, activeChapterSeconds])

  const timecodeWidth = useMemo(() => {
    const maxSeconds = chapters.reduce((max, c) => Math.max(max, c.seconds), 0)
    return `${formatTimecode(maxSeconds).length}ch`
  }, [chapters])

  if (chapters.length === 0) return null

  const collapsedContent = (
    <span className={styles.collapsedLabel}>
      {nextChapter ? (
        <Trans
          i18nKey="player.upNextEntry"
          values={{ time: formatTimecode(nextChapter.seconds), label: nextChapter.label }}
          components={[
            <button
              type="button"
              className={styles.collapsedTime}
              onClick={() => onChapterClick(nextChapter.seconds)}
              aria-label={t('player.chapterAt', { time: formatTimecode(nextChapter.seconds) })}
            />,
          ]}
        />
      ) : (
        t('player.chaptersEnd')
      )}
    </span>
  )

  return (
    <CollapsibleSection
      title={t('player.chapters')}
      defaultExpanded={defaultExpanded}
      collapsedContent={collapsedContent}
      collapsedClassName={styles.collapsed}
    >
      <ul
        role="list"
        className={styles.list}
        style={{ '--timecode-width': timecodeWidth } as CSSProperties}
      >
        {chapters.map((chapter) => {
          const isActive = chapter.seconds === activeChapterSeconds

          return (
            <li key={chapter.seconds} className={styles.item}>
              <button
                className={`${styles.chapterButton}${isActive ? ` ${styles.active}` : ''}`}
                onClick={() => onChapterClick(chapter.seconds)}
                aria-label={t('player.chapterAt', { time: formatTimecode(chapter.seconds) })}
                aria-current={isActive ? 'true' : undefined}
              >
                <span className={styles.timecode}>{formatTimecode(chapter.seconds)}</span>
                <span className={styles.label}>{chapter.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </CollapsibleSection>
  )
}
