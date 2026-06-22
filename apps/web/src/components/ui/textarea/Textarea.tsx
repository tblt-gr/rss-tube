import { forwardRef, useId } from 'react'
import type { CSSProperties } from 'react'
import styles from './Textarea.module.css'

interface TextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'placeholder'> {
  label: string
  color?: string
  bg?: string
  containerClassName?: string
  error?: boolean
  helperText?: string
  errorText?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      color,
      bg,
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
    const textareaId = id ?? generatedId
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
        <textarea
          ref={ref}
          id={textareaId}
          className={className ? `${styles.textarea} ${className}` : styles.textarea}
          placeholder=" "
          aria-invalid={hasError || undefined}
          {...props}
        />
        <label className={styles.label} htmlFor={textareaId}>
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

Textarea.displayName = 'Textarea'
