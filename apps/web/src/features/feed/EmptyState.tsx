import styles from './EmptyState.module.css'

export function EmptyState() {
  return (
    <div className={styles.container}>
      <svg className={styles.icon} viewBox="0 0 24 24" fill="currentColor">
        <path d="M18 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12Zm0 2H6v14h12V5Zm-2.5 4v6l-5-3 5-3Z" />
      </svg>
      <p className={styles.title}>Pas de nouvelle notification !</p>
      <p className={styles.description}>
        Les nouvelles vidéos de vos chaînes apparaîtront ici.
        <br />
        Ajoutez des chaînes pour commencer.
      </p>
    </div>
  )
}
