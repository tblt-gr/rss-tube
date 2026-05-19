import { type FormEvent, useCallback } from 'react'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import styles from './SearchBar.module.css'

interface SearchBarProps {
  value: string
  onChange: (v: string) => void
  placeholder: string
  ariaLabel: string
  clearAriaLabel: string
  submitAriaLabel: string
  onSearch?: (query: string) => void
  autoFocus?: boolean
}

export function SearchBar({
  value,
  onChange,
  placeholder,
  ariaLabel,
  clearAriaLabel,
  submitAriaLabel,
  onSearch,
  autoFocus,
}: SearchBarProps) {
  const handleSearch = useCallback(
    (e: FormEvent) => {
      e.preventDefault()

      const query = value.trim()
      if (!query) return

      if (onSearch) {
        onSearch(query)
        return
      }

      window.open(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        '_blank',
        'noopener,noreferrer',
      )

      onChange('')
    },
    [value, onSearch, onChange],
  )

  return (
    <form className={styles.wrapper} role="search" onSubmit={handleSearch}>
      <input
        type="search"
        className={styles.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
      />
      {value && (
        <IconButton
          className={styles.clearButton}
          label={clearAriaLabel}
          onClick={() => onChange('')}
          icon="close"
        />
      )}
      <IconButton
        className={styles.searchButton}
        type="submit"
        label={submitAriaLabel}
        icon="search"
      />
    </form>
  )
}
