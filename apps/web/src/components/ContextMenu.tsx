import { useEffect, useRef } from 'react'
import styles from './ContextMenu.module.css'

export interface ContextMenuItem {
  icon: React.ReactNode
  label: string
  onClick: () => void
}

export interface ContextMenuSeparator {
  separator: true
}

export type ContextMenuEntry = ContextMenuItem | ContextMenuSeparator

interface ContextMenuProps {
  anchor: HTMLElement
  items: ContextMenuEntry[]
  onClose: () => void
}

function isSeparator(entry: ContextMenuEntry): entry is ContextMenuSeparator {
  return 'separator' in entry
}

export function ContextMenu({ anchor, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useEffect(() => {
    const menu = menuRef.current
    if (!menu) return

    const rect = anchor.getBoundingClientRect()
    const menuRect = menu.getBoundingClientRect()

    let top = rect.bottom + 4
    let left = rect.left

    if (top + menuRect.height > window.innerHeight) {
      top = rect.top - menuRect.height - 4
    }
    if (left + menuRect.width > window.innerWidth) {
      left = window.innerWidth - menuRect.width - 8
    }

    menu.style.top = `${top}px`
    menu.style.left = `${left}px`
  }, [anchor])

  return (
    <>
      <div className={styles.overlay} onClick={onClose} />
      <div ref={menuRef} className={styles.menu}>
        {items.map((entry, i) =>
          isSeparator(entry) ? (
            <div key={i} className={styles.separator} />
          ) : (
            <button
              key={i}
              className={styles.item}
              onClick={() => {
                entry.onClick()
                onClose()
              }}
            >
              {entry.icon}
              {entry.label}
            </button>
          ),
        )}
      </div>
    </>
  )
}
