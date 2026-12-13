import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button/Button'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { usePlaybackRate } from '@/features/player/hooks/use-playback-rate'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { formatPlaybackRate, PLAYBACK_RATES } from '@/lib/playback-rate'
import styles from './PlaybackRate.module.css'

interface PlaybackRateMenuProps {
  placement: 'bottom-end' | 'top-end'
}

// The player closes or minimizes on any Escape that nobody has claimed; the menu still closes.
function claimEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') event.preventDefault()
}

export function PlaybackRateMenu({ placement }: PlaybackRateMenuProps) {
  const { t } = useTranslation()
  const { playbackRate, setPlaybackRate } = usePlaybackRate()
  const menu = useContextMenuState<null>()
  const label = t('player.playbackSpeed.button', { rate: formatPlaybackRate(playbackRate) })

  const items: ContextMenuEntry[] = PLAYBACK_RATES.map((rate) => ({
    label: rate === 1 ? t('player.playbackSpeed.normal') : formatPlaybackRate(rate),
    role: 'menuitemradio',
    checked: rate === playbackRate,
    icon: (
      <span className={styles.check}>
        {rate === playbackRate && <Icon name="check" aria-hidden />}
      </span>
    ),
    onClick: () => setPlaybackRate(rate),
  }))

  return (
    <div
      className={`${styles.menu}${placement === 'top-end' ? ` ${styles.mini}` : ''}`}
      onKeyDown={claimEscape}
    >
      <Button
        variant="secondary"
        className={styles.button}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={menu.isOpen}
        onClick={(event) => menu.open(event.currentTarget, null)}
      >
        {formatPlaybackRate(playbackRate)}
      </Button>
      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={items}
          label={t('player.playbackSpeed.title')}
          placement={placement}
          onClose={menu.close}
        />
      )}
    </div>
  )
}
