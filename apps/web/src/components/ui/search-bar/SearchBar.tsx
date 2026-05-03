import { Icon } from '@/components/ui/icon/Icon'
import styles from './SearchBar.module.css'

interface SearchBarProps {
  value: string
  onChange: (v: string) => void
  placeholder: string
  ariaLabel: string
  clearAriaLabel: string
}

export function SearchBar({ value, onChange, placeholder, ariaLabel, clearAriaLabel }: SearchBarProps) {
  return (
    <search className={styles.wrapper}>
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
          aria-label="search"
        >
          <Icon name="search" aria-hidden />
        </button>
    </search>
  )
}
