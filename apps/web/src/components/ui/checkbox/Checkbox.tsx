import { forwardRef, useEffect, useId, useImperativeHandle, useRef } from 'react'
import type { ReactNode } from 'react'
import styles from './Checkbox.module.css'

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode
  indeterminate?: boolean
  containerClassName?: string
  labelClassName?: string
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  (
    { label, indeterminate, id, className, containerClassName, labelClassName, disabled, ...props },
    ref,
  ) => {
    const generatedId = useId()
    const inputId = id ?? generatedId
    const innerRef = useRef<HTMLInputElement>(null)

    useImperativeHandle(ref, () => innerRef.current as HTMLInputElement, [])

    useEffect(() => {
      if (innerRef.current) innerRef.current.indeterminate = !!indeterminate
    }, [indeterminate])

    return (
      <label
        className={containerClassName ? `${styles.root} ${containerClassName}` : styles.root}
        htmlFor={inputId}
        data-disabled={disabled || undefined}
      >
        <span className={styles.control}>
          <input
            ref={innerRef}
            id={inputId}
            type="checkbox"
            className={className ? `${styles.input} ${className}` : styles.input}
            disabled={disabled}
            {...props}
          />
          <span className={styles.box} aria-hidden="true">
            <svg className={styles.check} viewBox="0 0 24 24" fill="none">
              <polyline
                points="20 6 9 17 4 12"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className={styles.dash} />
          </span>
        </span>
        {label != null && (
          <span className={labelClassName ? `${styles.label} ${labelClassName}` : styles.label}>
            {label}
          </span>
        )}
      </label>
    )
  },
)

Checkbox.displayName = 'Checkbox'
