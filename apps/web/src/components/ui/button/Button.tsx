import { forwardRef } from 'react'
import { Icon, type IconName } from '@/components/ui/icon/Icon'
import styles from './Button.module.css'

export type ButtonVariant =
  | 'primary'
  | 'accent-blue'
  | 'accent-red'
  | 'secondary'
  | 'secondary-outline'
  | 'blurred'
  | 'danger'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  icon?: IconName
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'secondary-outline', icon, type = 'button', className, children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={[styles.button, styles[variant], className].filter(Boolean).join(' ')}
      {...props}
    >
      {icon && <Icon name={icon} aria-hidden />}
      {children}
    </button>
  ),
)

Button.displayName = 'Button'
