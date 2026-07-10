import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@/components/ui/icon/Icon'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
import styles from './NotFound.module.css'
import { Button } from '@/components/ui/button/Button.tsx'

interface NotFoundProps {
  sidebarOpen?: boolean
}

export function NotFound({ sidebarOpen = true }: NotFoundProps) {
  const navigate = useNavigate()
  const { t } = useTranslation()

  return (
    <PageContainer as="main" sidebarOpen={sidebarOpen} variant="centered" mobileFlushTop>
      <div className={styles.content}>
        <p className={styles.code}>404</p>
        <h1 className={styles.title}>{t('notFound.title')}</h1>
        <p className={styles.description}>{t('notFound.description')}</p>
        <Button onClick={() => navigate('/')} variant="accent-blue">
          <Icon name="home" aria-hidden />
          {t('notFound.backHome')}
        </Button>
      </div>
    </PageContainer>
  )
}
