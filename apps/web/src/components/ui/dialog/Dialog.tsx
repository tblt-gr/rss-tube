import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { Button, type ButtonVariant } from '@/components/ui/button/Button'
import styles from './Dialog.module.css'

interface DialogButton {
  label: string
  onClick?: () => void
  variant?: ButtonVariant
  disabled?: boolean
  type?: 'button' | 'submit'
  form?: string
}

interface DialogProps {
  title: React.ReactNode
  ariaLabel?: string
  onClose: () => void
  children?: React.ReactNode
  buttons?: DialogButton[]
  disableEscapeWhenPending?: boolean
  disableOverlayClose?: boolean
  dialogClassName?: string
}

export function Dialog({
  title,
  ariaLabel,
  onClose,
  children,
  buttons,
  disableEscapeWhenPending,
  disableOverlayClose,
  dialogClassName,
}: DialogProps) {
  const dialogRef = useFocusTrap()
  const titleId = useId()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      if (!disableEscapeWhenPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [onClose, disableEscapeWhenPending])

  return createPortal(
    <div className={styles.overlay} onClick={disableOverlayClose ? undefined : onClose}>
      <dialog
        ref={dialogRef as React.RefObject<HTMLDialogElement>}
        open
        className={dialogClassName ? `${styles.dialog} ${dialogClassName}` : styles.dialog}
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div id={titleId} className={styles.title}>
          {title}
        </div>
        {children}
        {buttons && (
          <div className={styles.actions}>
            {buttons.map((btn, i) => (
              <Button
                key={i}
                type={btn.type ?? 'button'}
                form={btn.form}
                variant={btn.variant ?? 'secondary-outline'}
                className={styles.dialogButton}
                onClick={btn.onClick}
                disabled={btn.disabled}
              >
                {btn.label}
              </Button>
            ))}
          </div>
        )}
      </dialog>
    </div>,
    document.body,
  )
}
