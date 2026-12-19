import lockup from './lockup.svg?raw'
import styles from './Logo.module.css'

interface LogoProps {
  className?: string
}

export function Logo({ className }: LogoProps) {
  return (
    <span
      className={className ? `${styles.logo} ${className}` : styles.logo}
      role="img"
      aria-label="RssTube"
      dangerouslySetInnerHTML={{ __html: lockup }}
    />
  )
}
