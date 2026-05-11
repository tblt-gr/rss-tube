import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef } from 'react'
import styles from './ContextMenu.module.css'

type ContextMenuItemRole = 'menuitem' | 'menuitemradio'

export interface ContextMenuItem {
  icon?: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  role?: ContextMenuItemRole
  checked?: boolean
}

export interface ContextMenuSeparator {
  separator: true
}

export type ContextMenuEntry = ContextMenuItem | ContextMenuSeparator

interface ContextMenuProps {
  anchor: HTMLElement
  items: ContextMenuEntry[]
  onClose: () => void
  label?: string
  align?: 'start' | 'end'
  width?: number
}

function isSeparator(entry: ContextMenuEntry): entry is ContextMenuSeparator {
  return 'separator' in entry
}

function getMenuItems(menu: HTMLDivElement): HTMLButtonElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLButtonElement>(
      'button[role="menuitem"]:not(:disabled), button[role="menuitemradio"]:not(:disabled)',
    ),
  )
}

export function ContextMenu({
  anchor,
  items,
  onClose,
  label,
  align = 'start',
  width,
}: ContextMenuProps) {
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
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target
      if (!(target instanceof Node)) return
      if (menuRef.current?.contains(target) || anchor.contains(target)) return
      handleClose()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [anchor, handleClose])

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
    let left = align === 'end' ? rect.right - menuRect.width : rect.left

    if (top + menuRect.height > window.innerHeight) {
      top = rect.top - menuRect.height - 4
    }
    if (left + menuRect.width > window.innerWidth) {
      left = window.innerWidth - menuRect.width - 8
    }

    menu.style.top = `${top}px`
    menu.style.left = `${left}px`
  }, [anchor, align])

  return (
    <>
      <div className={styles.overlay} onClick={handleClose} />
      <div
        ref={menuRef}
        className={styles.menu}
        role="menu"
        aria-label={label}
        style={width ? { width } : undefined}
      >
        {items.map((entry, i) =>
          isSeparator(entry) ? (
            <div key={i} className={styles.separator} />
          ) : (
            <button
              key={i}
              className={styles.item}
              role={entry.role ?? 'menuitem'}
              aria-checked={entry.role === 'menuitemradio' ? entry.checked : undefined}
              disabled={entry.disabled}
              onClick={() => {
                entry.onClick()
                handleClose()
              }}
            >
              {entry.icon && <span className={styles.icon}>{entry.icon}</span>}
              <span className={styles.label}>{entry.label}</span>
            </button>
          ),
        )}
      </div>
    </>
  )
}
