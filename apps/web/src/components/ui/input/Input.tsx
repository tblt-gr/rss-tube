import { forwardRef, useId } from 'react'
import type { CSSProperties } from 'react'
import styles from './Input.module.css'

interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string
  color?: string
  bg?: string
  containerClassName?: string
  error?: boolean
  helperText?: string
  errorText?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      color,
      bg,
      type = 'text',
      id,
      className,
      containerClassName,
      style,
      error,
      helperText,
      errorText,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId()
    const inputId = id ?? generatedId
    const hasError = error || !!errorText

    const fieldStyle = {
      ...style,
      '--field-min-width': `calc(${label.length}ch + 2rem)`,
      ...(color ? { '--form-field-accent': color } : {}),
      ...(bg ? { '--form-field-bg': bg } : {}),
    } as CSSProperties

    const fieldClass = hasError ? styles.fieldError : styles.field

    return (
      <div
        className={containerClassName ? `${fieldClass} ${containerClassName}` : fieldClass}
        style={fieldStyle}
      >
        <input
          ref={ref}
          id={inputId}
          type={type}
          className={className ? `${styles.input} ${className}` : styles.input}
          placeholder=" "
          aria-invalid={hasError || undefined}
          {...props}
        />
        <label className={styles.label} htmlFor={inputId}>
          {label}
        </label>
        {errorText ? (
          <span className={styles.errorText} role="alert">
            {errorText}
          </span>
        ) : helperText ? (
          <span className={styles.helperText}>{helperText}</span>
        ) : null}
      </div>
    )
  },
)

Input.displayName = 'Input'
