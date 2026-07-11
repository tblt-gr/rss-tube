import styles from './SearchInput.module.css'

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  ariaLabel: string
  className?: string
  autoFocus?: boolean
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
  autoFocus = true,
}: SearchInputProps) {
  return (
    <input
      type="search"
      className={className ? `${styles.searchInput} ${className}` : styles.searchInput}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      data-skip-initial-focus={autoFocus ? undefined : ''}
    />
  )
}