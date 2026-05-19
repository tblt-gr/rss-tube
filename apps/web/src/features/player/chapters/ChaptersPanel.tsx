import { useTranslation } from 'react-i18next'
import { formatSeconds } from '@/lib/description-parser'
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

  if (chapters.length === 0) return null

  return (
    <CollapsibleSection title={t('player.chapters')} defaultExpanded={defaultExpanded}>
      <ul role="list" className={styles.list}>
        {chapters.map((chapter) => {
          const isActive = chapter.seconds === activeChapterSeconds

          return (
            <li key={chapter.seconds} className={styles.item}>
              <button
                className={`${styles.chapterButton}${isActive ? ` ${styles.active}` : ''}`}
                onClick={() => onChapterClick(chapter.seconds)}
                aria-label={t('player.chapterAt', { time: formatSeconds(chapter.seconds) })}
                aria-current={isActive ? 'true' : undefined}
              >
                <span className={styles.timecode}>{formatSeconds(chapter.seconds)}</span>
                <span className={styles.label}>{chapter.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </CollapsibleSection>
  )
}
