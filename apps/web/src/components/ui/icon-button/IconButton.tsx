import { ButtonHTMLAttributes } from 'react'
import { Icon, IconName } from '@/components/ui/icon/Icon'
import styles from './IconButton.module.css'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  label: string
  title?: string
  spinning?: boolean
  variant?: 'primary' | 'secondary' | 'blurred' | 'blurred-md-icon' | 'danger' | 'transparent'
  size?: 'sm' | 'md' | 'lg'
}

export function IconButton({
  icon,
  label,
  title,
  spinning,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
  ...props
}: IconButtonProps) {
  const buttonClasses = [styles.iconButton, styles[variant], styles[size], className]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      className={buttonClasses}
      aria-label={label}
      title={title ?? label}
      disabled={disabled || spinning}
      type="button"
      {...props}
    >
      <Icon name={icon} spinning={spinning} />
    </button>
  )
}
