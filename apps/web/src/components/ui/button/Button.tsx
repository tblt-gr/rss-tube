import { forwardRef } from 'react'
import { Icon, type IconName } from '@/components/ui/icon/Icon'
import { usePressRing } from '@/hooks/use-press-ring'
import styles from './Button.module.css'

export type ButtonVariant =
  | 'primary'
  | 'accent'
  | 'secondary'
  | 'secondary-outline'
  | 'blurred'
  | 'danger'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  icon?: IconName
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary-outline',
      icon,
      type = 'button',
      className,
      children,
      onClick,
      ...props
    },
    ref,
  ) => {
    const triggerPressRing = usePressRing()

    return (
      <button
        ref={ref}
        type={type}
        className={[styles.button, styles[variant], className].filter(Boolean).join(' ')}
        onClick={(event) => {
          triggerPressRing(event)
          onClick?.(event)
        }}
        {...props}
      >
        {icon && <Icon name={icon} aria-hidden />}
        {children}
      </button>
    )
  },
)

Button.displayName = 'Button'
