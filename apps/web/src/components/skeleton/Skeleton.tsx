import styles from './Skeleton.module.css'

interface SkeletonProps {
  width: number | string
  height: number | string
  borderRadius?: number | string
  className?: string
}

export function Skeleton({ width, height, borderRadius, className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`${styles.shimmer}${className ? ` ${className}` : ''}`}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius:
          borderRadius !== undefined
            ? typeof borderRadius === 'number'
              ? `${borderRadius}px`
              : borderRadius
            : undefined,
      }}
    />
  )
}
