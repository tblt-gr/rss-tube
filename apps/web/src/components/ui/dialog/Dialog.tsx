import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import styles from './Dialog.module.css'

interface DialogButton {
  label: string
  onClick?: () => void
  variant: 'ghost' | 'primary' | 'danger'
  disabled?: boolean
  type?: 'button' | 'submit'
  form?: string
}

interface DialogProps {
  title: string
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
      if (e.key === 'Escape' && !disableEscapeWhenPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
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
              <button
                key={i}
                type={btn.type ?? 'button'}
                form={btn.form}
                className={
                  btn.variant === 'ghost'
                    ? styles.ghostButton
                    : btn.variant === 'primary'
                      ? styles.primaryButton
                      : styles.dangerButton
                }
                onClick={btn.onClick}
                disabled={btn.disabled}
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}
      </dialog>
    </div>,
    document.body,
  )
}
