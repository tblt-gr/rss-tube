import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Chip } from '@/components/ui/chip/Chip'
import styles from './FilterExpressionsField.module.css'

interface FilterExpressionsFieldProps {
  label: string
  addLabel: string
  placeholder: string
  removeLabel: (expr: string) => string
  expressions: string[]
  expressionInput: string
  isAdding: boolean
  inputRef: React.RefObject<HTMLInputElement | null>
  onInputChange: (value: string) => void
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void
  onBlur: () => void
  onRemove: (expr: string) => void
  onStartAdding: () => void
}

export function FilterExpressionsField({
  label,
  addLabel,
  placeholder,
  removeLabel,
  expressions,
  expressionInput,
  isAdding,
  inputRef,
  onInputChange,
  onKeyDown,
  onBlur,
  onRemove,
  onStartAdding,
}: FilterExpressionsFieldProps) {
  return (
    <>
      <span className={styles.label}>{label}</span>
      <div className={styles.list}>
        {expressions.map((expr, i) => (
          <Chip
            key={i}
            onRemove={() => onRemove(expr)}
            removeAriaLabel={removeLabel(expr)}
            className={styles.chip}
          >
            {expr}
          </Chip>
        ))}
        {isAdding ? (
          <span className={styles.editChip}>
            <input
              ref={inputRef}
              className={styles.editChipInput}
              type="text"
              aria-label={label}
              placeholder={placeholder}
              value={expressionInput}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={onKeyDown}
              onBlur={onBlur}
            />
          </span>
        ) : (
          <IconButton
            icon="add"
            label={addLabel}
            variant="primary"
            size="sm"
            style={{ background: 'var(--hover-color)' }}
            onClick={onStartAdding}
          />
        )}
      </div>
    </>
  )
}
