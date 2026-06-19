import { useMemo, useState } from 'react'
import { ContextMenu } from '@/components/ui/context-menu/ContextMenu.js'
import { Icon } from '@/components/ui/icon/Icon.js'
import styles from './DropdownSelect.module.css'

interface Option<T extends string> {
  value: T
  label: string
}

interface DropdownSelectProps<T extends string> {
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  ariaLabel: string
  placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'
  className?: string
}

export function DropdownSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  placement = 'bottom-start',
  className,
}: DropdownSelectProps<T>) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  const items = useMemo(
    () =>
      options.map((option) => ({
        label: option.label,
        role: 'menuitemradio' as const,
        checked: value === option.value,
        onClick: () => onChange(option.value),
      })),
    [options, value, onChange],
  )

  const currentLabel = options.find((o) => o.value === value)?.label ?? value

  return (
    <>
      <button
        type="button"
        className={[styles.button, className].filter(Boolean).join(' ')}
        onClick={(e) => {
          const el = e.currentTarget
          setAnchor((current) => (current === el ? null : el))
        }}
        aria-expanded={anchor !== null}
        aria-haspopup="menu"
        aria-label={ariaLabel}
      >
        {currentLabel}
        <Icon name="chevron-down" aria-hidden />
      </button>
      {anchor && (
        <ContextMenu
          anchor={anchor}
          items={items}
          placement={placement}
          label={ariaLabel}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  )
}
