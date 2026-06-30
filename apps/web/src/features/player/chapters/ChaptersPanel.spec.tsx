import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ChaptersPanel } from '@/features/player/chapters/ChaptersPanel'
import styles from './ChaptersPanel.module.css'

vi.mock('@/components/ui/collapsible-section/CollapsibleSection', () => ({
  CollapsibleSection: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

const chapters = [
  { seconds: 0, label: 'Intro' },
  { seconds: 75, label: 'Main topic' },
  { seconds: 180, label: 'Wrap up' },
]

describe('ChaptersPanel', () => {
  it('marks only the active chapter as current', () => {
    render(<ChaptersPanel chapters={chapters} activeChapterSeconds={75} onChapterClick={vi.fn()} />)

    const activeChapter = screen.getAllByRole('button', { name: 'player.chapterAt' })[1]
    const inactiveChapter = screen.getByText('Intro').closest('button')

    expect(activeChapter).toHaveTextContent('1:15')
    expect(activeChapter).toHaveClass(styles.active)
    expect(activeChapter).toHaveAttribute('aria-current', 'true')
    expect(inactiveChapter).not.toHaveClass(styles.active)
    expect(inactiveChapter).not.toHaveAttribute('aria-current')
  })
})
