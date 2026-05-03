import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/icon/Icon'
import styles from './SearchBar.module.css'

interface SearchBarProps {
  value: string
  onChange: (v: string) => void
  placeholder: string
  ariaLabel: string
}

export function SearchBar({ value, onChange, placeholder, ariaLabel }: SearchBarProps) {
  const { t } = useTranslation()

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
          aria-label={t('search.clearAriaLabel')}
          onClick={() => onChange('')}
        >
          <Icon name="close" aria-hidden />
        </button>
      )}
    </search>
  )
}
