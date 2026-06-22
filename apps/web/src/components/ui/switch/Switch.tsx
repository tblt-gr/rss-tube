import { forwardRef, useId } from 'react'
import type { ReactNode } from 'react'
import styles from './Switch.module.css'

interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode
  containerClassName?: string
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ label, id, className, containerClassName, disabled, checked, ...props }, ref) => {
    const generatedId = useId()
    const inputId = id ?? generatedId

    return (
      <label
        className={containerClassName ? `${styles.root} ${containerClassName}` : styles.root}
        htmlFor={inputId}
        data-disabled={disabled || undefined}
      >
        <span className={styles.control}>
          <input
            ref={ref}
            id={inputId}
            type="checkbox"
            role="switch"
            className={className ? `${styles.input} ${className}` : styles.input}
            disabled={disabled}
            checked={checked}
            {...props}
          />
          <span className={styles.track} aria-hidden="true">
            <span className={styles.thumb} />
          </span>
        </span>
        {label != null && <span className={styles.label}>{label}</span>}
      </label>
    )
  },
)

Switch.displayName = 'Switch'
