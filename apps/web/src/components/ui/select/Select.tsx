import { forwardRef, useId } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import styles from './Select.module.css'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  color?: string
  bg?: string
  containerClassName?: string
  children: ReactNode
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, color, bg, id, className, containerClassName, style, children, ...props }, ref) => {
    const generatedId = useId()
    const selectId = id ?? generatedId

    const fieldStyle = {
      ...style,
      '--field-min-width': `calc(${label.length}ch + 2rem)`,
      ...(color ? { '--form-field-accent': color } : {}),
      ...(bg ? { '--form-field-bg': bg } : {}),
    } as CSSProperties

    return (
      <div
        className={containerClassName ? `${styles.field} ${containerClassName}` : styles.field}
        style={fieldStyle}
      >
        <select
          ref={ref}
          id={selectId}
          className={className ? `${styles.select} ${className}` : styles.select}
          {...props}
        >
          {children}
        </select>
        <label className={styles.label} htmlFor={selectId}>
          {label}
        </label>
      </div>
    )
  },
)

Select.displayName = 'Select'
