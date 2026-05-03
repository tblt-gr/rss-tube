import { type FormEvent, useCallback } from 'react'
import { Icon } from '@/components/ui/icon/Icon'
import styles from './SearchBar.module.css'

interface SearchBarProps {
  value: string
  onChange: (v: string) => void
  placeholder: string
  ariaLabel: string
  clearAriaLabel: string
  submitAriaLabel: string
  onSearch?: (query: string) => void
}

export function SearchBar({ value, onChange, placeholder, ariaLabel, clearAriaLabel, submitAriaLabel, onSearch }: SearchBarProps) {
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
      />
      {value && (
        <button
          type="button"
          className={styles.clearButton}
          aria-label={clearAriaLabel}
          onClick={() => onChange('')}
        >
          <Icon name="close" aria-hidden />
        </button>
      )}
       <button
          className={styles.searchButton}
          type="submit"
          aria-label={submitAriaLabel}
        >
          <Icon name="search" aria-hidden />
        </button>
    </form>
  )
}
