import styles from './Card.module.css'

interface CardProps {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  as?: React.ElementType
}

export function Card({ children, className, style, as: Tag = 'section' }: CardProps) {
  const combined = className ? `${styles.card} ${className}` : styles.card
  return (
    <Tag className={combined} style={style}>
      {children}
    </Tag>
  )
}
