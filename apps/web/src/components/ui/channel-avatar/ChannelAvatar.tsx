import { useEffect, useState } from 'react'
import styles from './ChannelAvatar.module.css'

interface Props {
  name: string
  avatarUrl: string | null | undefined
  className?: string
  alt?: string
}

export function ChannelAvatar({ name, avatarUrl, className, alt }: Props) {
  const [imgFailed, setImgFailed] = useState(false)
  useEffect(() => {
    setImgFailed(false)
  }, [avatarUrl])
  const initial = name.charAt(0).toUpperCase()
  const showImg = !imgFailed && !!avatarUrl?.startsWith('https://')

  return (
    <div className={className} aria-hidden={alt === undefined ? 'true' : undefined}>
      {showImg ? (
        <img
          src={avatarUrl!}
          alt={alt ?? name}
          className={styles.img}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      ) : (
        initial
      )}
    </div>
  )
}
