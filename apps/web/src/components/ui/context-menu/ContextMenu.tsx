import { useCallback, useEffect, useRef } from 'react'
import styles from './ContextMenu.module.css'

export interface ContextMenuItem {
  icon: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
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

function getMenuItems(menu: HTMLDivElement): HTMLButtonElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)'),
  )
}

export function ContextMenu({ anchor, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  const handleClose = useCallback(() => {
    onClose()
    anchor.focus()
  }, [anchor, onClose])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleClose])

  useEffect(() => {
    const menu = menuRef.current
    if (!menu) return
    const first = getMenuItems(menu)[0]
    if (first) first.focus()
  }, [])

  useEffect(() => {
    const menu = menuRef.current
    if (!menu) return

    const handleArrowKey = (e: KeyboardEvent) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      const menuItems = getMenuItems(menu)
      if (menuItems.length === 0) return
      const focused = document.activeElement as HTMLButtonElement
      const currentIndex = menuItems.indexOf(focused)
      let nextIndex: number
      if (e.key === 'Home') {
        nextIndex = 0
      } else if (e.key === 'End') {
        nextIndex = menuItems.length - 1
      } else if (e.key === 'ArrowDown') {
        nextIndex =
          currentIndex === -1 || currentIndex === menuItems.length - 1 ? 0 : currentIndex + 1
      } else {
        nextIndex = currentIndex <= 0 ? menuItems.length - 1 : currentIndex - 1
      }
      menuItems[nextIndex].focus()
    }

    menu.addEventListener('keydown', handleArrowKey)
    return () => menu.removeEventListener('keydown', handleArrowKey)
  }, [])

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
      <div className={styles.overlay} onClick={handleClose} />
      <div ref={menuRef} className={styles.menu} role="menu">
        {items.map((entry, i) =>
          isSeparator(entry) ? (
            <div key={i} className={styles.separator} role="separator" />
          ) : (
            <button
              key={i}
              className={styles.item}
              role="menuitem"
              disabled={entry.disabled}
              onClick={() => {
                entry.onClick()
                handleClose()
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
