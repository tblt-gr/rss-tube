import { forwardRef, useId } from 'react'
import type { ReactNode } from 'react'
import styles from './Radio.module.css'

interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode
  containerClassName?: string
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ label, id, className, containerClassName, disabled, ...props }, ref) => {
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
            type="radio"
            className={className ? `${styles.input} ${className}` : styles.input}
            disabled={disabled}
            {...props}
          />
          <span className={styles.box} aria-hidden="true">
            <span className={styles.dot} />
          </span>
        </span>
        {label != null && <span className={styles.label}>{label}</span>}
      </label>
    )
  },
)

Radio.displayName = 'Radio'
