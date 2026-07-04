import styles from './Card.module.css'

interface CardProps {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  as?: React.ElementType
  border?: boolean
  fill?: string
}

export function Card({
  children,
  className,
  style,
  as: Tag = 'section',
  border = true,
  fill,
}: CardProps) {
  const combined = [styles.card, border ? '' : styles.noBorder, className].filter(Boolean).join(' ')
  const mergedStyle = fill ? { backgroundColor: fill, ...style } : style
  return (
    <Tag className={combined} style={mergedStyle}>
      {children}
    </Tag>
  )
}
